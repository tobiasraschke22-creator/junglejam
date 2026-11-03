// One drivable jeep: cannon chassis body (rb world) + custom suspension / tyre forces, hull collider for
// bullets and walkers, damage / burn / explode / wreck lifecycle.
import * as THREE from 'three';
import { buildJeep, charModel, MOUNTS, WHEEL_R } from './jeep-model.js';

const REST = 0.5;                 // suspension travel (m)
const MASS = 900;
const SPRING = (MASS * 18 / 4) / (REST * 0.5);
const DAMP = 1500;
const MAX_SPEED = 24, REV_SPEED = 8;
const ENGINE = 8200, BRAKE = 7500;
const HULL = { hx: 0.85, hy: 0.3, hz: 1.75, oy: -0.05 };
export const MAX_HP = 400;

const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _up = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _P = new THREE.Vector3();
const _off = new THREE.Vector3(), _dirT = new THREE.Vector3(), _wp = new THREE.Vector3();
const _ql1 = [], _ql2 = [];

export class Jeep {
  constructor(ctx, team, x, z, yaw, id) {
    this.ctx = ctx; this.team = team; this.id = id;
    this.spot = { x, z, yaw };
    this.hp = MAX_HP; this.dead = false; this.burn = 0; this.deadT = 0; this.wreck = false;
    this.driver = null; this.lastAttacker = null;
    this.input = { throttle: 0, steer: 0, hand: 0 };
    this.steer = 0; this.ramT = 0; this.ramSp = 0; this.ramHit = new Set(); this.crashCd = 0; this.skidCd = 0; this.dustT = 0; this.flipT = 0; this.ramT = 0;
    this.speed = 0; this.fwdSpeed = 0; this.rpm = 0;
    const rb = ctx.rb, C = rb.CANNON;
    this.C = C;
    const y = ctx.physics.heightAt(x, z) + 0.7;
    const b = new C.Body({ mass: MASS, material: rb.materials.metal, allowSleep: false, linearDamping: 0.015, angularDamping: 0.45 });
    b.addShape(new C.Box(new C.Vec3(HULL.hx, HULL.hy, HULL.hz)), new C.Vec3(0, HULL.oy, 0));
    b.addShape(new C.Box(new C.Vec3(0.72, 0.4, 0.5)), new C.Vec3(0, 0.62, 0.75));       // roll-bar volume (rests on it when flipped)
    b.position.set(x, y, z);
    b.quaternion.setFromAxisAngle(new C.Vec3(0, 1, 0), yaw);
    b.collisionFilterGroup = rb.GROUP.BIG;
    b.collisionFilterMask = rb.GROUP.TERRAIN | rb.GROUP.BIG | rb.GROUP.SMALL | rb.GROUP.STATIC;
    b.userData = { jeep: this, material: 'metal' };
    this.body = b;
    rb.addBody(b, { persistent: true });
    this._cF = new C.Vec3(0, 0, -1); this._cU = new C.Vec3(0, 1, 0);
    this._fw = new THREE.Vector3(); this._upw = new THREE.Vector3(); this.lastHull = -9; this.hitAt = new Map();
    this._tmpV = new C.Vec3(); this._tmpW = new C.Vec3(); this._tmpF = new C.Vec3(); this._tmpR = new C.Vec3(); this._tmpQ = new C.Vec3();
    this.w = MOUNTS.map(() => ({ s: REST * 0.5, grounded: false, vf: 0, vl: 0, spin: 0, nrm: new THREE.Vector3(0, 1, 0), pt: new THREE.Vector3() }));

    this.model = buildJeep(ctx.weapons.debug.vm.env, team, ctx.quality.key);
    ctx.scene.add(this.model.root);
    // hull collider: bullets / walkers see the jeep; flagged so the rb mirror ignores it
    this.collider = ctx.physics.addBox(x, y, z, HULL.hx, HULL.hy, HULL.hz, yaw, { vehicle: this, material: 'metal', rbBody: true });
    this.pre = () => this.preStep(rb.world.dt || 1 / 60);
    rb.world.addEventListener('preStep', this.pre);
    b.addEventListener('collide', (e) => this.onCollide(e));
    this.sync(0);
  }

  get alive() { return !this.dead; }
  get pos() { return this.body.position; }

