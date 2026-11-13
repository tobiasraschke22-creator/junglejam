// Tempo malus of the dart pistol (`slow: { mul, time }` in WEAPONS): the hit actor runs at `mul` of its speed for `time` seconds.
// Bots are throttled from outside (ai/ stays untouched): after the AI step the horizontal speed is clamped to a fraction of walking pace.
// The player (only a target in network games) takes the multiplier through pl.dartSlow, read by player-update.js.
import { PLAYER } from '../config.js';

export function createSlow(ctx) {
  const until = new Map();   // actor -> { t: end time (ctx.time), mul }

  function apply(actor, slow) {
    if (!actor || !actor.alive || !slow) return;
    const e = until.get(actor), t = ctx.time + slow.time;
    if (!e || e.t < t) until.set(actor, { t, mul: slow.mul });
    if (actor.isPlayer) actor.dartSlow = slow.mul;
  }
  /** Current tempo multiplier of an actor (1 = not slowed). */
  const mulOf = (actor) => { const e = until.get(actor); return e && e.t > ctx.time ? e.mul : 1; };

  function update() {
    for (const [a, e] of until) {
      if (!a.alive || e.t <= ctx.time) { until.delete(a); if (a.isPlayer) a.dartSlow = 1; continue; }
      if (a.isPlayer || !a.velocity) continue;
      const cap = PLAYER.walkSpeed * e.mul * 1.1, v = a.velocity, sp = Math.hypot(v.x, v.z);
      if (sp > cap) { v.x *= cap / sp; v.z *= cap / sp; }
    }
  }
  const clear = () => { for (const a of until.keys()) if (a.isPlayer) a.dartSlow = 1; until.clear(); };
  ctx.events.on('matchStart', clear);
  return { apply, update, mulOf, clear, get size() { return until.size; } };
}
