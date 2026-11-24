// Sounds of the field mortar, hung onto the shared recipe table (imported once at page load, like classes/audio-patch.js):
// `mortar_plop` = the hollow "plop" of the shell leaving the tube, `mortar_whistle` = whistling in the last second of the flight.
import { RECIPES } from '../audio/recipes.js';

if (RECIPES.rifle && !RECIPES.mortar_plop) {
  RECIPES.mortar_plop = { vol: 1.9, ref: 22, roll: 0.35, max: 420, lp: true, pri: 2, layers: [
    { t: 'sine', f: 170, f2: 46, a: 0.002, d: 0.26, v: 1.0 },
    { n: 'b', ft: 'lp', f: 1200, f2: 180, a: 0.003, d: 0.4, v: 0.9 },
    { n: 'w', ft: 'bp', f: 1900, f2: 650, q: 0.8, a: 0.001, d: 0.07, v: 0.5, hi: true },
    { t: 'tri', f: 640, f2: 250, a: 0.004, d: 0.2, v: 0.22, at: 0.01 },
    { n: 'b', ft: 'lp', f: 420, f2: 110, a: 0.03, d: 0.9, v: 0.25, at: 0.12, hi: true },
  ] };
  RECIPES.mortar_whistle = { vol: 1.2, ref: 30, roll: 0.3, max: 500, lp: true, pri: 2, layers: [
    { t: 'sine', f: 2300, f2: 620, a: 0.25, d: 1.05, v: 0.2 },
    { t: 'sine', f: 2350, f2: 650, a: 0.25, d: 1.05, v: 0.12 },
    { n: 'w', ft: 'bp', f: 3000, f2: 900, q: 4, a: 0.2, d: 1.05, v: 0.26 },
  ] };
}
