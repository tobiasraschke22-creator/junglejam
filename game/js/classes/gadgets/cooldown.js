// Cooldown per actor and gadget (seconds of game time; ctx.time stands still while paused). Starts at use.
// Switching the gadget never skips a running cooldown, because every gadget keeps its own timer. Dying resets (clear).
export function createCooldowns(now) {
  const byActor = new WeakMap();   // actor -> Map(gadgetId -> readyAt)
  const timers = (actor) => { let m = byActor.get(actor); if (!m) { m = new Map(); byActor.set(actor, m); } return m; };
  return {
    start(actor, id, seconds) { if (actor && seconds > 0) timers(actor).set(id, now() + seconds); },
    /** Seconds left (0 = ready). */
    remaining(actor, id) {
      const m = actor && byActor.get(actor), t = m && m.get(id);
      return t === undefined ? 0 : Math.max(0, t - now());
    },
    ready(actor, id) { return this.remaining(actor, id) <= 0; },
    /** Forget all timers of an actor (new life). */
    clear(actor) { if (actor) byActor.delete(actor); },
  };
}