  // ------------------------------------------------------------------ physics
  preStep(dt) {
    if (this.wreck) return;
    const b = this.body, q = b.quaternion, C = this.C;
    const ctx = this.ctx, phys = ctx.physics;
    const f0 = q.vmult(this._cF, this._tmpV);
    const fwd = this._fw.set(f0.x, f0.y, f0.z);
    const u0 = q.vmult(this._cU, this._tmpV);
    const upv = this._upw.set(u0.x, u0.y, u0.z);
    const inp = this.input;
    const occupied = !!this.driver;
    const hand = occupied ? inp.hand : 1;
    const speed = Math.hypot(b.velocity.x, b.velocity.z);
    const vf = b.velocity.x * fwd.x + b.velocity.z * fwd.z;
    this.fwdSpeed = vf; this.speed = speed;
    const steerTarget = inp.steer * 0.55 / (1 + speed * 0.12);
    this.steer += (steerTarget - this.steer) * Math.min(1, dt * 7);
    let thr = this.dead ? 0 : inp.throttle * (1 - 0.6 * (occupied ? inp.hand : 0));
    let brake = 0;
    if (!occupied) brake = 0.5;
    else if (thr < -0.05 && vf > 1.2) { brake = -thr; thr = 0; }
    else if (thr > 0.05 && vf < -1.2) { brake = thr; thr = 0; }
    let loadSum = 0;

    for (let i = 0; i < 4; i++) {
      const m = MOUNTS[i], w = this.w[i], front = i < 2;
      // mount point in world
      const lp = this._tmpR.set(m[0], m[1], m[2]);
      const rel = q.vmult(lp, this._tmpW);
      const px = b.position.x + rel.x, py = b.position.y + rel.y, pz = b.position.z + rel.z;
      _o.set(px + upv.x * 0.2, py + upv.y * 0.2, pz + upv.z * 0.2);
      _up.copy(upv).negate();
      const L = REST + WHEEL_R + 0.2;
      const hit = phys.raycast(_o, _up, L, { actors: false, filter: noVehicle });
      if (!hit) { w.grounded = false; w.s = REST; continue; }
      const dm = hit.distance - 0.2;                       // mount -> ground
      const s = dm - WHEEL_R;                              // suspension length
      const comp = REST - s;
      w.s = Math.max(0, Math.min(REST, s));
      if (comp <= 0) { w.grounded = false; continue; }
      w.grounded = true;
      const n = w.nrm.copy(hit.normal);
      if (n.y < 0.3) n.set(0, 1, 0);
      b.getVelocityAtWorldPoint(this._tmpR.set(px, py, pz), this._tmpQ);
      const v = this._tmpQ;
      const vn = v.x * n.x + v.y * n.y + v.z * n.z;
      const Fs = Math.max(0, SPRING * Math.min(comp, REST + 0.1) - DAMP * vn);
      this._tmpF.set(n.x * Fs, n.y * Fs, n.z * Fs);
      b.applyForce(this._tmpF, this._tmpW.set(rel.x, rel.y, rel.z));
      // contact point and tyre axes on the ground plane
      const cx = px - upv.x * dm, cy = py - upv.y * dm, cz = pz - upv.z * dm;
      const relC = _P.set(cx - b.position.x + upv.x * 0.35, cy - b.position.y + upv.y * 0.35, cz - b.position.z + upv.z * 0.35);
      let fx = fwd.x - n.x * (fwd.x * n.x + fwd.y * n.y + fwd.z * n.z), fy = fwd.y - n.y * (fwd.x * n.x + fwd.y * n.y + fwd.z * n.z), fz = fwd.z - n.z * (fwd.x * n.x + fwd.y * n.y + fwd.z * n.z);
      let fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
      let rx = fy * n.z - fz * n.y, ry = fz * n.x - fx * n.z, rz = fx * n.y - fy * n.x;       // f x n
      if (front) {                                         // rotate by steer angle
        const cs = Math.cos(this.steer), sn = Math.sin(this.steer);
        const nfx = fx * cs + rx * sn, nfy = fy * cs + ry * sn, nfz = fz * cs + rz * sn;
        rx = rx * cs - fx * sn; ry = ry * cs - fy * sn; rz = rz * cs - fz * sn;
        fx = nfx; fy = nfy; fz = nfz;
      }
      const vc = b.getVelocityAtWorldPoint(this._tmpR.set(cx, cy, cz), this._tmpQ);
      const vF = vc.x * fx + vc.y * fy + vc.z * fz, vL = vc.x * rx + vc.y * ry + vc.z * rz;
      w.vf = vF; w.vl = vL; w.pt.set(cx, cy, cz);
      // longitudinal: engine / brake / rolling drag
      let Fx = 0;
      if (thr > 0.05) Fx = (ENGINE / 4) * thr * Math.max(0, 1 - vF / MAX_SPEED);
      else if (thr < -0.05) Fx = -(ENGINE / 4) * (-thr) * Math.max(0, 1 + vF / REV_SPEED);
      if (brake > 0) Fx -= Math.sign(vF) * Math.min(Math.abs(vF) * 700, (BRAKE / 4) * brake);
      if (hand > 0.1) Fx -= Math.sign(vF) * Math.min(Math.abs(vF) * 700, (front ? BRAKE * 0.12 : BRAKE * 0.38) * hand);
      if (Math.abs(thr) < 0.05 && !brake) Fx -= vF * 60;
      loadSum += Math.abs(Fx);
      // lateral grip (friction-limited)
      const mu = (!front && hand > 0.1) ? 0.55 : front ? 1.35 : 1.25;
      const maxL = mu * Fs;
      let Fl = -vL * (MASS / 4) / dt * 0.55;
      const maxX = mu * Fs;
      if (Math.hypot(Fx, Fl) > maxX && maxX > 0) { const k = maxX / Math.hypot(Fx, Fl); Fx *= k; Fl *= k; }
      Fl = Math.max(-maxL, Math.min(maxL, Fl));
      this._tmpF.set(fx * Fx + rx * Fl, fy * Fx + ry * Fl, fz * Fx + rz * Fl);
      b.applyForce(this._tmpF, this._tmpW.set(relC.x, relC.y, relC.z));
    }
    this.load = Math.min(1, loadSum / ENGINE);
  }

