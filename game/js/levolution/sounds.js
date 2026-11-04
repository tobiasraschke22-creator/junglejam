// WebAudio recipes for the collapse (registered into the shared recipe table, see audio/recipes.js).
import { RECIPES } from '../audio/recipes.js';

const BIG = { vol: 1.15, ref: 90, roll: 0.12, max: 1000, lp: true, pri: 3 };

export const LEVO_SOUNDS = {
  // long structural groan before the fall
  levo_groan: { ...BIG, layers: [
    { t: 'saw', f: 52, f2: 31, a: 0.5, d: 2.2, v: 0.14, flt: { f: 150, q: 2.5 } },
    { t: 'sine', f: 66, f2: 33, a: 0.4, d: 2.5, v: 0.55 },
    { n: 'b', ft: 'lp', f: 260, f2: 70, a: 0.4, d: 2.2, v: 0.85 },
    { n: 'w', ft: 'bp', f: 1100, f2: 300, q: 1.2, a: 0.1, d: 0.5, v: 0.3, at: 0.6, hi: true },
    { n: 'w', ft: 'bp', f: 1700, f2: 500, q: 1.5, a: 0.05, d: 0.35, v: 0.35, at: 1.5, hi: true },
    { n: 'b', ft: 'lp', f: 200, f2: 60, a: 0.5, d: 1.8, v: 0.7, at: 1.8 },
  ] },
  // the neck snaps, the sphere breaks away
  levo_snap: { ...BIG, ref: 70, layers: [
    { n: 'w', ft: 'hp', f: 1800, a: 0.001, d: 0.12, v: 0.7, hi: true },
    { n: 'w', ft: 'bp', f: 900, f2: 200, q: 0.7, a: 0.002, d: 0.6, v: 0.9 },
    { t: 'sine', f: 110, f2: 28, a: 0.002, d: 1.4, v: 1.1 },
    { n: 'b', ft: 'lp', f: 700, f2: 90, a: 0.004, d: 1.9, v: 1.0 },
  ] },
  // sustained deep rumble of the whole fall (about 8 s)
  levo_rumble: { ...BIG, vol: 1.3, layers: [
    { t: 'sine', f: 44, f2: 24, a: 0.8, d: 7.5, v: 0.8 },
    { t: 'sine', f: 31, f2: 20, a: 1.2, d: 7.0, v: 0.55, at: 0.3 },
    { n: 'b', ft: 'lp', f: 180, f2: 55, a: 0.6, d: 1.6, v: 1.0 },
    { n: 'b', ft: 'lp', f: 220, f2: 60, a: 0.5, d: 1.7, v: 1.0, at: 1.5 },
    { n: 'b', ft: 'lp', f: 260, f2: 60, a: 0.5, d: 1.7, v: 1.0, at: 3.0 },
    { n: 'b', ft: 'lp', f: 200, f2: 50, a: 0.5, d: 1.8, v: 0.9, at: 4.5 },
    { n: 'b', ft: 'lp', f: 150, f2: 40, a: 0.6, d: 2.2, v: 0.8, at: 6.0 },
    { n: 'w', ft: 'bp', f: 700, f2: 250, q: 0.8, a: 0.6, d: 1.8, v: 0.18, at: 1.0, hi: true },
    { n: 'w', ft: 'bp', f: 600, f2: 200, q: 0.8, a: 0.6, d: 1.8, v: 0.16, at: 4.0, hi: true },
  ] },
  // sphere / big section hits the ground
  levo_crash: { ...BIG, vol: 1.4, ref: 100, layers: [
    { t: 'sine', f: 78, f2: 18, a: 0.003, d: 2.8, v: 1.3 },
    { n: 'b', ft: 'lp', f: 900, f2: 60, q: 0.5, a: 0.003, d: 2.4, v: 1.3 },
    { n: 'w', ft: 'bp', f: 1500, f2: 300, q: 0.6, a: 0.002, d: 0.7, v: 0.7 },
    { n: 'b', ft: 'lp', f: 300, f2: 55, a: 0.2, d: 2.4, v: 0.8, at: 0.5 },
    { n: 'w', ft: 'bp', f: 2500, f2: 800, q: 2, a: 0.001, d: 0.05, v: 0.4, at: 0.9, hi: true },
    { n: 'w', ft: 'bp', f: 2000, f2: 700, q: 2, a: 0.001, d: 0.05, v: 0.35, at: 1.3, hi: true },
  ] },
};

let done = false;
export function registerSounds() {
  if (done) return;
  done = true;
  Object.assign(RECIPES, LEVO_SOUNDS);
}
