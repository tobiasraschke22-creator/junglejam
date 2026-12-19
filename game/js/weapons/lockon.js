// Stinger lock-on (WEAPONS `guided: { lock, turn }`): while aiming, an enemy helicopter or jet (Bauplan 19 E9) inside a narrow cone in front of the crosshair
// and in sight is acquired; after `lock` seconds it counts as locked and the next rocket homes onto it. Shooting without a lock
// fires a plain rocket. A small German hint ("ZIEL AUFSCHALTEN" / "ZIEL ERFASST") shows the state.
import * as THREE from 'three';
import { enemyVehicles, markLock } from './air-targets.js';

const CONE = 0.11, CONE_LOCKED = 0.2;   // half angles (rad): to acquire / to keep a locked target
const _eye = new THREE.Vector3(), _fwd = new THREE.Vector3(), _to = new THREE.Vector3();

export function createLockon(ctx, play) {
  const S = { target: null, t: 0, tone: false };
  let el = null;
  function hint(text, locked) {
    if (!el) {
      el = document.createElement('div');
      el.id = 'lock-hint';
      el.style.cssText = 'position:fixed;left:50%;top:60%;transform:translateX(-50%);font:800 14px system-ui,sans-serif;letter-spacing:2px;text-shadow:0 0 6px #000;pointer-events:none;z-index:20;display:none';
      document.body.appendChild(el);
    }
    el.style.display = text ? 'block' : 'none';
    if (text) { el.textContent = text; el.style.color = locked ? '#ff5a4a' : '#ffd45e'; }
  }
  const air = [];
  const enemyHelis = (team) => enemyVehicles(ctx, team, true, false, air);   // helicopters and jets
  function reset() { S.target = null; S.t = 0; S.tone = false; hint(''); }

  /** Per frame. w = attachment-aware weapon values; aim01 = aim progress. Only does work for guided weapons. */
  function update(dt, pl, w, aim01) {
    if (!w.guided || !pl.alive || aim01 < 0.5 || ctx.paused) { if (S.target || S.t) reset(); else hint(''); return; }
    const cam = ctx.camera;
    cam.getWorldDirection(_fwd);
    pl.eyePosition(_eye);
    const g = w.guided;
    let best = null, bestA = CONE;
    for (const v of enemyHelis(pl.team)) {
      _to.copy(v.body.position).sub(_eye);
      const d = _to.length();
      if (d > w.range || d < 5) continue;
      const a = Math.acos(Math.min(1, _fwd.dot(_to) / d));
      if (a >= (v === S.target ? CONE_LOCKED : bestA) || !ctx.physics.lineOfSight(_eye, v.body.position, (c) => c !== v.collider)) continue;
      if (v === S.target) { best = v; break; }
      best = v; bestA = a;
    }
    if (best !== S.target) { S.target = best; S.t = 0; S.tone = false; }
    if (!S.target) { hint(''); return; }
    S.t += dt;
    markLock(ctx, S.target, S.t >= g.lock ? 2 : 1);   // the target's warning system beeps (vehicles/warn.js)
    if (S.t >= g.lock) {
      if (!S.tone) { S.tone = true; play('hitmarker'); }
      hint('ZIEL ERFASST', true);
    } else hint('ZIEL AUFSCHALTEN ' + Math.round((S.t / g.lock) * 100) + ' %', false);
  }

  /** The locked helicopter for the shot that is fired now (and drops the lock), or null. */
  function take(w) {
    const v = w.guided && S.target && S.t >= w.guided.lock && !S.target.dead ? S.target : null;
    if (v) { S.target = null; S.t = 0; S.tone = false; hint(''); }
    return v;
  }
  return { update, take, reset, get target() { return S.target; } };
}