  onCollide(e) {
    const ctx = this.ctx;
    if (this.dead && !this.wreck) return;
    const sp = Math.abs(e.contact.getImpactVelocityAlongNormal());
    if (sp < 3.5) return;
    const other = e.body;
    if (this.crashCd <= 0 && sp > 4.5) {
      this.crashCd = 0.35;
      ctx.audio && ctx.audio.play('vehicle_crash', this.body.position, { volume: Math.min(1.4, sp / 10) });
    }
    if (this.wreck) return;
    // props: destructible colliders next to the contact take impact damage
    const pt = e.contact.bi === this.body ? e.contact.ri : e.contact.rj;
    const cp = e.contact.bi === this.body ? e.contact.bi.position : e.contact.bj.position;
    const wx = cp.x + pt.x, wy = cp.y + pt.y, wz = cp.z + pt.z;
    if (other.mass === 0) {
      const mirror = ctx.rb.mirror;
      const list = ctx.physics.query(wx - 1.5, wz - 1.5, wx + 1.5, wz + 1.5, _ql1);
      let broke = false;
      for (const c of list) {
        if (!c.active || !mirror.bodyOf(c) || mirror.bodyOf(c) !== other) continue;
        if (c.data && c.data.destructible && sp > 6) {
          _dirT.set(this.body.velocity.x, 0, this.body.velocity.z).normalize();
          ctx.destruct.damage(c, (sp - 3) * 75, _wp.set(wx, wy, wz), _dirT, this.driver);
          broke = true;
        }
      }
      if (broke) { this.body.velocity.x *= 0.85; this.body.velocity.z *= 0.85; this.ramT = 0.6; this.ramSp = sp; this.ramHit = new Set(); }
      else this.hullHit(other, sp);
    } else this.hullHit(other, sp * 0.6);
    if (this.driver && sp > 7) this.ctx.events.emit('vehicleCrash', { vehicle: this, speed: sp });
  }

