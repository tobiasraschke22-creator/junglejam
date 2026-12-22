// First-person models of the shoulder launchers: rocket launcher, heavy anti-tank tube, guided anti-air launcher, and the rocket itself.
// The rear half of every tube is the `rear` part (hidden while aiming, see guns-kit.js).
import * as THREE from 'three';
import { GunBuilder } from './gunparts.js';
import { part, longHands } from './guns-main.js';
import { at } from './guns-kit.js';

/** Fin set around the axis at z. */
const fins = (b, mat, n, r, h, len, z, y = 0) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + Math.PI / n; b.box(mat, h, 0.0025, len, Math.cos(a) * (r + h / 2), y + Math.sin(a) * (r + h / 2), z, 0, 0, a); } };
const band = (b, mat, r, z, w, y, seg = 24) => b.turn(mat, [[r - 0.004, z], [r, z + 0.0015], [r, z + w - 0.0015], [r - 0.004, z + w]], y, { seg });

/** Rocket along -Z, origin at its centre, about 0.9 m long (projectile and loaded round). */
export function buildRocket(M) {
  const b = new GunBuilder();
  b.turn(M.olive, [[0, -0.46], [0.006, -0.458], [0.009, -0.43], [0.026, -0.36], [0.046, -0.27], [0.052, -0.235], [0.052, -0.15], [0.046, -0.125], [0.024, -0.075], [0.02, -0.06], [0.02, 0.3], [0, 0.3]], 0, { seg: 20 });
  b.turn(M.steel, [[0, -0.468], [0.0065, -0.466], [0.0095, -0.428], [0, -0.428]], 0, { seg: 14 });
  band(b, M.brass, 0.0532, -0.226, 0.01, 0, 20); band(b, M.dark, 0.0532, -0.17, 0.014, 0, 20); band(b, M.steel, 0.0225, 0.0, 0.012, 0, 16);
  b.turn(M.dark, [[0, 0.29], [0.022, 0.29], [0.03, 0.31], [0.033, 0.4], [0.026, 0.42], [0.016, 0.4], [0, 0.39]], 0, { seg: 16 });
  fins(b, M.dark, 4, 0.02, 0.05, 0.1, 0.33);
  return b.build(new THREE.Group());
}

/** Grip block under a tube whose underside is at y0: housing, trigger, grip, padded fore grip. */
function handles(b, M, y0, fore) {
  b.solid(M.dark, [[-0.03, y0 + 0.012], [0.1, y0 + 0.012], [0.1, -0.012], [0.09, -0.018], [-0.02, -0.018], [-0.03, -0.01]], 0.036, 0.005);
  b.trigger(M, 0.018, -0.016); b.grip(M, M.polymer, -0.014); b.pins(M, 0.0182, [[0.082, -0.004], [-0.014, -0.004]]);
  b.solid(M.polymer, [[fore - 0.075, y0 + 0.01], [fore + 0.075, y0 + 0.01], [fore + 0.07, y0 - 0.03], [fore + 0.055, y0 - 0.04], [fore - 0.055, y0 - 0.04], [fore - 0.07, y0 - 0.03]], 0.052, 0.011, { seg: 3, crease: 1 });
  for (let i = 0; i < 6; i++) b.box(M.rubber, 0.0526, 0.02, 0.005, 0, y0 - 0.016, fore - 0.045 + i * 0.018);
}

