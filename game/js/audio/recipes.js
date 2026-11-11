// Declarative sound recipes. Every sound is a list of layers rendered with WebAudio (no files).
//
// Layer kinds
//   noise: { n:'w'|'p'|'b', ft:'lp'|'bp'|'hp', f, f2?, q?, a?, d, v, at?, r?, hi? }
//   tone : { t:'sine'|'square'|'saw'|'tri', f, f2?, a?, d, v, at?, r?, flt?:{f,q}, hi? }
// f -> f2 is an exponential sweep over the layer, a = attack, d = decay, v = peak volume,
// at = start offset, r = random pitch jitter (fraction), hi = skipped for far-away listeners.
//
// Per-sound distance model: vol (master gain), ref (full volume inside), roll (rolloff factor),
// max (inaudible beyond), lp (distance low-pass), pri (voice-stealing priority).
import { GUN, LOUD, MID, NEAR, UI } from './recipe-kit.js';
import { RECIPES_WORLD } from './recipes-world.js';
import { BUILDERS } from './builders.js';

export { BUILDERS };

export const RECIPES = {
  // ------------------------------------------------------------ gunfire
  rifle: { ...GUN, layers: [
    { n: 'w', ft: 'hp', f: 2000, q: 0.7, a: 0.001, d: 0.045, v: 0.5, hi: true },
    { n: 'w', ft: 'bp', f: 1300, f2: 480, q: 0.6, a: 0.001, d: 0.16, v: 0.85, r: 0.08 },
    { t: 'sine', f: 175, f2: 46, a: 0.001, d: 0.13, v: 0.95, r: 0.05 },
    { n: 'b', ft: 'lp', f: 900, f2: 200, a: 0.005, d: 0.55, v: 0.5, at: 0.03 },
    { n: 'b', ft: 'lp', f: 500, f2: 150, a: 0.02, d: 0.75, v: 0.2, at: 0.17, hi: true },
  ] },
  sniper: { ...GUN, vol: 1.1, ref: 20, roll: 0.35, max: 420, layers: [
    { n: 'w', ft: 'hp', f: 1400, q: 0.7, a: 0.001, d: 0.07, v: 0.6, hi: true },
    { n: 'w', ft: 'bp', f: 800, f2: 260, q: 0.5, a: 0.001, d: 0.3, v: 0.95 },
    { t: 'sine', f: 120, f2: 30, a: 0.001, d: 0.32, v: 1.1 },
    { n: 'b', ft: 'lp', f: 700, f2: 120, a: 0.01, d: 1.2, v: 0.55, at: 0.04 },
    { n: 'b', ft: 'lp', f: 400, f2: 100, a: 0.05, d: 1.4, v: 0.3, at: 0.3 },
  ] },
  pistol: { ...GUN, vol: 0.9, ref: 10, roll: 0.55, max: 240, layers: [
    { n: 'w', ft: 'hp', f: 3000, q: 0.7, a: 0.001, d: 0.035, v: 0.55, hi: true },
    { n: 'w', ft: 'bp', f: 1700, f2: 700, q: 0.7, a: 0.001, d: 0.1, v: 0.8, r: 0.08 },
    { t: 'sine', f: 240, f2: 70, a: 0.001, d: 0.09, v: 0.8 },
    { n: 'b', ft: 'lp', f: 1000, f2: 250, a: 0.004, d: 0.32, v: 0.4, at: 0.02 },
    { n: 'b', ft: 'lp', f: 600, f2: 180, a: 0.02, d: 0.5, v: 0.15, at: 0.12, hi: true },
  ] },
  rpg: { ...GUN, vol: 1.1, ref: 24, roll: 0.35, max: 420, layers: [
    { n: 'w', ft: 'bp', f: 400, f2: 2200, q: 0.6, a: 0.02, d: 0.5, v: 0.8 },
    { t: 'sine', f: 90, f2: 28, a: 0.002, d: 0.45, v: 1.0 },
    { n: 'b', ft: 'lp', f: 1400, f2: 150, a: 0.003, d: 0.9, v: 1.0 },
    { n: 'w', ft: 'hp', f: 2500, a: 0.001, d: 0.06, v: 0.4, hi: true },
    { n: 'b', ft: 'lp', f: 500, f2: 120, a: 0.06, d: 1.3, v: 0.3, at: 0.35, hi: true },
  ] },
  whiz: { ...MID, vol: 0.7, ref: 3, max: 30, layers: [
    { n: 'w', ft: 'bp', f: 4200, f2: 1300, q: 2, a: 0.01, d: 0.13, v: 0.4, r: 0.15 },
  ] },
  explosion: { ...LOUD, layers: [
    { t: 'sine', f: 95, f2: 24, a: 0.003, d: 1.1, v: 1.25 },
    { n: 'b', ft: 'lp', f: 3200, f2: 120, q: 0.5, a: 0.002, d: 1.6, v: 1.3 },
    { n: 'w', ft: 'bp', f: 1900, f2: 300, q: 0.6, a: 0.001, d: 0.38, v: 0.8 },
    { n: 'w', ft: 'hp', f: 3500, a: 0.001, d: 0.09, v: 0.45, hi: true },
    { n: 'b', ft: 'lp', f: 300, f2: 60, a: 0.1, d: 2.4, v: 0.55, at: 0.25 },
    { n: 'b', ft: 'lp', f: 420, f2: 90, a: 0.05, d: 1.5, v: 0.28, at: 0.6, hi: true },
  ] },

  // ------------------------------------------------------------ handling
  reload: { ...UI, vol: 0.8, layers: [
    { n: 'w', ft: 'bp', f: 2500, q: 3, a: 0.001, d: 0.03, v: 0.45, at: 0.25 },
    { t: 'sine', f: 900, f2: 700, a: 0.001, d: 0.05, v: 0.2, at: 0.25 },
    { n: 'b', ft: 'lp', f: 650, a: 0.002, d: 0.09, v: 0.75, at: 1.05 },
    { n: 'w', ft: 'bp', f: 2000, q: 2, a: 0.001, d: 0.05, v: 0.45, at: 1.05 },
    { n: 'w', ft: 'bp', f: 3000, q: 4, a: 0.001, d: 0.025, v: 0.5, at: 1.62 },
    { t: 'sine', f: 1500, f2: 1100, a: 0.001, d: 0.06, v: 0.15, at: 1.62 },
    { n: 'w', ft: 'bp', f: 2600, q: 4, a: 0.001, d: 0.025, v: 0.45, at: 1.74 },
  ] },
  empty: { ...UI, vol: 0.8, layers: [
    { n: 'w', ft: 'bp', f: 3500, q: 5, a: 0.001, d: 0.015, v: 0.55 },
    { t: 'sine', f: 1300, f2: 900, a: 0.001, d: 0.03, v: 0.15 },
    { n: 'w', ft: 'bp', f: 2800, q: 5, a: 0.001, d: 0.012, v: 0.3, at: 0.035 },
  ] },
  switch: { ...UI, vol: 0.7, layers: [
    { n: 'w', ft: 'bp', f: 1800, f2: 800, q: 0.8, a: 0.04, d: 0.12, v: 0.22 },
    { n: 'w', ft: 'bp', f: 3000, q: 4, a: 0.001, d: 0.02, v: 0.4, at: 0.14 },
    { n: 'b', ft: 'lp', f: 400, a: 0.001, d: 0.05, v: 0.4, at: 0.15 },
  ] },
  grenade_throw: { ...MID, vol: 0.8, ref: 8, layers: [
    { n: 'w', ft: 'bp', f: 3200, q: 5, a: 0.001, d: 0.02, v: 0.4 },
    { t: 'sine', f: 2500, f2: 2400, a: 0.001, d: 0.15, v: 0.1, at: 0.05 },
    { n: 'w', ft: 'bp', f: 500, f2: 1800, q: 0.7, a: 0.08, d: 0.28, v: 0.45, at: 0.12 },
  ] },
  grenade_bounce: { ...MID, vol: 0.9, ref: 8, layers: [
    { t: 'sine', f: 2200, a: 0.001, d: 0.18, v: 0.12, r: 0.15 },
    { t: 'sine', f: 3300, a: 0.001, d: 0.1, v: 0.08, r: 0.15 },
    { n: 'w', ft: 'bp', f: 1500, q: 1.2, a: 0.001, d: 0.04, v: 0.35, r: 0.2 },
    { n: 'b', ft: 'lp', f: 320, a: 0.001, d: 0.07, v: 0.45 },
  ] },

  knife_swoosh: { ...UI, vol: 0.8, layers: [
    { n: 'w', ft: 'bp', f: 700, f2: 3600, q: 0.8, a: 0.05, d: 0.16, v: 0.5 },
    { n: 'w', ft: 'hp', f: 5000, a: 0.06, d: 0.1, v: 0.12 },
    { t: 'sine', f: 4200, f2: 3000, a: 0.02, d: 0.12, v: 0.05, at: 0.05 },
  ] },
  knife_hit: { ...UI, vol: 0.9, layers: [
    { n: 'w', ft: 'bp', f: 2400, f2: 900, q: 0.9, a: 0.001, d: 0.09, v: 0.6 },
    { n: 'b', ft: 'lp', f: 300, a: 0.002, d: 0.14, v: 0.9 },
    { t: 'sine', f: 3000, f2: 2600, a: 0.001, d: 0.08, v: 0.06 },
  ] },

  debris_impact_heavy: { ...MID, ref: 9, roll: 0.9, max: 150, pri: 1, layers: [
    { t: 'sine', f: 85, f2: 32, a: 0.002, d: 0.4, v: 1.0 },
    { n: 'b', ft: 'lp', f: 260, f2: 110, a: 0.002, d: 0.35, v: 1.0 },
    { n: 'w', ft: 'bp', f: 700, f2: 300, q: 0.8, a: 0.001, d: 0.14, v: 0.55 },
    { n: 'w', ft: 'bp', f: 2200, q: 2, a: 0.001, d: 0.04, v: 0.3, at: 0.05, hi: true },
    { n: 'w', ft: 'bp', f: 1500, q: 2.5, a: 0.001, d: 0.03, v: 0.25, at: 0.16, hi: true },
  ] },
  debris_impact_light: { ...MID, ref: 5, roll: 1.1, max: 90, pri: 0, layers: [
    { t: 'tri', f: 320, f2: 170, a: 0.001, d: 0.07, v: 0.5, r: 0.25 },
    { n: 'w', ft: 'bp', f: 1300, f2: 800, q: 2.2, a: 0.001, d: 0.06, v: 0.7, r: 0.3 },
    { n: 'b', ft: 'lp', f: 300, a: 0.001, d: 0.06, v: 0.5 },
    { n: 'w', ft: 'hp', f: 3000, a: 0.001, d: 0.02, v: 0.2, at: 0.04, hi: true },
  ] },

  tire_skid: { ...NEAR, vol: 0.8, ref: 8, roll: 0.8, max: 90, pri: 0, layers: [
    { n: 'w', ft: 'bp', f: 1500, f2: 1100, q: 4, a: 0.03, d: 0.35, v: 0.5 },
    { n: 'p', ft: 'bp', f: 700, q: 1.5, a: 0.03, d: 0.3, v: 0.3 },
  ] },
  vehicle_crash: { ...MID, ref: 10, roll: 0.8, max: 160, pri: 2, layers: [
    { n: 'b', ft: 'lp', f: 320, f2: 120, a: 0.002, d: 0.3, v: 1.0 },
    { n: 'w', ft: 'bp', f: 1600, f2: 700, q: 1.2, a: 0.001, d: 0.16, v: 0.7 },
    { t: 'sine', f: 620, a: 0.001, d: 0.45, v: 0.18, r: 0.1 },
    { t: 'sine', f: 1010, a: 0.001, d: 0.3, v: 0.12, r: 0.1, hi: true },
    { n: 'w', ft: 'hp', f: 3000, a: 0.001, d: 0.05, v: 0.3, at: 0.04, hi: true },
  ] },
  tank_fire: { ...LOUD, vol: 1.6, ref: 36, roll: 0.3, max: 520, layers: [
    { n: 'w', ft: 'hp', f: 2200, a: 0.001, d: 0.07, v: 0.7, hi: true },
    { n: 'w', ft: 'bp', f: 900, f2: 240, q: 0.5, a: 0.001, d: 0.35, v: 1.0 },
    { t: 'sine', f: 70, f2: 20, a: 0.002, d: 0.9, v: 1.5 },
    { n: 'b', ft: 'lp', f: 1500, f2: 100, a: 0.003, d: 1.6, v: 1.3 },
    { n: 'b', ft: 'lp', f: 500, f2: 90, a: 0.05, d: 2.4, v: 0.45, at: 0.3, hi: true },
  ] },
  tank_mg: { ...GUN, vol: 0.85, ref: 14, roll: 0.5, max: 300, layers: [
    { n: 'w', ft: 'hp', f: 2600, a: 0.001, d: 0.04, v: 0.5, hi: true },
    { n: 'w', ft: 'bp', f: 1100, f2: 420, q: 0.6, a: 0.001, d: 0.13, v: 0.85, r: 0.1 },
    { t: 'sine', f: 140, f2: 50, a: 0.001, d: 0.12, v: 0.9 },
    { n: 'b', ft: 'lp', f: 800, f2: 180, a: 0.004, d: 0.4, v: 0.4, at: 0.03 },
  ] },
  tank_tracks: { ...MID, vol: 0.8, ref: 14, roll: 0.7, max: 160, pri: 0, layers: [
    { n: 'b', ft: 'lp', f: 260, f2: 110, a: 0.01, d: 0.2, v: 0.9 },
    { n: 'w', ft: 'bp', f: 1100, f2: 500, q: 2.5, a: 0.001, d: 0.05, v: 0.55, r: 0.2 },
    { n: 'w', ft: 'bp', f: 2300, f2: 1400, q: 3, a: 0.001, d: 0.03, v: 0.3, at: 0.06, r: 0.2, hi: true },
    { t: 'sine', f: 55, f2: 40, a: 0.01, d: 0.25, v: 0.6 },
  ] },
  vehicle_door: { ...NEAR, vol: 0.9, ref: 8, max: 60, layers: [
    { n: 'b', ft: 'lp', f: 400, a: 0.001, d: 0.1, v: 0.9 },
    { n: 'w', ft: 'bp', f: 2000, q: 3, a: 0.001, d: 0.03, v: 0.4, at: 0.01 },
    { t: 'sine', f: 900, f2: 700, a: 0.001, d: 0.06, v: 0.1, at: 0.02 },
  ] },

  gas_hiss: { ...MID, vol: 0.9, ref: 6, roll: 1.0, max: 100, pri: 1, layers: [
    { n: 'w', ft: 'hp', f: 2600, f2: 4200, a: 0.03, d: 0.62, v: 0.55 },
    { n: 'w', ft: 'bp', f: 6200, f2: 5000, q: 1.4, a: 0.02, d: 0.6, v: 0.4 },
    { n: 'b', ft: 'lp', f: 600, f2: 250, a: 0.01, d: 0.3, v: 0.5 },
  ] },

  water_burst: { ...MID, vol: 1, ref: 12, roll: 0.7, max: 220, pri: 1, layers: [
    { n: 'w', ft: 'bp', f: 900, f2: 300, q: 0.6, a: 0.01, d: 0.9, v: 0.8 },
    { n: 'b', ft: 'lp', f: 600, f2: 160, a: 0.005, d: 0.7, v: 1.0 },
    { t: 'sine', f: 120, f2: 48, a: 0.003, d: 0.35, v: 0.6 },
    { n: 'w', ft: 'hp', f: 3200, f2: 2200, a: 0.03, d: 1.0, v: 0.3, at: 0.05, hi: true },
    { n: 'w', ft: 'bp', f: 1500, f2: 600, q: 0.8, a: 0.05, d: 0.8, v: 0.4, at: 0.25 },
  ] },

  artillery_whistle: { vol: 1, ref: 30, roll: 0.3, max: 500, lp: true, pri: 2, layers: [
    { t: 'sine', f: 2700, f2: 750, a: 0.2, d: 0.95, v: 0.22 },
    { t: 'sine', f: 2760, f2: 790, a: 0.2, d: 0.95, v: 0.14 },
    { n: 'w', ft: 'bp', f: 3400, f2: 1000, q: 4, a: 0.15, d: 0.95, v: 0.3 },
  ] },
  artillery_boom: { vol: 1, ref: 60, roll: 0.22, max: 700, lp: true, pri: 1, layers: [
    { t: 'sine', f: 70, f2: 24, a: 0.01, d: 1.6, v: 1.0 },
    { n: 'b', ft: 'lp', f: 260, f2: 55, a: 0.02, d: 2.0, v: 1.0 },
    { n: 'b', ft: 'lp', f: 160, f2: 45, a: 0.3, d: 2.2, v: 0.5, at: 0.3 },
  ] },

  ...RECIPES_WORLD,   // impacts, feedback, movement, destruction (recipes-world.js)
};
RECIPES.heli_cannon = { ...RECIPES.tank_mg, vol: 1.0, ref: 18, max: 380 };   // helicopter guns share the tank MG sound (Ausbaustufe 12)
RECIPES.heli_mg = { ...RECIPES.tank_mg, vol: 0.8, ref: 14 };

