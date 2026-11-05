// One drivable jeep: cannon chassis body (rb world) + custom suspension / tyre forces, hull collider for
// bullets and walkers, damage / burn / explode / wreck lifecycle. Driving physics: jeep-drive.js.
import * as THREE from 'three';
import { buildJeep, charModel, MOUNTS, WHEEL_R } from './jeep-model.js';
import { REST, MASS, MAX_SPEED, HULL, MAX_HP } from './jeep-consts.js';
import { JeepDrive } from './jeep-drive.js';
import { mixin } from '../core/mixin.js';
import { poseDriver } from './driver-pose.js';

export { MAX_HP } from './jeep-consts.js';

const _up = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _P = new THREE.Vector3();
const _off = new THREE.Vector3();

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
    poseDriver(this, dt);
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
mixin(Jeep, JeepDrive);   // preStep, onCollide, hullHit, ram
