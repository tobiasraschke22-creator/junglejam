// Jet bot pilot, weapons and self-defence (Bauplan 19 E10): cannon bursts, guided / dumb-fire missiles, flares and a break turn when the
// warning system (vehicles/countermeasures.js missileWarning / lockWarning) says somebody shoots at us.
import * as THREE from 'three';
import { WEAPONS } from '../../config.js';
import { CANNON } from './consts.js';
import { friendlyNear } from '../heli/bot-target.js';
import { clamp } from './bot-guide.js';

export const jetStats = { launches: 0, landings: 0, attacks: 0, air: 0, cannon: 0, missiles: 0, flares: 0, evades: 0, goArounds: 0, aborts: 0, airKills: 0, groundHits: 0 };
const _m = new THREE.Vector3(), _d = new THREE.Vector3();

/**
 * Cannon: a burst when the nose is on the aim point `tp` (world) within range. Returns true while shooting.
 * limit = longest range, err0 = allowed nose error at 100 m (rad).
 */
export function cannonAt(ctx, bot, v, h, tp, dist, dt, limit = 400, tol = 0.045) {
  v.local(CANNON.muzzle, _m);
  _d.copy(tp).sub(_m).normalize();
  const err = Math.acos(clamp(v._fwdV.dot(_d), -1, 1));
  if (h.burstPause > 0) { h.burstPause -= dt; return false; }
  if (dist > limit || dist < 60 || err > tol + 2.5 / Math.max(dist, 60)) return false;
  if (h.burstLeft <= 0) h.burstLeft = Math.max(8, Math.round(bot.diff.burst * 2.2 * (0.7 + Math.random() * 0.7)));
  if (v.fireCannon(bot)) {
    jetStats.cannon++; h.passShots++; h.burstLeft--;
    if (h.burstLeft <= 0) h.burstPause = 0.35 + (1 - bot.diff.accuracy) * 0.9;
    return true;
  }
  return false;
}

/**
 * Missile at `target` (a vehicle, or null for a dumb-fire at a ground point when the nose is on it). The seeker (v.seek, called by the
 * caller every frame) must hold the lock on the target. Returns true when one left the rail.
 */
export function missileAt(ctx, bot, v, h, target, tp, dist, now) {
  if (now < h.missileCd || v.missileCount < 1 || dist < 200 || dist > 700) return false;
  if (target) {
    const L = v.lockS;
    if (L.target !== target || L.t < WEAPONS.jet_missile.guided.lock) return false;
    if (v.fireMissile(bot, v.takeLock())) { jetStats.missiles++; h.passShots++; h.missileCd = now + 2.6; return true; }
    return false;
  }
  _d.copy(tp).sub(v.body.position).normalize();
  if (_d.dot(v._fwdV) < 0.9985 || friendlyNear(ctx, bot, tp.x, tp.z, 22)) return false;     // within ~3 degrees and nobody of ours near
  if (v.fireMissile(bot, null)) { jetStats.missiles++; h.passShots++; h.missileCd = now + 3.5; return true; }
  return false;
}

/**
 * Self-defence. Warning sounds: pop flares after the pilot's reaction time (one salvo per 0.7 s while it lasts) and fly a break turn for ~1.8 s.
 * Returns true while the break turn is active (the caller must then not steer).
 */
export function defend(ctx, bot, v, h, now) {
  const warn = v.missileWarning;
  if (warn) {
    if (!h.warnT || now - h.warnLast > 2.5) { h.warnT = now; jetStats.evades++; h.evadeSign = Math.random() < 0.5 ? -1 : 1; }
    h.warnLast = now;
    if (now - h.warnT >= bot.diff.reaction * 0.5 && v.popFlares(bot)) jetStats.flares++;
    h.evadeUntil = Math.max(h.evadeUntil, now + 1.8);
  }
  if (now >= h.evadeUntil) return false;
  const i = v.input;
  i.roll = h.evadeSign; i.pitch = h.need > 0.1 ? 1 : 0.8; i.yaw = 0; i.thr = 1; i.ab = false;
  return true;
}
