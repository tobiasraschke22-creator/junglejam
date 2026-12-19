// Sound recipes of the air war (Bauplan 19 E9): lock / missile warning tones, seeker tones, flare ejection. Registered into the shared
// recipe table when this file is imported (weapons/flares.js, vehicles/warn.js, vehicles/jet/). Format: see recipes.js.
import { RECIPES } from './recipes.js';
import { MID, UI } from './recipe-kit.js';

Object.assign(RECIPES, {
  // own aircraft is being tracked (slow, low) / a missile is coming (fast, harsh)
  jet_warn_lock: { ...UI, vol: 0.55, layers: [
    { t: 'sine', f: 880, a: 0.004, d: 0.2, v: 0.5 },
    { t: 'sine', f: 1320, a: 0.004, d: 0.14, v: 0.18 },
  ] },
  jet_warn_missile: { ...UI, vol: 0.7, layers: [
    { t: 'square', f: 1900, a: 0.002, d: 0.09, v: 0.22, flt: { f: 3200, q: 1 } },
    { t: 'sine', f: 950, a: 0.002, d: 0.1, v: 0.4 },
  ] },
  // own seeker: searching tick / locked tone
  jet_tone_search: { ...UI, vol: 0.5, layers: [{ t: 'sine', f: 2100, a: 0.002, d: 0.05, v: 0.4 }] },
  jet_tone_lock: { ...UI, vol: 0.6, layers: [
    { t: 'sine', f: 2500, a: 0.002, d: 0.09, v: 0.4 },
    { t: 'sine', f: 3300, a: 0.002, d: 0.11, v: 0.25, at: 0.05 },
  ] },
  // flare leaves the dispenser: dull pop + hiss
  jet_flare: { ...MID, vol: 0.7, ref: 12, max: 260, layers: [
    { n: 'b', ft: 'lp', f: 700, f2: 200, a: 0.002, d: 0.12, v: 0.7 },
    { n: 'w', ft: 'bp', f: 3400, f2: 1800, q: 1, a: 0.004, d: 0.5, v: 0.4, hi: true },
  ] },
});
