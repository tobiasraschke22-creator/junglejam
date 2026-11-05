// Small free-standing fires (bins, wreckage) that are not part of the flammable-prop system: flames + smoke from the destruct particle
// system, a damage zone that grows while it burns, burning out at the end. Damage is small and counts no score.
import { coreOf, hurtArea, sound, v3 } from './common.js';

/** spots: add({ x, y, z, delay, dur, r0, r1, dps }); update(dt) -> true when every fire is out. */
export function createBurn(ctx, H) {
  const S = coreOf(ctx), spots = [];
  let t = 0;
  return {
    add(s) { spots.push({ r0: 0.9, r1: 2.2, dps: 7, dur: 12, delay: 0, ...s, fl: 0, sm: 0, ck: 0 }); },
    get size() { return spots.length; },
    update(dt) {
      t += dt;
      let live = 0;
      for (const s of spots) {
        const a = t - s.delay;
        if (a < 0) { live++; continue; }
        if (a > s.dur) continue;
        live++;
        const out = a > s.dur - 3 ? (s.dur - a) / 3 : 1;                  // last 3 s: dying down
        const r = s.r0 + (s.r1 - s.r0) * Math.min(1, a / 8);
        if ((s.fl -= dt) <= 0) { s.fl = 0.09; S.fx.flame(s.x + (Math.random() - 0.5) * r, s.y + 0.1, s.z + (Math.random() - 0.5) * r, out > 0.5 ? 2 : 1); }
        if ((s.sm -= dt) <= 0) { s.sm = 0.35; S.fx.smoke(s.x, s.y + 1.2, s.z, 1, 0.8 + a * 0.05); }
        if ((s.ck -= dt) <= 0) { s.ck = 1.4; sound(ctx, 'fire_crackle', v3(s.x, s.y, s.z), 0.8); }
        hurtArea(ctx, s.x, s.z, r, s.dps * dt * out, 'fire', { y: s.y - 0.5, hy: 2.2, falloff: 0.3 });
      }
      return live === 0;
    },
  };
}