  /** Hull damage from one impact: once per collider (0.3 s) and at most once per 0.25 s overall, capped. */
  hullHit(other, sp) {
    if (sp <= 10 || this.ramT > 0) return;
    const t = this.ctx.time;
    const last = this.hitAt.get(other.id);
    if (last !== undefined && t - last < 0.3) return;
    this.hitAt.set(other.id, t);
    if (this.hitAt.size > 40) this.hitAt.clear();
    if (t - this.lastHull < 0.25) return;
    this.lastHull = t;
    this.takeDamage(Math.min(55, (sp - 10) * 6), null);
  }

  /** After smashing a prop, keep plowing through whatever destructible stuff is right in front of the nose. */
  ram(dt) {
    this.ramT -= dt;
    const ctx = this.ctx, b = this.body.position, f = this._fwdV;
    const list = ctx.physics.query(b.x + f.x * 2.2 - 1.6, b.z + f.z * 2.2 - 1.6, b.x + f.x * 2.2 + 1.6, b.z + f.z * 2.2 + 1.6, _ql2);
    for (const c of list) {
      if (!c.active || !(c.data && c.data.destructible) || this.ramHit.has(c)) continue;
      this.ramHit.add(c);
      _P.set(c.cx, c.cy || b.y, c.cz);
      ctx.destruct.damage(c, (this.ramSp - 3) * 75, _P, f, this.driver);
    }
    this.body.velocity.x += f.x * 7 * dt; this.body.velocity.z += f.z * 7 * dt;   // plowing momentum
  }

  // ------------------------------------------------------------------ damage
  takeDamage(amount, attacker) {
    if (this.dead || amount <= 0) return;
    this.hp -= amount;
    if (attacker) this.lastAttacker = attacker;
    if (this.hp <= 0) { this.hp = 0; this.dead = true; this.burn = 2.6; this.input.throttle = 0; this.input.steer = 0; }
  }

  /** Engineers (js/classes): restore hit points of an intact vehicle. */
  repair(amount) {
    if (this.dead || this.wreck || amount <= 0) return 0;
    const before = this.hp;
    this.hp = Math.min(MAX_HP, this.hp + amount);
    return this.hp - before;
  }

  get maxHp() { return MAX_HP; }

