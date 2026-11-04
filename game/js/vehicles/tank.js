// One main battle tank: cannon chassis (rb world), hull collider for bullets / walkers, armour zones, ramming,
// burn -> wreck (static cover) lifecycle. Same duck-typed interface as the Jeep (index.js treats both alike).
import * as THREE from 'three';
import { buildTank, TURRET_PIVOT } from './tank-model.js';
import { charModel } from './jeep-model.js';
import { MASS, HULL, REST, makeContacts, chassisStep, MOUNT_ZS } from './tank-chassis.js';
import { HULL_BOXES, footprintTop, onTerrainChanged } from './tank-ground.js';

export const MAX_HP = 1500;
const ZONE = { front: 0.5, side: 1, rear: 1.6 };
const BULLET = 0.02;
const GUN_YAW_RATE = 1.5, GUN_PITCH_RATE = 0.7, GUN_MIN = -0.15, GUN_MAX = 0.38;

const _q = new THREE.Quaternion(), _qi = new THREE.Quaternion();
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _P = new THREE.Vector3(), _off = new THREE.Vector3();
const _ql = [];

export class Tank {
  constructor(ctx, team, x, z, yaw, id) {
    this.ctx = ctx; this.team = team; this.id = id; this.isTank = true;
    this.spot = { x, z, yaw };
    this.hp = MAX_HP; this.maxHp = MAX_HP; this.dead = false; this.wreck = false; this.deadT = 0; this.frozen = false;
    this.driver = null; this.lastAttacker = null;
    this.input = { throttle: 0, steer: 0, hand: 0 };
    this.cmd = [0, 0]; this.speed = 0; this.fwdSpeed = 0; this.rpm = 0; this.load = 0; this.yaw = yaw;
    // interface constants read by index.js / ai
    this.reach = 3.2; this.respawnTime = 60; this.engineKey = 'tank' + id;
    this.runDims = { x: 2.3, z: 4.0 }; this.runMin = 2.0; this.runWeapon = 'tank'; this.dodgeR = 4.4;
    this.exitSides = [[-2.9, 0.5], [2.9, 0.5], [-2.9, -2], [2.9, -2], [0, 4.6], [0, -4.4], [-2.9, 2.5], [2.9, 2.5]];
    // turret / gun / fire state
    this.turretYaw = 0; this.gunPitch = 0.05; this.reloadT = 0; this.recoil = 0; this.mgCd = 0; this.kick = 0;
    this.gunDir = new THREE.Vector3(0, 0, -1); this.muzzlePos = new THREE.Vector3();
    this.firedAt = -99; this.trackSnd = 0; this.dustT = 0; this.flipT = 0; this.crashCd = 0; this.ramT = new Map();
    const rb = ctx.rb, C = rb.CANNON;
    this.C = C;
    const y = footprintTop(ctx, x, z, yaw) + 1.2;       // above the highest ground under the whole hull, not just the centre
    const b = new C.Body({ mass: MASS, material: rb.materials.metal, allowSleep: false, linearDamping: 0.02, angularDamping: 0.25 });
    // rigid hull = central low block + full-length upper block: the ends stay well clear of slopes (no digging in)
    for (const [hx, hy, hz, oy] of HULL_BOXES) b.addShape(new C.Box(new C.Vec3(hx, hy, hz)), new C.Vec3(0, oy, 0));
    b.addShape(new C.Box(new C.Vec3(1.0, 0.4, 1.3)), new C.Vec3(0, 1.0, 0.3));          // turret volume (rests on it when flipped)
    b.position.set(x, y, z);
    b.quaternion.setFromAxisAngle(new C.Vec3(0, 1, 0), yaw);
    b.collisionFilterGroup = rb.GROUP.BIG;
    b.collisionFilterMask = rb.GROUP.TERRAIN | rb.GROUP.BIG | rb.GROUP.SMALL | rb.GROUP.STATIC;
    b.userData = { tank: this, material: 'metal' };
    this.body = b;
    rb.addBody(b, { persistent: true });
    this._cF = new C.Vec3(0, 0, -1); this._cU = new C.Vec3(0, 1, 0);
    this._tmp = { a: new C.Vec3(), r: new C.Vec3(), w: new C.Vec3(), q: new C.Vec3(), f: new C.Vec3(), c: new C.Vec3() };
    this._fw = new THREE.Vector3(0, 0, -1); this._upw = new THREE.Vector3(0, 1, 0);
    this._fwdV = new THREE.Vector3(0, 0, -1); this._upV = new THREE.Vector3(0, 1, 0);
    this.w = makeContacts();
    this.model = buildTank(ctx.weapons.debug.vm.env, team, ctx.quality.key);
    ctx.scene.add(this.model.root);
    this.collider = ctx.physics.addBox(x, y, z, HULL.hx, HULL.hy, HULL.hz, yaw, { vehicle: this, material: 'metal', rbBody: true });
    this.pre = () => chassisStep(this, rb.world.dt || 1 / 60);
    rb.world.addEventListener('preStep', this.pre);
    this.offTerrain = ctx.events.on('terrainChanged', (ev) => onTerrainChanged(this, ev));
    b.addEventListener('collide', (e) => this.onCollide(e));
    this.sync(0);
  }

