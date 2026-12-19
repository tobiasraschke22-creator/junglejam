// Jet weapons (mixed into Jet): nose cannon (weapon 'jet_cannon', through ctx.weapons.fireBullet) and 4 guided missiles
// ('jet_missile', through ctx.weapons.fireRocket with a target; the seeker is in lock.js). Rearm on the ground.
import * as THREE from 'three';
import { WEAPONS } from '../../config.js';
import { CANNON, PYLONS, MISSILES } from './consts.js';

const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3();

export class JetGuns {
  tickGuns(dt) {
    this.missileIdle += dt;
    const regen = this.grounded && this.speed < 5 ? 3 : MISSILES.regen;     // landed: quick rearm
    if (this.missiles < MISSILES.max && (this.missileIdle > MISSILES.idle || this.grounded)) this.missiles = Math.min(MISSILES.max, this.missiles + dt / regen);
    const m = this.model.missiles, n = this.missileCount;
    for (let i = 0; i < m.length; i++) m[i].visible = !this.wreck && i < n;
  }

  get missileCount() { return Math.floor(this.missiles + 1e-6); }

  fireCannon(shooter) {
    if (this.dead || this.wreck || this.cannonCd > 0) return false;
    const W = WEAPONS.jet_cannon, ctx = this.ctx;
    this.cannonCd = 60 / W.rpm;
    this.local(CANNON.muzzle, _o);
    _d.copy(this._fwdV);
    _r.set(_d.z, 0, -_d.x).normalize(); _u.crossVectors(_d, _r);
    _d.addScaledVector(_r, (Math.random() - 0.5) * W.spread).addScaledVector(_u, (Math.random() - 0.5) * W.spread).normalize();
    if (ctx.weapons.fx && (this.shots = (this.shots || 0) + 1) % 2 === 0) ctx.weapons.fx.worldFlash(_o, 0.9);
    ctx.weapons.fireBullet(shooter, _o, _d, 'jet_cannon', _o);
    return true;
  }

  /** target = vehicle with lock (or null = unguided). Launched from the next free station, alternating left / right. */
  fireMissile(shooter, target) {
    if (this.dead || this.wreck || this.missileCd > 0 || this.missileCount < 1) return false;
    const ctx = this.ctx;
    const st = this.missileCount - 1;                               // the last visible missile leaves first
    this.missiles -= 1; this.missileCd = MISSILES.interval; this.missileIdle = 0;
    this.local(PYLONS[st], _o);
    _d.copy(this._fwdV);
    _o.addScaledVector(_d, -0.6);
    ctx.weapons.fireRocket(shooter, _o, _d, 'jet_missile', target || null);
    const fx = ctx.weapons.fx;
    if (fx) { fx.worldFlash(_o, 1.2); fx.smoke(_o, 0.7, 1.4); }
    return true;
  }
}
