// Tank combat (mixed into Tank, tank.js): armour zones, damage, repair, explosion -> wreck, ramming, collisions,
// turret / gun aiming and the gun vectors.
import * as THREE from 'three';
import { TURRET_PIVOT } from './tank-model.js';
import { charModel } from './jeep-model.js';
import { MASS } from './tank-chassis.js';

export const MAX_HP = 1500;
const ZONE = { front: 0.5, side: 1, rear: 1.6 };
const BULLET = 0.02;
const GUN_YAW_RATE = 1.5, GUN_PITCH_RATE = 0.7, GUN_MIN = -0.15, GUN_MAX = 0.38;

const _q = new THREE.Quaternion(), _qi = new THREE.Quaternion();
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _P = new THREE.Vector3();
const _ql = [];

export class TankCombat {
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
}