  explodeNow() {
    const ctx = this.ctx, p = this.body.position;
    this.burn = 0; this.wreck = true; this.deadT = 0;
    const pos = new THREE.Vector3(p.x, p.y + 0.3, p.z);
    const killer = this.lastAttacker && this.lastAttacker.alive !== undefined ? this.lastAttacker : null;
    const drv = this.driver;
    if (drv) ctx.vehicles.eject(drv, true);
    ctx.weapons.explode(pos, 6.5, 120, killer, { structure: 260, crater: 0.35, impulse: 55, lift: 1.0, shake: 1 });
    if (drv && drv.alive) ctx.match.applyDamage(drv, 9999, killer, { weapon: 'explosion', explosive: true });
    if (this.collider) this.collider.data.vehicle = null;
    charModel(this.model);
    this.model.driver.visible = false;
    const C = this.C, b = this.body;
    b.applyImpulse(new C.Vec3((Math.random() - 0.5) * 2000, MASS * 9, (Math.random() - 0.5) * 2000), new C.Vec3((Math.random() - 0.5) * 1.2, 0, (Math.random() - 0.5) * 1.5));
    b.angularVelocity.set((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 5);
  }

  // ------------------------------------------------------------------ per frame (after rb.update)
  update(dt) {
    const ctx = this.ctx, b = this.body, fx = ctx.weapons.fx;
    this.crashCd -= dt; this.skidCd -= dt;
    if (this.ramT > 0) this.ram(dt);
    if (this.dead && !this.wreck) {
      this.burn -= dt;
      if (this.burn <= 0) this.explodeNow();
    }
    if (this.wreck) this.deadT += dt;
    this.sync(dt);
    if (fx && !ctx.paused) {
      const p = b.position;
      if (this.dead && !this.wreck) {
        _P.set(p.x, p.y + 0.6, p.z);
        fx.flame(_P, 0.9); fx.flame(_P, 0.7); fx.smoke(_P, 1.4, 4);
        if (Math.random() < 0.3) fx.impact('metal', _P, _up.set(0, 1, 0), 0.1, false);
      } else if (this.wreck && this.deadT < 40 && Math.random() < 0.25) {
        _P.set(p.x, p.y + 0.5, p.z); fx.smoke(_P, 1.1, 3); if (Math.random() < 0.4) fx.flame(_P, 0.6);
      } else if (!this.dead && this.hp < MAX_HP * 0.4 && Math.random() < 0.35) {
        _P.set(p.x, p.y + 0.7, p.z).addScaledVector(this._fwdV, -1.1); fx.smoke(_P, 0.7, 2.5);
      }
      // wheel dust + skid
      if (!this.wreck && this.speed > 3) {
        this.dustT -= dt;
        if (this.dustT <= 0) {
          this.dustT = 0.05;
          for (const w of this.w) if (w.grounded && Math.random() < 0.7) fx.dust(w.pt, b.velocity.x, b.velocity.z, 0.35 + this.speed * 0.02);
        }
      }
    }
    // tyre noise when sliding hard
    if (!this.wreck && this.driver && this.skidCd <= 0) {
      let slip = 0;
      for (const w of this.w) if (w.grounded) slip = Math.max(slip, Math.abs(w.vl));
      if (slip > 4.5 && this.speed > 5) { this.skidCd = 0.35; ctx.audio && ctx.audio.play('tire_skid', null, { volume: Math.min(1, slip / 9) }); }
    }
    // flipped and stuck: right it after a while
    if (!this.wreck && !this.dead) {
      if (this._upV && this._upV.y < 0.25 && this.speed < 1.5) {
        this.flipT += dt;
        if (this.flipT > 4 && !this.driver) this.rightIt();
      } else this.flipT = 0;
    }
  }

  rightIt() {
    const b = this.body, C = this.C;
    const f = this._fwdV, yaw = Math.atan2(-f.x, -f.z);
    b.quaternion.setFromAxisAngle(new C.Vec3(0, 1, 0), yaw);
    b.position.y += 1.2; b.velocity.set(0, 2, 0); b.angularVelocity.set(0, 0, 0);
    this.flipT = 0;
  }

  /** Copy physics state to the visual model and the hull collider. */
  sync(dt) {
    const b = this.body, q = b.quaternion, m = this.model;
    m.root.position.set(b.position.x, b.position.y, b.position.z);
    m.root.quaternion.set(q.x, q.y, q.z, q.w);
    _q.set(q.x, q.y, q.z, q.w);
    this._fwdV = (this._fwdV || new THREE.Vector3()).set(0, 0, -1).applyQuaternion(_q);
    this._upV = (this._upV || new THREE.Vector3()).set(0, 1, 0).applyQuaternion(_q);
    this.yaw = Math.atan2(-this._fwdV.x, -this._fwdV.z);
    this.rpm += ((Math.min(1, Math.abs(this.fwdSpeed) / MAX_SPEED) * 0.8 + Math.abs(this.input.throttle) * 0.2) - this.rpm) * Math.min(1, dt * 5);
    for (let i = 0; i < 4; i++) {
      const w = this.w[i], wh = m.wheels[i], mt = MOUNTS[i];
      wh.position.set(mt[0], mt[1] - w.s, mt[2]);
      if (wh.userData.front) wh.rotation.y = -this.steer;
      w.spin += (w.grounded ? w.vf : this.fwdSpeed) / WHEEL_R * dt;
      wh.userData.spin.rotation.x = w.spin;
    }
    const c = this.collider;
    if (c && !this.wreck || (c && this.wreck && b.sleepState !== 2)) {
      const off = _off.set(0, HULL.oy, 0).applyQuaternion(_q);
      c.cx = b.position.x + off.x; c.cy = b.position.y + off.y; c.cz = b.position.z + off.z;
      c.yaw = this.yaw;
      this.ctx.physics.update(c);
    }
  }

  setDriver(actor) {
    this.driver = actor;
    this.model.driver.visible = !!actor && !this.wreck;
    if (!actor) { this.input.throttle = 0; this.input.steer = 0; this.input.hand = 0; }
  }

  dispose() {
    const ctx = this.ctx;
    ctx.rb.world.removeEventListener('preStep', this.pre);
    ctx.rb.remove(this.body);
    if (this.collider) ctx.physics.remove(this.collider);
    ctx.scene.remove(this.model.root);
    this.model.root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
  }
}

function noVehicle(c) { return !(c.data && (c.data.vehicle || c.data.rbBody)); }
