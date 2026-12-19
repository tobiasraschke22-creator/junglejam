// Targets for guided missiles (Stinger on foot, jet seeker) and the lock warnings they cause (Bauplan 19 E9).
//   isAir(v)                       helicopter or jet
//   enemyVehicles(ctx, team, air, ground, out)   living enemy vehicles (not wrecks)
//   pickTarget(ctx, eye, fwd, o)   best vehicle inside a cone around `fwd` with a clear line of sight
//   markLock(ctx, v, level)        tell the target that somebody seeks (1) / has locked (2) it: v.lockT, v.lockLevel (read by vehicles/warn.js)
import * as THREE from 'three';

export const isAir = (v) => !!(v && (v.isHeli || v.isJet));

const _to = new THREE.Vector3();

/** Living enemy vehicles; air = helicopters + jets, ground = jeeps + tanks. */
export function enemyVehicles(ctx, team, air, ground, out = []) {
  out.length = 0;
  const list = ctx.vehicles && ctx.vehicles.list;
  if (!list) return out;
  for (const v of list) {
    if (!v || v.dead || v.wreck || !v.body || v.team === team) continue;
    if (isAir(v) ? air : ground) out.push(v);
  }
  return out;
}

const _list = [];

/**
 * Best target in front. o = { team, range, rangeGround, cone, coneKeep, current, air, ground, ignore (collider owner to skip) }.
 * Air targets win over ground targets; inside the same class the smallest angle to `fwd` wins. A current target is kept inside the wider coneKeep.
 */
export function pickTarget(ctx, eye, fwd, o) {
  enemyVehicles(ctx, o.team, o.air !== false, !!o.ground, _list);
  let best = null, bestScore = 1e9;
  for (const v of _list) {
    _to.copy(v.body.position).sub(eye);
    const d = _to.length(), air = isAir(v);
    if (d < 6 || d > (air ? o.range : o.rangeGround || o.range)) continue;
    const a = Math.acos(Math.min(1, fwd.dot(_to) / d));
    if (a >= (v === o.current ? o.coneKeep || o.cone : o.cone)) continue;
    const score = a + (air ? 0 : 0.5) - (v === o.current ? 0.05 : 0);
    if (score >= bestScore) continue;
    if (!ctx.physics.lineOfSight(eye, v.body.position, (c) => c !== v.collider && !(o.ignore && c === o.ignore))) continue;
    best = v; bestScore = score;
  }
  return best;
}

/** The target feels it: 1 = seeker searching on it, 2 = locked. Read by the warning system of the player's own vehicle. */
export function markLock(ctx, v, level) {
  if (!v) return;
  if (v.lockT !== ctx.time) v.lockLevel = 0;
  v.lockT = ctx.time; v.lockLevel = Math.max(v.lockLevel, level);
}

let hintEl = null;
/** Small German lock hint below the crosshair (shared by the jet seeker). */
export function lockHint(text, locked) {
  if (!hintEl) {
    hintEl = document.createElement('div');
    hintEl.id = 'jet-lock-hint';
    hintEl.style.cssText = 'position:fixed;left:50%;top:62%;transform:translateX(-50%);font:800 14px system-ui,sans-serif;letter-spacing:2px;text-shadow:0 0 6px #000;pointer-events:none;z-index:20;display:none';
    document.body.appendChild(hintEl);
  }
  hintEl.style.display = text ? 'block' : 'none';
  if (text) { hintEl.textContent = text; hintEl.style.color = locked ? '#ff5a4a' : '#ffd45e'; }
}