  get alive() { return !this.dead; }
  get pos() { return this.body.position; }

  // ------------------------------------------------------------------ damage
  /** Armour zone multiplier for a hit coming from world direction `from` (tank -> attacker). */
  zone(from) {
    const l = Math.hypot(from.x, from.z) || 1;
    const d = (from.x * this._fwdV.x + from.z * this._fwdV.z) / l;
    return d > 0.64 ? ZONE.front : d < -0.64 ? ZONE.rear : ZONE.side;
  }

  takeDamage(amount, attacker, from) {
    if (this.dead || amount <= 0) return;
    if (attacker && attacker.team === this.team && attacker !== this.driver) return;     // no friendly fire from team mates
    this.hp -= amount * (from ? this.zone(from) : 1);
    if (attacker) this.lastAttacker = attacker;
    if (this.hp <= 0) { this.hp = 0; this.explodeNow(); }
  }

  /** Bullets: armour shrugs them off. Called from weapons/ballistics via collider.data.vehicle. */
  onBullet(amount, shooter, dir, point, weaponId) {
    if (this.dead) return;
    this.takeDamage(amount * BULLET, shooter, _w.copy(dir).negate());
    void point; void weaponId;
  }

  onExplosion(position, radius, owner) {
    if (this.dead) return;
    const p = this.body.position;
    const dx = position.x - p.x, dy = position.y - p.y, dz = position.z - p.z;
    const d = Math.max(0, Math.hypot(dx, dy, dz) - 2.6);
    if (d >= radius) return;
    this.takeDamage(radius * radius * 8 * (1 - d / radius), owner, _v.set(dx, dy, dz));
  }

  repair(amount) {
    if (this.dead || amount <= 0) return 0;
    const before = this.hp;
    this.hp = Math.min(MAX_HP, this.hp + amount);
    return this.hp - before;
  }