/** Rocket launcher: steel tube with wooden heat guard, flared rear, sight bracket. */
export function buildRpg(M) {
  const root = new THREE.Group(), b = new GunBuilder(), y = 0.05;
  b.tube(M.dark, 0.047, -0.5, 0.105, y, { bore: 0.041, ch: 0.003, seg: 26, deep: 0.08 });
  band(b, M.metal, 0.053, -0.502, 0.03, y); band(b, M.metal, 0.052, -0.33, 0.022, y); band(b, M.metal, 0.052, 0.07, 0.03, y);
  b.turn(M.wood, [[0.046, -0.2], [0.054, -0.19], [0.0565, -0.17], [0.0565, 0.03], [0.054, 0.045], [0.046, 0.055]], y, { seg: 26 });
  for (const z of [-0.15, 0.015]) band(b, M.dark, 0.0578, z, 0.01, y);
  handles(b, M, 0.004, -0.27);
  b.solid(M.dark, [[-0.12, 0.09], [-0.02, 0.09], [-0.026, 0.106], [-0.112, 0.106]], 0.032, 0.003);
  b.torus(M.steel, 0.009, 0.0018, -0.054, 0.05, -0.32, 0, Math.PI / 2, 0);
  b.build(root);
  const rear = part(root, (r) => {
    r.turn(M.dark, [[0, 0.1], [0.047, 0.1], [0.047, 0.29], [0.05, 0.31], [0.066, 0.41], [0.068, 0.415], [0.062, 0.415], [0.044, 0.31], [0.04, 0.24], [0, 0.24]], y, { seg: 26 });
    band(r, M.metal, 0.052, 0.27, 0.02, y);
    r.solid(M.rubber, [[0.13, 0.012], [0.24, 0.012], [0.236, -0.006], [0.134, -0.006]], 0.056, 0.007, { seg: 3, crease: 1 });
  });
  const optic = part(root, (o) => o.reflex(M, -0.07, 0.142, 0.104, 1.05));
  const warhead = buildRocket(M); warhead.position.set(0, y, -0.67); root.add(warhead);
  return { root, rear, optic, warhead, muzzle: at(root, 0, y, -0.85), ...longHands(root, M, -0.27, 0.028, { y: -0.068, ly: -0.026 }) };
}

/** "Brecher": wide olive tube with ribbed sleeve, big rear venturi and heavy warhead. */
export function buildAtl(M) {
  const root = new THREE.Group(), b = new GunBuilder(), y = 0.06;
  b.tube(M.olive, 0.066, -0.47, 0.105, y, { bore: 0.06, ch: 0.004, seg: 30, deep: 0.08 });
  band(b, M.rubber, 0.073, -0.474, 0.034, y, 30); band(b, M.dark, 0.071, -0.35, 0.026, y, 30); band(b, M.dark, 0.071, 0.06, 0.03, y, 30);
  for (let i = 0; i < 9; i++) band(b, M.olive, 0.0695, -0.16 + i * 0.021, 0.013, y, 30);
  handles(b, M, -0.004, -0.27);
  b.solid(M.dark, [[-0.11, 0.12], [-0.01, 0.12], [-0.016, 0.134], [-0.102, 0.134]], 0.034, 0.003);
  for (const s of [-1, 1]) b.box(M.brass, 0.0012, 0.008, 0.05, s * 0.0665, y, -0.27);
  b.solid(M.dark, [[-0.42, 0.02], [-0.37, 0.02], [-0.37, 0.09], [-0.42, 0.09]], 0.012, 0.002, { x: -0.071 });
  b.build(root);
  const rear = part(root, (r) => {
    r.turn(M.olive, [[0, 0.1], [0.066, 0.1], [0.066, 0.34], [0, 0.34]], y, { seg: 30 });
    r.turn(M.dark, [[0, 0.33], [0.062, 0.33], [0.07, 0.35], [0.094, 0.52], [0.097, 0.53], [0.09, 0.53], [0.062, 0.37], [0.05, 0.34], [0, 0.34]], y, { seg: 30 });
    band(r, M.metal, 0.071, 0.2, 0.025, y, 30); band(r, M.metal, 0.071, 0.315, 0.02, y, 30);
    r.solid(M.rubber, [[0.13, 0.002], [0.25, 0.002], [0.245, -0.018], [0.135, -0.018]], 0.07, 0.008, { seg: 3, crease: 1 });
  });
  const optic = part(root, (o) => o.reflex(M, -0.06, 0.172, 0.132, 1.1));
  const warhead = part(root, (w) => {
    w.turn(M.olive, [[0, -0.2], [0.012, -0.196], [0.03, -0.15], [0.056, -0.06], [0.0595, -0.03], [0.0595, 0.12], [0, 0.12]], 0, { seg: 26 }).turn(M.steel, [[0, -0.236], [0.008, -0.232], [0.013, -0.19], [0, -0.19]], 0, { seg: 14 });
    band(w, M.brass, 0.0608, -0.02, 0.012, 0, 26);
  });
  warhead.position.set(0, y, -0.52);
  return { root, rear, optic, warhead, muzzle: at(root, 0, y, -0.9), ...longHands(root, M, -0.27, 0.028, { y: -0.068, ly: -0.034 }) };
}

