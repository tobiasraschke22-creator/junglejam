// Sound recipes, part 2: impacts, feedback, movement, destruction (format: see recipes.js).
import { MID, NEAR, UI, dirtLayers } from './recipe-kit.js';

export const RECIPES_WORLD = {
  // ------------------------------------------------------------ impacts
  impact_dirt: { ...MID, vol: 0.8, ref: 5, layers: dirtLayers() },
  impact_wood: { ...MID, ref: 5, layers: [
    { n: 'w', ft: 'bp', f: 1100, f2: 700, q: 2.5, a: 0.001, d: 0.09, v: 0.85, r: 0.2 },
    { t: 'tri', f: 260, f2: 160, a: 0.001, d: 0.08, v: 0.5, r: 0.15 },
    { n: 'w', ft: 'hp', f: 3000, a: 0.001, d: 0.03, v: 0.2, hi: true },
  ] },
  impact_stone: { ...MID, ref: 5, layers: [
    { n: 'w', ft: 'hp', f: 2500, a: 0.001, d: 0.05, v: 0.6, r: 0.2 },
    { t: 'sine', f: 1400, f2: 1200, a: 0.001, d: 0.12, v: 0.14, r: 0.2 },
    { n: 'b', ft: 'lp', f: 600, a: 0.001, d: 0.08, v: 0.5 },
  ] },
  impact_metal: { ...MID, ref: 6, layers: [
    { t: 'sine', f: 1900, a: 0.001, d: 0.35, v: 0.3, r: 0.12 },
    { t: 'sine', f: 3170, a: 0.001, d: 0.25, v: 0.18, r: 0.12 },
    { t: 'sine', f: 4700, a: 0.001, d: 0.15, v: 0.1, r: 0.12, hi: true },
    { n: 'w', ft: 'hp', f: 3500, a: 0.001, d: 0.03, v: 0.4 },
  ] },
  impact_flesh: { ...MID, vol: 0.9, ref: 5, layers: [
    { n: 'b', ft: 'lp', f: 330, a: 0.002, d: 0.1, v: 1.0, r: 0.2 },
    { n: 'w', ft: 'bp', f: 900, q: 1, a: 0.001, d: 0.05, v: 0.22, hi: true },
  ] },

  // ------------------------------------------------------------ feedback (non-positional)
  hitmarker: { ...UI, vol: 0.7, layers: [
    { n: 'b', ft: 'lp', f: 420, f2: 160, a: 0.001, d: 0.08, v: 1.1 },
    { n: 'w', ft: 'bp', f: 1500, q: 1.4, a: 0.001, d: 0.028, v: 0.5 },
    { t: 'sine', f: 1900, f2: 1700, a: 0.001, d: 0.05, v: 0.3 },
  ] },
  headshot: { ...UI, vol: 0.8, layers: [
    { n: 'b', ft: 'lp', f: 380, f2: 120, a: 0.001, d: 0.12, v: 1.2 },
    { n: 'w', ft: 'bp', f: 2100, f2: 900, q: 1.2, a: 0.001, d: 0.06, v: 0.55 },
    { t: 'sine', f: 2600, f2: 2400, a: 0.001, d: 0.09, v: 0.35 },
    { t: 'sine', f: 1300, a: 0.001, d: 0.12, v: 0.3 },
    { t: 'sine', f: 3900, a: 0.001, d: 0.2, v: 0.2, at: 0.03 },
    { n: 'w', ft: 'hp', f: 4000, a: 0.001, d: 0.03, v: 0.3 },
  ] },
  kill: { ...UI, vol: 0.8, layers: [
    { t: 'sine', f: 120, f2: 42, a: 0.002, d: 0.24, v: 0.95 },
    { n: 'b', ft: 'lp', f: 500, f2: 140, a: 0.001, d: 0.12, v: 0.9 },
    { t: 'tri', f: 660, a: 0.002, d: 0.12, v: 0.35 },
    { t: 'tri', f: 990, a: 0.002, d: 0.25, v: 0.35, at: 0.09 },
    { t: 'sine', f: 1980, a: 0.002, d: 0.3, v: 0.12, at: 0.09 },
  ] },
  hurt: { ...UI, vol: 0.9, layers: [
    { t: 'saw', f: 150, f2: 100, a: 0.005, d: 0.2, v: 0.35, flt: { f: 700, q: 2.5 } },
    { n: 'b', ft: 'lp', f: 260, a: 0.002, d: 0.14, v: 0.85 },
    { n: 'w', ft: 'bp', f: 1200, q: 0.8, a: 0.001, d: 0.05, v: 0.15 },
  ] },
  death: { ...NEAR, vol: 0.9, ref: 6, roll: 1.2, max: 80, layers: [
    { t: 'saw', f: 130, f2: 55, a: 0.01, d: 0.7, v: 0.4, flt: { f: 600, q: 1.5 } },
    { n: 'b', ft: 'lp', f: 220, a: 0.002, d: 0.4, v: 0.7 },
    { n: 'b', ft: 'lp', f: 150, f2: 60, a: 0.002, d: 0.3, v: 0.6, at: 0.4 },
  ] },

  // ------------------------------------------------------------ movement
  footstep: { ...NEAR, vol: 0.9, layers: [
    { n: 'b', ft: 'lp', f: 260, f2: 140, a: 0.003, d: 0.09, v: 0.9, r: 0.25 },
    { n: 'w', ft: 'bp', f: 1800, q: 0.8, a: 0.002, d: 0.05, v: 0.12, r: 0.3, hi: true },
  ] },
  footstep_water: { ...NEAR, vol: 0.9, layers: [
    { n: 'w', ft: 'bp', f: 700, f2: 2200, q: 0.9, a: 0.01, d: 0.22, v: 0.5, r: 0.2 },
    { n: 'b', ft: 'lp', f: 400, a: 0.005, d: 0.15, v: 0.4 },
    { t: 'sine', f: 500, f2: 900, a: 0.005, d: 0.08, v: 0.08, at: 0.05, r: 0.3 },
  ] },
  jump: { ...NEAR, vol: 0.8, ref: 4, layers: [
    { n: 'w', ft: 'bp', f: 700, f2: 300, q: 0.6, a: 0.02, d: 0.15, v: 0.22 },
    { n: 'b', ft: 'lp', f: 220, a: 0.002, d: 0.06, v: 0.4 },
  ] },
  land: { ...NEAR, vol: 1, ref: 4, layers: [
    { n: 'b', ft: 'lp', f: 220, f2: 90, a: 0.002, d: 0.18, v: 1.0 },
    { n: 'w', ft: 'bp', f: 900, q: 1, a: 0.001, d: 0.06, v: 0.2 },
  ] },

  // ------------------------------------------------------------ destruction
  sandbag_hit: { ...MID, ref: 5, layers: [
    { n: 'b', ft: 'lp', f: 360, a: 0.002, d: 0.12, v: 1.0 },
    { n: 'w', ft: 'bp', f: 700, q: 1, a: 0.002, d: 0.08, v: 0.3, hi: true },
  ] },
  metal_hit: { ...MID, ref: 7, layers: [
    { t: 'sine', f: 820, a: 0.001, d: 0.5, v: 0.28, r: 0.1 },
    { t: 'sine', f: 1310, a: 0.001, d: 0.4, v: 0.22, r: 0.1 },
    { t: 'sine', f: 2170, a: 0.001, d: 0.3, v: 0.14, r: 0.1, hi: true },
    { n: 'w', ft: 'hp', f: 2800, a: 0.001, d: 0.04, v: 0.45 },
    { n: 'b', ft: 'lp', f: 400, a: 0.001, d: 0.1, v: 0.5 },
  ] },
  tree_fall: { ...MID, ref: 14, roll: 0.7, max: 220, layers: [
    { t: 'saw', f: 80, f2: 140, a: 0.2, d: 1.0, v: 0.12, flt: { f: 500, q: 6 } },
    { n: 'w', ft: 'bp', f: 900, q: 1, a: 0.3, d: 0.9, v: 0.35 },
    { n: 'w', ft: 'bp', f: 2500, f2: 1200, q: 0.7, a: 0.3, d: 1.4, v: 0.28, hi: true },
    { n: 'b', ft: 'lp', f: 170, f2: 50, a: 0.003, d: 0.8, v: 1.25, at: 1.25 },
    { n: 'w', ft: 'bp', f: 1500, q: 0.8, a: 0.002, d: 0.2, v: 0.4, at: 1.25 },
  ] },
};
