// Tactical gloves + uniform sleeves. Built in "weapon space" so they follow the weapon.
import * as THREE from 'three';
import { ModelBuilder } from './modelkit.js';

/** Sleeve + glove cuff + wrist strap (+ optional watch) along +Z, wrist at the origin. */
function arm(M, watch = false, thick = 1) {
  const b = new ModelBuilder();
  const k = thick;
  b.lathe(M.cuff, [[0.028 * k, 0], [0.031 * k, 0.012], [0.034 * k, 0.05], [0.033 * k, 0.062]], 14, 0, 0, 0);
  b.lathe(M.strap, [[0.0345 * k, 0.034], [0.0345 * k, 0.05]], 14);               // velcro strap
  // uniform sleeve: slightly flared cuff, gathered folds, tapering up the arm
  b.lathe(M.sleeve, [[0.036 * k, 0.058], [0.039 * k, 0.07], [0.0375 * k, 0.095], [0.04 * k, 0.12], [0.039 * k, 0.15],
    [0.0415 * k, 0.19], [0.041 * k, 0.26], [0.044 * k, 0.4], [0.047 * k, 0.55], [0.052 * k, 0.8], [0.058 * k, 1.1]], 16);
  b.lathe(M.pad, [[0.0405 * k, 0.17], [0.0425 * k, 0.178], [0.0425 * k, 0.186], [0.0405 * k, 0.194]], 14);   // fold seam
  if (watch) {
    b.lathe(M.strap, [[0.0375 * k, 0.082], [0.0375 * k, 0.105]], 14);
    b.rbox(M.dark, 0.032, 0.008, 0.026, 0.004, 0, 0.0405 * k, 0.094);
    b.rbox(M.glass, 0.024, 0.002, 0.018, 0.001, 0, 0.0455 * k, 0.094);
  }
  return b.build();
}

/** Right hand wrapped around a pistol grip (grip axis = Y). Origin = grip centre. */
export function rightGripHand(M, lean = 0) {
  const b = new ModelBuilder();
  for(let n=0;n<4;n++)b.rbox(M.glove,.011,.014,.026,.004,.046,.026-n*.017,-.008);
  b.rbox(M.glove, 0.024, 0.08, 0.076, 0.008, 0.034, 0.0, 0.012);               // back of hand
  b.rbox(M.strap, 0.008, 0.05, 0.034, 0.003, 0.048, 0.003, 0.0);              // knuckle guard
  b.rbox(M.glove, 0.022, 0.05, 0.05, 0.008, 0.03, 0.04, 0.0, 0.2, 0, 0);       // thumb web
  for (let i = 0; i < 4; i++) {
    const y = -0.044 + i * 0.0205;
    b.rbox(M.glove, 0.034, 0.019, 0.022, 0.0075, 0.026, y, -0.026, 0, 0.5, 0);
    b.rbox(M.glove, 0.014, 0.0175, 0.032, 0.007, 0.004, y, -0.04, 0, -0.3, 0);
  }
  b.rbox(M.glove, 0.016, 0.02, 0.058, 0.007, -0.026, 0.026, -0.012, 0, 0.1, 0);
  b.rbox(M.glove, 0.014, 0.018, 0.03, 0.006, -0.026, 0.028, -0.045, 0, 0.2, 0);
  const g = b.build();
  const a = arm(M, false);
  a.position.set(0.046 + lean, -0.012, 0.08);
  a.rotation.set(0.45, 0.32, 0.0);
  g.add(a);
  return g;
}

/** Left hand cupping the handguard from underneath. Origin = centre of the hold point. */
export function leftSupportHand(M, width = 0.034) {
  const b = new ModelBuilder();
  b.rbox(M.glove, 0.07, 0.026, 0.09, 0.009, 0, -width - 0.006, 0.0);
  for (let i = 0; i < 4; i++) {
    const z = -0.034 + i * 0.0225;
    b.rbox(M.glove, 0.016, 0.052, 0.02, 0.0075, width + 0.01, -width * 0.35, z, 0, 0, -0.1);
    b.rbox(M.glove, 0.034, 0.016, 0.02, 0.007, width * 0.55, width * 0.35, z);
  }
  b.rbox(M.glove, 0.016, 0.022, 0.07, 0.007, -width - 0.01, -width * 0.2, -0.012, 0, 0.05, 0);
  const g = b.build();
  const a = arm(M, true);
  a.position.set(-0.03, -width - 0.01, 0.07);
  a.rotation.set(0.3, -0.38, 0.0);
  g.add(a);
  return g;
}

/** Left hand cupping the pistol grip from the left/front. Stays inside the grip silhouette. */
export function pistolSupportHand(M) {
  const b = new ModelBuilder();
  b.rbox(M.glove, 0.018, 0.075, 0.05, 0.007, -0.027, -0.005, 0.02);
  for (let i = 0; i < 3; i++) b.rbox(M.glove, 0.04, 0.016, 0.018, 0.006, -0.008, -0.01 - i * 0.0185, -0.022);
  b.rbox(M.glove, 0.012, 0.016, 0.05, 0.005, -0.03, 0.04, -0.01);
  const g = b.build();
  const a = arm(M, true, 0.9);
  a.position.set(-0.035, -0.04, 0.045);
  a.rotation.set(0.95, -0.5, 0);   // steeply down so it leaves the screen fast (clean ADS view)
  g.add(a);
  return g;
}
