// Helicopter weapons (mixed into Heli). Same calls for the player and for bots:
//   fireCannon(shooter)  fixed chin cannon along the nose (weapon 'heli_cannon', through ctx.weapons.fireBullet)
//   fireRocket(shooter)  two pods, alternating, 14 rockets, slow reload when not firing (existing rocket code: ctx.weapons.fireRocket)
//   aimDoor(yaw, pitch) / aimDoorAt(point, dt) / fireDoor(shooter)   door gun on the right side (weapon 'heli_mg')
// Muzzles lie outside the hull collider, so the helicopter never shoots itself.
import * as THREE from 'three';
import { WEAPONS } from '../../config.js';
import { CANNON, PODS, DOOR } from './consts.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _l = new THREE.Vector3();
const _qi = new THREE.Quaternion(), _ang = { yaw: 0, pitch: 0 };

function spread(d, s) {
  _r.set(d.z, 0, -d.x).normalize(); _u.crossVectors(d, _r);
  return d.addScaledVector(_r, (Math.random() - 0.5) * s).addScaledVector(_u, (Math.random() - 0.5) * s).normalize();
}

export class HeliGuns {
  tickGuns(dt) {
    this.rocketIdle += dt;
    if (this.rockets < PODS.max && this.rocketIdle > PODS.idle) this.rockets = Math.min(PODS.max, this.rockets + dt / PODS.regen);
  }

  fireCannon(shooter) {
    if (this.dead || this.wreck || this.cannonCd > 0) return false;
    const W = WEAPONS.heli_cannon, ctx = this.ctx;
    this.cannonCd = 60 / W.rpm; this.kick = 0.4;
    this.local(CANNON.muzzle, _o);
    _d.copy(this._fwdV);
    spread(_d, W.spread);
    if (ctx.weapons.fx && (this.shots = (this.shots || 0) + 1) % 2 === 0) ctx.weapons.fx.worldFlash(_o, 0.9);
    ctx.weapons.fireBullet(shooter, _o, _d, 'heli_cannon', _o);
    return true;
  }

  /** Whole rockets still available. */
  get rocketCount() { return Math.floor(this.rockets + 1e-6); }

  fireRocket(shooter) {
    if (this.dead || this.wreck || this.rocketCd > 0 || this.rocketCount < 1) return false;
    const ctx = this.ctx;
    this.rockets -= 1; this.rocketCd = PODS.interval; this.rocketIdle = 0; this.pod ^= 1;
    this.local(PODS.muzzles[this.pod], _o);
    _d.copy(this._fwdV);
    spread(_d, 0.012);
    ctx.weapons.fireRocket(shooter, _o, _d);
    const fx = ctx.weapons.fx;
    if (fx) { fx.worldFlash(_o, 1.2); _l.copy(_o).addScaledVector(_d, -0.8); fx.smoke(_l, 0.6, 1.2); }
    return true;
  }

  // ---------------------------------------------------------------- door gun
  /** Set the aim in the helicopter frame (clamped to the sweep: always to the right, never across the hull). */
  aimDoor(yaw, pitch) {
    this.gun.yaw = clamp(yaw, DOOR.yawMin, DOOR.yawMax);
    this.gun.pitch = clamp(pitch, DOOR.pitchMin, DOOR.pitchMax);
  }

  /** Gun angles (local yaw from the nose toward the right, pitch) that point the door gun at a world point. */
  doorAnglesTo(point, out) {
    _qi.copy(this.body.quaternion).invert();
    _l.copy(point).sub(this.body.position).applyQuaternion(_qi);
    const dx = _l.x - DOOR.pivot[0], dy = _l.y - DOOR.pivot[1], dz = _l.z - DOOR.pivot[2];
    out.yaw = Math.atan2(dx, -dz); out.pitch = Math.atan2(dy, Math.hypot(dx, dz));
    return out;
  }

  /** Swing the door gun toward a world point (bots): limited turn rate. */
  aimDoorAt(point, dt) {
    const a = this.doorAnglesTo(point, _ang), t = DOOR.turn * dt;
    this.aimDoor(this.gun.yaw + clamp(a.yaw - this.gun.yaw, -t, t), this.gun.pitch + clamp(a.pitch - this.gun.pitch, -t, t));
  }

  /** World muzzle position and direction of the door gun (out vectors). */
  doorRay(origin, dir) {
    this.model.root.updateMatrixWorld(true);
    this.model.doorMuzzle.getWorldPosition(origin);
    const y = this.gun.yaw, p = this.gun.pitch, cp = Math.cos(p);
    dir.set(Math.sin(y) * cp, Math.sin(p), -Math.cos(y) * cp).applyQuaternion(this.body.quaternion);
    return origin;
  }

  fireDoor(shooter) {
    if (this.dead || this.wreck || this.doorCd > 0) return false;
    const W = WEAPONS.heli_mg, ctx = this.ctx;
    this.doorCd = 60 / W.rpm;
    this.doorRay(_o, _d);
    spread(_d, W.spread);
    if (ctx.weapons.fx && (this.dshots = (this.dshots || 0) + 1) % 2 === 0) ctx.weapons.fx.worldFlash(_o, 0.8);
    ctx.weapons.fireBullet(shooter, _o, _d, 'heli_mg', _o);
    return true;
  }
}
