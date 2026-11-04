// WebAudio recipes for the lift (registered into the shared recipe table, see audio/recipes.js).
import { RECIPES } from '../../audio/recipes.js';

const LIFT = { vol: 0.9, ref: 5, roll: 1.2, max: 90, lp: true, pri: 1 };

export const LIFT_SOUNDS = {
  // sliding steel doors: soft whoosh with a clunk at the start and a thud at the end
  lift_door: { ...LIFT, layers: [
    { n: 'w', ft: 'bp', f: 1800, f2: 700, q: 0.8, a: 0.08, d: 0.9, v: 0.22 },
    { n: 'b', ft: 'lp', f: 320, a: 0.002, d: 0.1, v: 0.5 },
    { n: 'b', ft: 'lp', f: 240, a: 0.002, d: 0.14, v: 0.6, at: 0.95 },
  ] },
  // arrival chime
  lift_ding: { ...LIFT, ref: 8, layers: [
    { t: 'sine', f: 1318, a: 0.002, d: 1.3, v: 0.32 },
    { t: 'sine', f: 1976, a: 0.002, d: 1.0, v: 0.16, at: 0.01 },
    { t: 'sine', f: 659, a: 0.002, d: 1.5, v: 0.12 },
  ] },
  // motor hum of the cabin (replayed every ~2 s while it drives)
  lift_run: { ...LIFT, layers: [
    { t: 'sine', f: 56, f2: 62, a: 0.35, d: 2.3, v: 0.22 },
    { t: 'saw', f: 41, f2: 44, a: 0.35, d: 2.3, v: 0.05, flt: { f: 140, q: 1 } },
    { n: 'b', ft: 'lp', f: 260, a: 0.45, d: 2.1, v: 0.22 },
    { n: 'w', ft: 'bp', f: 900, f2: 600, q: 1, a: 0.5, d: 1.8, v: 0.04, hi: true },
  ] },
};

let done = false;
export function registerLiftSounds() {
  if (done) return;
  done = true;
  Object.assign(RECIPES, LIFT_SOUNDS);
}
