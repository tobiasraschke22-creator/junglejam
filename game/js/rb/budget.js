// Debris budget for the rigid-body world: which bodies go first when the cap is hit (far and resting ones),
// plus a frame-time guard that keeps a heavy physics step from snowballing (fewer sub-steps, shed far debris).
import * as CANNON from 'cannon-es';

const SLOW_MS = 16, VERY_SLOW_MS = 28, SHED = 0.15, SLACK = 0.1;

export function createBudget(ctx, list, dispose, baseSub) {
  const cam = ctx.camera.position;
  let sub = baseSub, calm = 0;
  const cand = [];

  /** Higher = removed earlier: far from the player, already resting, old. Very fresh pieces near the player last. */
  function score(e) {
    const p = e.body.position, dx = p.x - cam.x, dz = p.z - cam.z;
    return dx * dx + dz * dz + (e.body.sleepState === CANNON.Body.SLEEPING ? 900 : 0) + e.age * 20;
  }

  /** Remove up to n non-persistent bodies (never `keep`), best candidates first. */
  function evict(n, keep) {
    if (n <= 0) return;
    cand.length = 0;
    for (const e of list) if (!e.persistent && e !== keep) cand.push({ e, s: score(e) });
    cand.sort((a, b) => b.s - a.s);
    for (let i = 0; i < n && i < cand.length; i++) dispose(cand[i].e);
    cand.length = 0;
  }

  function loose() { let c = 0; for (const e of list) if (!e.persistent) c++; return c; }

  return {
    evict,
    /** Called after a body was added: if over the cap, drop a batch (cap + slack) so the next adds are free. */
    enforce(max, keep) {
      const over = loose() - max;
      if (over > 0) evict(over + Math.ceil(max * SLACK), keep);
    },
    /** Cap lowered at runtime (auto quality): trim at once. */
    trim(max) { const over = loose() - max; if (over > 0) evict(over, null); },
    get sub() { return sub; },
    /** Feed the measured cost of the last physics step (ms). */
    observe(ms) {
      if (ms > VERY_SLOW_MS) { sub = 1; calm = 0; evict(Math.ceil(loose() * SHED), null); }
      else if (ms > SLOW_MS) { sub = 1; calm = 0; }
      else if (sub < baseSub && ++calm > 90) { sub = baseSub; calm = 0; }
    },
  };
}
