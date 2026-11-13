// Gadget `defib` (Schnellwecker, medic): revives the nearest fallen team mate in `reviveMul` x the normal hold time (no key hold needed).
// Without a fallen mate in reach nothing happens (no cooldown). Moving away or dying cancels it. The cooldown is the recharge.
import { registerUse } from './registry.js';
import { addSystem, toast } from './fx-common.js';
import { REVIVE } from '../defs.js';

let ch = null;                                                  // running channel { actor, target, t, need }
const REACH = REVIVE.range * 1.6;

registerUse('defib', (ctx, actor, def) => {
  const R = ctx.classes && ctx.classes.revive;
  if (!R || ch) return false;
  const target = R.nearest(actor, REACH, def.reviveMul * REVIVE.holdTime + 0.5);
  if (!target) { if (actor.isPlayer) toast('KEIN GEFALLENER KAMERAD IN REICHWEITE'); return false; }
  ch = { actor, target, t: 0, need: REVIVE.holdTime * def.reviveMul };
  return true;
});

const prompt = (ctx, v) => { const K = ctx.classes && ctx.classes.debug; if (K) K.prompt = v; };

addSystem({
  update(ctx, dt) {
    if (!ch) return;
    const R = ctx.classes.revive, d = R.downed.get(ch.target), a = ch.actor;
    const lost = !a.alive || !d || ch.target.alive || Math.hypot(d.x - a.position.x, d.z - a.position.z) > REACH * 1.4;
    if (lost) { if (a.isPlayer) { toast('SCHNELLWECKER ABGEBROCHEN'); prompt(ctx, null); } ch = null; return; }
    ch.t += dt;
    if (a.isPlayer) prompt(ctx, { text: `SCHNELLWECKER: ${ch.target.name.toUpperCase()}`, progress: ch.t / ch.need });
    if (ch.t >= ch.need) { R.revive(a, ch.target); if (a.isPlayer) prompt(ctx, null); ch = null; }
  },
  clear() { ch = null; },
});
