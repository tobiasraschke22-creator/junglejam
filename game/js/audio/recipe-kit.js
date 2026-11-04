// Shared parts of the sound recipes: distance presets (vol, ref, roll, max, lp, pri), random helper, dirt layers.
export const rnd = (a, b) => a + Math.random() * (b - a);

export const GUN = { vol: 1, ref: 14, roll: 0.5, max: 300, lp: true, pri: 2 };
export const LOUD = { vol: 1, ref: 30, roll: 0.35, max: 450, lp: true, pri: 3 };
export const MID = { vol: 1, ref: 6, roll: 1.0, max: 130, lp: true, pri: 1 };
export const NEAR = { vol: 1, ref: 2.5, roll: 1.8, max: 45, lp: true, pri: 0 };
export const UI = { vol: 1, ref: 1, roll: 0, max: 1e9, lp: false, pri: 3 };

export const dirtLayers = () => [
  { n: 'b', ft: 'lp', f: 520, a: 0.002, d: 0.12, v: 0.9, r: 0.2 },
  { n: 'w', ft: 'bp', f: 1500, q: 1, d: 0.05, v: 0.16, r: 0.3, hi: true },
];
