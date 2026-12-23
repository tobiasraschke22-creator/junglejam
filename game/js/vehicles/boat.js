// Boot (Havel, Seen, Kanal): Rumpf, Schaden und Wrack wie beim Jeep (jeep.js), statt Rädern Auftrieb an vier Punkten und Außenborder.
// Ein Sitz: der Fahrer bedient auch das Bug-MG (Kamera, Zielen und Feuer: tank-drive.js über trackGun / updateGunVectors).
import * as THREE from 'three';
import { MAP } from '../config.js';
import { Jeep } from './jeep.js';
import { MASS } from './jeep-consts.js';
import { buildBoat, B_HULL, GUN_PIVOT } from './boat-model.js';

const SPEC = { build: buildBoat, hull: B_HULL, mounts: [], maxSpeed: 17, maxHp: 360 };
const DRAFT = 0.42, THRUST = 9000, TURN = 1.15, PTS = [[-0.8, -2], [0.8, -2], [-0.8, 2.2], [0.8, 2.2]];
const EXIT = [[-2.2, 0], [2.2, 0], [0, -3.8], [-3.2, -1.5], [3.2, -1.5], [-3.2, 1.5], [3.2, 1.5], [0, 4.2]];
const _q = new THREE.Quaternion(), _w = new THREE.Vector3(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/** Freier Liegeplatz: vom Punkt auf dem Wasser in Richtung `dir` (±1, x-Achse) bis kurz vors Ufer; Bug zeigt zur Seemitte. */
export function berth(ctx, { x, z, dir }) {
  const deep = (px) => MAP.waterLevel - ctx.physics.heightAt(px, z);
  let px = x;
  while (Math.abs(px - x) < 160 && deep(px + dir * 5) > 0.9) px += dir;
  return { x: px, z, yaw: dir * Math.PI / 2 };
}

export class Boat extends Jeep {
  constructor(ctx, team, x, z, yaw, id) {
    super(ctx, team, x, z, yaw, id, SPEC);
    this.kind = 'boat'; this.isBoat = true; this.exitSides = EXIT; this.reach = 1.2; this.engineKey = 'boat' + id;
    this.turretYaw = 0; this.gunPitch = 0; this.mgCd = 0; this.kick = 0; this.wakeT = 0; this.wet = 0;
    this.gunDir = new THREE.Vector3(); this._mgPos = new THREE.Vector3();
    this.body.position.y = MAP.waterLevel + 0.1; this.body.linearDamping = 0.05; this.body.angularDamping = 0.6;
    this.sync(0);
  }

  /** Kräfte vor jedem Physikschritt: Auftrieb, Wasserwiderstand, Antrieb, Ruder. */
  preStep(dt) {
    const b = this.body, q = b.quaternion, f = this._fw.copy(q.vmult(this._cF, this._tmpV));
    const vf = b.velocity.x * f.x + b.velocity.z * f.z, g = Math.abs(this.ctx.rb.world.gravity.y), sink = this.wreck ? 0.35 : 1;
    this.fwdSpeed = vf; this.speed = Math.hypot(b.velocity.x, b.velocity.z);
    let wet = 0, stern = 0;
    for (const [x, z] of PTS) {
      const r = q.vmult(this._tmpR.set(x, -0.35, z), this._tmpW), px = b.position.x + r.x, py = b.position.y + r.y, pz = b.position.z + r.z;
      if (this.ctx.physics.heightAt(px, pz) > MAP.waterLevel) continue;
      const wave = Math.sin(this.ctx.time * 1.7 + px * 0.35 + pz * 0.22) * 0.05, d = clamp(MAP.waterLevel + wave - py, 0, DRAFT * 2.4);
      if (d <= 0) continue;
      wet += 0.25; if (z > 0) stern += 0.5;
      const vy = b.getVelocityAtWorldPoint(this._tmpF.set(px, py, pz), this._tmpQ).y;
      b.applyForce(this._tmpF.set(0, Math.max(0, (MASS * g / 4) * (d / DRAFT) * sink - vy * 900), 0), r);
    }
    this.wet = wet;
    if (!wet) { this.load = 0; return; }
    const on = this.driver && !this.dead, thr = on ? this.input.throttle : 0, st = on ? this.input.steer : 0, brake = on ? this.input.hand : 0;
    const max = thr < 0 ? 5 : this.maxSpeed, push = thr * THRUST * Math.max(0.25, stern) * Math.max(0, 1 - Math.abs(vf) / max * (Math.sign(vf) === Math.sign(thr) ? 1 : 0));
    const lx = -f.z, lz = f.x, vl = b.velocity.x * lx + b.velocity.z * lz, side = -vl * MASS * 2.2 * wet, drag = -vf * (90 + brake * 1600) * wet;
    b.applyForce(this._tmpF.set(f.x * (push + drag) + lx * side, 0, f.z * (push + drag) + lz * side), this._tmpW.set(0, 0, 0));
    const want = -st * TURN * clamp(vf / 6 + Math.sign(thr || 1) * Math.abs(thr) * 0.35, -1, 1);          // Ruder wirkt mit Fahrt oder Schub
    b.angularVelocity.y += (want - b.angularVelocity.y) * Math.min(1, dt * 3 * wet);
    this.load = Math.abs(thr);
  }

  update(dt) {
    super.update(dt);
    this.mgCd -= dt;
    if (this.wreck || this.wet < 0.5 || this.speed < 4) return;
    this.wakeT -= dt;
    if (this.wakeT > 0) return;
    this.wakeT = 0.16;                                                                                        // Kielwasser: vorhandene Wellenringe
    const p = this.body.position, f = this._fwdV;
    this.ctx.world?.waterFx?.ripple(p.x - f.x * 3, p.z - f.z * 3, 1.2 + this.speed * 0.12);
  }

  trackGun(point, dt) {
    if (this.wreck) return;
    const b = this.body, m = this.model;
    _q.copy(b.quaternion);
    _v.copy(GUN_PIVOT).applyQuaternion(_q).add(b.position);
    _w.copy(point).sub(_v).applyQuaternion(_q.invert());
    const d = Math.atan2(-_w.x, -_w.z) - this.turretYaw, r = 4 * dt;
    this.turretYaw = clamp(this.turretYaw + clamp(Math.atan2(Math.sin(d), Math.cos(d)), -r, r), -2.3, 2.3);   // nicht durch den eigenen Steuerstand
    this.gunPitch += clamp(clamp(Math.atan2(_w.y, Math.hypot(_w.x, _w.z)), -0.3, 0.7) - this.gunPitch, -r, r);
    m.turret.rotation.y = this.turretYaw; m.gun.rotation.x = this.gunPitch;
  }

  updateGunVectors() {
    this.model.root.updateMatrixWorld(true);
    this.model.mg.getWorldPosition(this._mgPos);
    this.gunDir.copy(_s.set(0, 0, -1).transformDirection(this.model.gun.matrixWorld));
  }
}
