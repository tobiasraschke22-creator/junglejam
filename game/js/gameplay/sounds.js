// Sound recipes of the gameplay extras (registered into the shared table, see audio/recipes.js).
import { RECIPES } from '../audio/recipes.js';

const NEAR = { vol: 0.9, ref: 6, roll: 0.15, max: 140, lp: false, pri: 2 };

Object.assign(RECIPES, {
  // glass pane shot out: bright crack + falling shards
  glass_break: { ...NEAR, vol: 1, ref: 8, max: 160, layers: [
    { n: 'w', ft: 'hp', f: 3200, a: 0.001, d: 0.08, v: 0.8, hi: true },
    { t: 'sine', f: 4200, f2: 3000, a: 0.001, d: 0.18, v: 0.22, r: 0.2, hi: true },
    { t: 'sine', f: 6100, f2: 4800, a: 0.001, d: 0.14, v: 0.14, r: 0.3, hi: true, at: 0.04 },
    { n: 'w', ft: 'bp', f: 5200, q: 3, a: 0.001, d: 0.12, v: 0.3, at: 0.1, hi: true },
    { n: 'w', ft: 'bp', f: 4400, q: 4, a: 0.001, d: 0.1, v: 0.22, at: 0.2, hi: true },
  ] },
  impact_glass: { ...NEAR, vol: 0.8, ref: 5, layers: [
    { n: 'w', ft: 'hp', f: 3600, a: 0.001, d: 0.05, v: 0.6, hi: true },
    { t: 'sine', f: 3300, f2: 2600, a: 0.001, d: 0.08, v: 0.2, r: 0.15, hi: true },
  ] },
  // explosive charge: plant click, countdown beep, final beep
  charge_plant: { ...NEAR, vol: 0.8, ref: 4, layers: [
    { n: 'w', ft: 'bp', f: 1800, q: 3, a: 0.001, d: 0.04, v: 0.6 },
    { t: 'tri', f: 320, f2: 180, a: 0.001, d: 0.08, v: 0.5 },
  ] },
  charge_beep: { ...NEAR, vol: 0.9, ref: 6, max: 120, layers: [
    { t: 'sine', f: 2100, a: 0.001, d: 0.09, v: 0.5 },
    { t: 'sine', f: 4200, a: 0.001, d: 0.05, v: 0.12, hi: true },
  ] },
  crate_open: { ...NEAR, vol: 0.8, ref: 4, layers: [
    { n: 'w', ft: 'bp', f: 700, q: 1.5, a: 0.002, d: 0.1, v: 0.6 },
    { t: 'tri', f: 180, f2: 120, a: 0.001, d: 0.12, v: 0.5 },
    { n: 'w', ft: 'hp', f: 3000, a: 0.001, d: 0.03, v: 0.3, at: 0.1, hi: true },
  ] },
  order_radio: { vol: 0.6, ref: 1, roll: 0, max: 1e9, lp: false, pri: 3, layers: [
    { t: 'sine', f: 1500, a: 0.001, d: 0.05, v: 0.3 },
    { t: 'sine', f: 1100, a: 0.001, d: 0.06, v: 0.3, at: 0.07 },
  ] },
});
