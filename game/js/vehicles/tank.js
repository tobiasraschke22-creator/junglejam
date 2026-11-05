// One main battle tank: cannon chassis (rb world), hull collider for bullets / walkers, armour zones, ramming,
// burn -> wreck (static cover) lifecycle. Same duck-typed interface as the Jeep (index.js treats both alike).
// Damage, ramming and gun aiming: tank-combat.js.
import * as THREE from 'three';
import { buildTank } from './tank-model.js';
import { MASS, HULL, makeContacts, chassisStep } from './tank-chassis.js';
import { HULL_BOXES, footprintTop, onTerrainChanged } from './tank-ground.js';
import { TankCombat, MAX_HP } from './tank-combat.js';
import { poseDriver } from './driver-pose.js';
import { mixin } from '../core/mixin.js';

export { MAX_HP };

const _q = new THREE.Quaternion();
const _P = new THREE.Vector3(), _off = new THREE.Vector3();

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
    poseDriver(this, dt);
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
mixin(Tank, TankCombat);   // zone, takeDamage, onBullet, onExplosion, repair, explodeNow, ram, onCollide, trackGun, updateGunVectors