// Loudness calibration (measured offline: peak after master/compressor -> target peak).
const NORM = {
  rifle: 2.1, sniper: 2.1, pistol: 1.9, whiz: 3.4, explosion: 1.7, reload: 1.7, empty: 6.5, switch: 2.7,
  grenade_throw: 1.8, grenade_bounce: 3.8, impact_dirt: 4.7, impact_wood: 2.3, impact_stone: 1.7, impact_metal: 2,
  impact_flesh: 4.8, hitmarker: 3, headshot: 2.4, kill: 1.2, hurt: 7.5, death: 2.9, footstep: 3.7, footstep_water: 3.4,
  tank_fire: 1.3, tank_mg: 2, heli_cannon: 2, heli_mg: 2, tank_tracks: 2.2, rpg: 1.8, artillery_whistle: 1.2, artillery_boom: 0.9, water_burst: 1.8, gas_hiss: 1.6, thunder: 1.0, tire_skid: 3, vehicle_crash: 3.1, vehicle_door: 3, debris_impact_heavy: 1.6, debris_impact_light: 3.5, knife_swoosh: 2.2, knife_hit: 3.0, jump: 3.4, land: 2.9, sandbag_hit: 4.2, metal_hit: 1.9, wood_break: 2.1, stone_break: 2.2, tree_fall: 1.6, debris: 2.6,
};

export function getRecipe(name) {
  const b = BUILDERS[name];
  const r = b ? b() : RECIPES[name];
  if (!r) return null;
  const k = NORM[name];
  if (k && !r._n) return { ...r, vol: (r.vol == null ? 1 : r.vol) * k, _n: 1 };
  return r;
}
