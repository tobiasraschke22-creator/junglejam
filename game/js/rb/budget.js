// Debris budget for the rigid-body world.
//  - hard cap on loose bodies (per quality stage, lowered further by the frame-time guard); when it is hit the farthest,
//    already resting and oldest pieces go first, in batches so the next spawns are free;
//  - frame-time guard: the measured cost of the physics step steers a scale factor (0.25..1) for the body cap and the
//    mirror cap, and drops to a single sub-step per frame while the step is slow, so one heavy frame cannot snowball.
import * as CANNON from 'cannon-es';

const SLOW_MS = 8, VERY_SLOW_MS = 20, CALM_MS = 4, SHED = 0.3, SLACK = 0.1, MIN_SCALE = 0.25;

export function createBudget(ctx, list, dispose, baseSub, getMax) {
  const cam = ctx.camera.position;
  let sub = baseSub, calm = 0, scale = 1;
  const cand = [];

  /** Higher = removed earlier: far from the player, already resting, old. Fresh pieces near the player go last. */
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
  const cap = () => Math.max(20, Math.round(getMax() * scale));

  return {
    /** Effective cap on loose bodies (quality cap x guard scale). */
    cap,
    /** Scale for the mirror (static copies) cap. */
    get scale() { return scale; },
    /** After a body was added: if over the cap, drop a batch (cap + slack) so the next adds are free. */
    enforce(keep) {
      const c = cap(), over = loose() - c;
      if (over > 0) evict(over + Math.ceil(c * SLACK), keep);
    },
    /** Cap lowered at runtime (auto quality): trim at once. */
    trim() { evict(loose() - cap(), null); },
    get sub() { return sub; },
    /** Feed the measured cost (ms) of the last physics update. */
    observe(ms) {
      if (ms > SLOW_MS) {
        calm = 0; sub = 1;
        scale = Math.max(MIN_SCALE, scale * (ms > VERY_SLOW_MS ? 0.6 : 0.85));
        if (ms > VERY_SLOW_MS) evict(Math.ceil(loose() * SHED), null); else evict(loose() - cap(), null);
      } else if (ms < CALM_MS) {
        if (++calm > 120) { calm = 0; sub = baseSub; scale = Math.min(1, scale * 1.15); }
      } else calm = 0;
    },
  };
}