  explodeNow() {
    const ctx = this.ctx, p = this.body.position;
    this.dead = true; this.wreck = true; this.deadT = 0; this.input.throttle = 0; this.input.steer = 0;
    const pos = new THREE.Vector3(p.x, p.y + 0.8, p.z);
    const killer = this.lastAttacker && this.lastAttacker.alive !== undefined ? this.lastAttacker : null;
    const drv = this.driver;
    if (drv) ctx.vehicles.eject(drv, true);
    ctx.weapons.explode(pos, 7.5, 140, killer, { structure: 420, crater: 0.5, impulse: 90, lift: 1.2, shake: 1.6 });
    if (drv && drv.alive) ctx.match.applyDamage(drv, 9999, killer, { weapon: 'explosion', explosive: true });
    if (this.collider) this.collider.data.vehicle = null;          // plain cover from now on
    charModel(this.model);
    this.model.driver.visible = false;
    const m = this.model; m.turret.rotation.z = (Math.random() - 0.5) * 0.3; m.turret.position.y = TURRET_PIVOT.y + 0.18;
    m.gun.rotation.x = 0.28; m.barrel.position.z = 0;
    const b = this.body;
    b.applyImpulse(new this.C.Vec3((Math.random() - 0.5) * 30000, MASS * 2.2, (Math.random() - 0.5) * 30000), new this.C.Vec3(0, 0, 0));
    b.angularVelocity.set((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6);
    ctx.audio && ctx.audio.engineStop(this.engineKey);
  }

  // ------------------------------------------------------------------ ramming & collisions
  /** Smash destructible props / building parts in front of the nose while pushing forward. */
  ram(dt) {
    if (this.wreck || this.fwdSpeed < 0.8) return;
    const ctx = this.ctx, b = this.body.position, f = this._fwdV;
    const sp = Math.max(this.fwdSpeed, 2.5);
    const cx = b.x + f.x * 4.2, cz = b.z + f.z * 4.2;
    const list = ctx.physics.query(cx - 3, cz - 3, cx + 3, cz + 3, _ql);
    const t = ctx.time;
    for (const c of list) {
      if (!c.active || !c.data || !c.data.destructible) continue;
      const bd = ctx.physics.bounds(c);
      const px = Math.max(bd.minX, Math.min(bd.maxX, cx)), pz = Math.max(bd.minZ, Math.min(bd.maxZ, cz));
      // oriented footprint of the nose: 2.4 m either side, from the hull front to 2 m ahead
      const rx = px - b.x, rz = pz - b.z;
      const lz = rx * f.x + rz * f.z, lx = rx * f.z - rz * f.x;
      if (Math.abs(lx) > 2.5 || lz < 2.2 || lz > 6.2) continue;
      if (bd.maxY < b.y - 1.3 || bd.minY > b.y + 1.2) continue;
      const last = this.ramT.get(c);
      if (last !== undefined && t - last < 0.18) continue;
      this.ramT.set(c, t);
      _P.set(px, Math.max(bd.minY, Math.min(bd.maxY, b.y)), pz);
      ctx.destruct.damage(c, 700 + sp * 220, _P, f, this.driver);
    }
    if (this.ramT.size > 80) this.ramT.clear();
  }

  onCollide(e) {
    if (this.wreck) return;
    const sp = Math.abs(e.contact.getImpactVelocityAlongNormal());
    if (sp < 1.5) return;
    const ctx = this.ctx, other = e.body;
    if (this.crashCd <= 0 && sp > 3) { this.crashCd = 0.4; ctx.audio && ctx.audio.play('vehicle_crash', this.body.position, { volume: Math.min(1.6, sp / 6) }); }
    if (other.mass !== 0) return;
    const mirror = ctx.rb.mirror;
    const pt = e.contact.bi === this.body ? e.contact.ri : e.contact.rj;
    const wx = this.body.position.x + pt.x, wy = this.body.position.y + pt.y, wz = this.body.position.z + pt.z;
    const list = ctx.physics.query(wx - 1.5, wz - 1.5, wx + 1.5, wz + 1.5, _ql);
    for (const c of list) {
      if (!c.active || !c.data || !c.data.destructible) continue;
      if (mirror.bodyOf(c) !== other) continue;
      ctx.destruct.damage(c, 800 + sp * 250, _P.set(wx, wy, wz), _v.set(this.body.velocity.x, 0, this.body.velocity.z).normalize(), this.driver);
    }
  }

  // ------------------------------------------------------------------ gun
  /** Slew turret + gun toward a world point (limited rates / elevation). */
  trackGun(point, dt) {
    if (this.wreck) return;
    const m = this.model, b = this.body.position;
    _q.set(this.body.quaternion.x, this.body.quaternion.y, this.body.quaternion.z, this.body.quaternion.w);
    _qi.copy(_q).invert();
    _v.copy(TURRET_PIVOT).applyQuaternion(_q).add(_w.set(b.x, b.y, b.z));       // turret pivot in world
    _w.set(point.x - _v.x, point.y - _v.y, point.z - _v.z).applyQuaternion(_qi);
    const want = Math.atan2(-_w.x, -_w.z);
    let dy = Math.atan2(Math.sin(want - this.turretYaw), Math.cos(want - this.turretYaw));
    this.turretYaw += Math.max(-GUN_YAW_RATE * dt, Math.min(GUN_YAW_RATE * dt, dy));
    const wantP = Math.max(GUN_MIN, Math.min(GUN_MAX, Math.atan2(_w.y - 0.34, Math.hypot(_w.x, _w.z))));
    this.gunPitch += Math.max(-GUN_PITCH_RATE * dt, Math.min(GUN_PITCH_RATE * dt, wantP - this.gunPitch));
    void m;
  }

  /** Refresh gunDir / muzzlePos from the model (call after sync). */
  updateGunVectors() {
    const m = this.model;
    m.root.updateMatrixWorld(true);
    m.muzzle.getWorldPosition(this.muzzlePos);
    m.mg.getWorldPosition(_v);
    this._mgPos = (this._mgPos || new THREE.Vector3()).copy(_v);
    _w.set(0, 0, -1).transformDirection(m.gun.matrixWorld);
    this.gunDir.copy(_w);
  }

  // ------------------------------------------------------------------ per frame (after rb.update)
  update(dt) {
    const ctx = this.ctx, fx = ctx.weapons.fx;
    this.crashCd -= dt; this.reloadT = Math.max(0, this.reloadT - dt); this.mgCd -= dt;
    this.recoil = Math.max(0, this.recoil - dt * 1.4);
    this.kick = Math.max(0, this.kick - dt * 2.5);
    if (this.wreck) {
      this.deadT += dt;
      if (!this.frozen && (this.deadT > 2.5 || this.body.sleepState === 2)) this.freeze();
    } else this.ram(dt);
    this.sync(dt);
    if (this.wreck) {
      if (fx && !ctx.paused && this.deadT < 45 && Math.random() < 0.3) {
        _P.set(this.body.position.x, this.body.position.y + 1.0, this.body.position.z);
        fx.smoke(_P, 1.4, 3.2); if (Math.random() < 0.5) fx.flame(_P.add(_off.set((Math.random() - 0.5) * 2, 0.3, (Math.random() - 0.5) * 3)), 0.8);
      }
      return;
    }
    if (fx && !ctx.paused) {
      const p = this.body.position;
      if (this.hp < MAX_HP * 0.4 && Math.random() < 0.3) { _P.set(p.x, p.y + 1.2, p.z).addScaledVector(this._fwdV, 2.4); fx.smoke(_P, 0.9, 2.6); }
      if (this.speed > 1.5) {
        this.dustT -= dt;
        if (this.dustT <= 0) {
          this.dustT = 0.07;
          for (const w of this.w) if (w.grounded && Math.random() < 0.35) fx.dust(w.pt, this.body.velocity.x, this.body.velocity.z, 0.5 + this.speed * 0.04);
        }
      }
    }
    if (this.driver && this.speed > 1 && ctx.audio) {
      this.trackSnd -= dt;
      if (this.trackSnd <= 0) { this.trackSnd = Math.max(0.12, 0.5 - this.speed * 0.035); ctx.audio.play('tank_tracks', this.body.position, { volume: Math.min(1, 0.4 + this.speed / 10) }); }
    }
    // flipped and stuck: right it after a while
    if (this._upV.y < 0.25 && this.speed < 1.5) { this.flipT += dt; if (this.flipT > 4) this.rightIt(); } else this.flipT = 0;
  }

  freeze() {
    this.frozen = true;
    const b = this.body, C = this.C;
    b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0);
    b.mass = 0; b.type = C.Body.STATIC; b.updateMassProperties(); b.aabbNeedsUpdate = true;
  }