/** "Stinger": slim guided launcher with battery unit, folding antenna frame and glass seeker nose. */
export function buildStinger(M) {
  const root = new THREE.Group(), b = new GunBuilder(), y = 0.06;
  b.tube(M.olive, 0.041, -0.52, 0.105, y, { bore: 0.0355, ch: 0.003, seg: 24, deep: 0.05 });
  band(b, M.dark, 0.0475, -0.524, 0.036, y); band(b, M.dark, 0.0455, -0.2, 0.02, y); band(b, M.dark, 0.0455, 0.07, 0.03, y);
  b.solid(M.dark, [[-0.12, 0.028], [0.1, 0.028], [0.1, 0.008], [-0.1, 0.004]], 0.05, 0.006); handles(b, M, 0.014, -0.27);
  b.tube(M.dark, 0.017, -0.19, -0.13, 0.0, { seg: 18 }); band(b, M.brass, 0.0178, -0.18, 0.008, 0.0, 18);                                      // coolant battery
  b.solid(M.dark, [[-0.4, 0.05], [-0.26, 0.05], [-0.264, 0.09], [-0.396, 0.09]], 0.022, 0.004, { x: 0.05 });
  for (let i = 0; i < 5; i++) b.box(M.rubber, 0.001, 0.026, 0.008, 0.0615, 0.07, -0.38 + i * 0.024);
  b.bar(M.dark, [[-0.045, 0.1], [0.045, 0.1], [0.045, 0.15], [-0.045, 0.15]], -0.43, -0.426, 0.0008, { x: 0.075, y: -0.02, holes: [[[-0.04, 0.105], [-0.04, 0.145], [0.04, 0.145], [0.04, 0.105]]] });   // antenna frame
  for (let i = 0; i < 6; i++) b.box(M.steel, 0.0015, 0.044, 0.0015, 0.043 + i * 0.013, 0.105, -0.428);
  b.solid(M.dark, [[-0.12, 0.094], [-0.02, 0.094], [-0.026, 0.108], [-0.112, 0.108]], 0.03, 0.003);
  b.build(root);
  const rear = part(root, (r) => {
    r.turn(M.olive, [[0, 0.1], [0.041, 0.1], [0.041, 0.32], [0, 0.32]], y, { seg: 24 }).turn(M.dark, [[0, 0.3], [0.046, 0.3], [0.05, 0.36], [0.044, 0.365], [0.034, 0.34], [0, 0.33]], y, { seg: 24 });
    band(r, M.dark, 0.0455, 0.2, 0.02, y); r.solid(M.rubber, [[0.13, 0.022], [0.24, 0.022], [0.236, 0.002], [0.134, 0.002]], 0.056, 0.007, { seg: 3, crease: 1 });
  });
  const optic = part(root, (o) => o.reflex(M, -0.07, 0.14, 0.106));
  const warhead = part(root, (w) => { w.turn(M.steel, [[0, -0.085], [0.014, -0.08], [0.026, -0.05], [0.034, 0], [0.034, 0.1], [0, 0.1]], 0, { seg: 22 }).sphere(M.glass, 0.0155, 0, 0, -0.076, 1, 1, 0.9); band(w, M.brass, 0.0352, 0.0, 0.01, 0, 22); });
  warhead.position.set(0, y, -0.54);
  return { root, rear, optic, warhead, muzzle: at(root, 0, y, -0.8), ...longHands(root, M, -0.27, 0.028, { y: -0.068, ly: -0.016 }) };
}