  rightIt() {
    const b = this.body, C = this.C, f = this._fwdV;
    b.quaternion.setFromAxisAngle(new C.Vec3(0, 1, 0), Math.atan2(-f.x, -f.z));
    b.position.y += 2.2; b.velocity.set(0, 1, 0); b.angularVelocity.set(0, 0, 0);
    this.flipT = 0;
  }

  /** Copy physics state to the model, tracks and hull collider. */
  sync(dt) {
    const b = this.body, q = b.quaternion, m = this.model;
    m.root.position.set(b.position.x, b.position.y, b.position.z);
    m.root.quaternion.set(q.x, q.y, q.z, q.w);
    _q.set(q.x, q.y, q.z, q.w);
    this._fwdV.set(0, 0, -1).applyQuaternion(_q);
    this._upV.set(0, 1, 0).applyQuaternion(_q);
    this.yaw = Math.atan2(-this._fwdV.x, -this._fwdV.z);
    this.rpm += ((Math.min(1, Math.abs(this.fwdSpeed) / 9.7) * 0.7 + (Math.abs(this.cmd[0]) + Math.abs(this.cmd[1])) / 9.7 * 0.15) - this.rpm) * Math.min(1, dt * 4);
    if (!this.wreck) {
      let vl = 0, vr = 0, nl = 0, nr = 0;
      for (const w of this.w) if (w.grounded) { if (w.side < 0) { vl += w.vf; nl++; } else { vr += w.vf; nr++; } }
      m.tracks[0].spin((nl ? vl / nl : this.cmd[0]) * dt);
      m.tracks[1].spin((nr ? vr / nr : this.cmd[1]) * dt);
      m.turret.rotation.y = this.turretYaw;
      m.gun.rotation.x = this.gunPitch;
      m.barrel.position.z = this.recoil * 0.55;
    }
    const c = this.collider;
    if (c && (!this.wreck || !this.frozen)) {
      const off = _off.set(0, HULL.oy, 0).applyQuaternion(_q);
      c.cx = b.position.x + off.x; c.cy = b.position.y + off.y; c.cz = b.position.z + off.z;
      c.yaw = this.yaw;
      this.ctx.physics.update(c);
    }
    this.updateGunVectors();
  }

  setDriver(actor) {
    this.driver = actor;
    const open = !!actor && !this.wreck;
    this.model.driver.visible = open;
    this.model.hatch.rotation.x = open ? -1.4 : 0;
    this.model.hatch.position.y = open ? 1.0 : 0.95;
    if (!actor) { this.input.throttle = 0; this.input.steer = 0; this.input.hand = 0; }
  }

  dispose() {
    const ctx = this.ctx;
    ctx.rb.world.removeEventListener('preStep', this.pre);
    if (this.offTerrain) this.offTerrain();
    ctx.rb.remove(this.body);
    if (this.collider) ctx.physics.remove(this.collider);
    ctx.scene.remove(this.model.root);
    this.model.root.traverse((o) => { if (o.isMesh && o.geometry && !o.userData.shared) o.geometry.dispose(); });
  }
}
void REST; void MOUNT_ZS;
