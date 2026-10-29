// Rocket launcher viewmodel + the rocket itself (shared mesh for projectile and loaded warhead).
import * as THREE from 'three';
import { ModelBuilder, holder } from './modelkit.js';
import { rightGripHand, leftSupportHand } from './hands.js';

/** Rocket pointing along -Z, origin at its centre, ~0.9 m long. */
export function buildRocket(M) {
  const g = new THREE.Group();
  const b = new ModelBuilder();
  b.lathe(M.olive, [[0.0, -0.46], [0.02, -0.42], [0.04, -0.34], [0.052, -0.24], [0.052, -0.12], [0.03, -0.1], [0.03, 0.3], [0.036, 0.34], [0.036, 0.4], [0.0, 0.4]], 14);
  b.lathe(M.dark, [[0.031, 0.3], [0.045, 0.31], [0.045, 0.45], [0.036, 0.46]], 14);                 // motor nozzle
  for (let i = 0; i < 4; i++) {                                                                        // fins
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    b.rbox(M.dark, 0.004, 0.07, 0.1, 0.001, Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0.38, 0, 0, a - Math.PI / 2);
  }
  b.lathe(M.brass, [[0.052, -0.2], [0.0535, -0.2], [0.0535, -0.18], [0.052, -0.18]], 14);              // band
  b.build(g);
  return g;
}

/** Shoulder launcher: tube, flared ends, sight, grips. Forward -Z, origin near the front grip. */
export function buildRpg(M) {
  const root = new THREE.Group();
  const b = new ModelBuilder();
  b.lathe(M.dark, [[0.05, -0.5], [0.056, -0.49], [0.056, 0.08], [0.052, 0.1], [0.052, 0.34], [0.062, 0.36], [0.062, 0.4], [0.056, 0.4]], 18, 0, 0.05, 0);   // tube + rear bell
  b.lathe(M.metal, [[0.058, -0.32], [0.062, -0.32], [0.062, -0.28], [0.058, -0.28]], 18, 0, 0.05, 0);
  b.lathe(M.metal, [[0.058, 0.0], [0.062, 0.0], [0.062, 0.04], [0.058, 0.04]], 18, 0, 0.05, 0);
  b.lathe(M.rubber, [[0.0575, -0.2], [0.0585, -0.2], [0.0585, 0.02], [0.0575, 0.02]], 18, 0, 0.05, 0); // heat wrap
  // sight, rails, grips
  b.rbox(M.dark, 0.02, 0.02, 0.2, 0.004, 0, 0.115, -0.06);
  b.rbox(M.metal, 0.028, 0.034, 0.05, 0.005, 0, 0.14, -0.08);
  b.rbox(M.glass, 0.02, 0.02, 0.004, 0.001, 0, 0.14, -0.106);
  b.rbox(M.dark, 0.004, 0.012, 0.016, 0.001, 0, 0.162, -0.03);
  b.profile(M.polymer, [[0.05, -0.04], [0.095, -0.04], [0.105, -0.12], [0.072, -0.124], [0.06, -0.08]], 0.034, 0.005);
  b.rbox(M.metal, 0.036, 0.04, 0.12, 0.005, 0, -0.016, 0.05);                                           // trigger housing
  b.rbox(M.dark, 0.005, 0.02, 0.01, 0.002, 0, -0.045, 0.04);
  b.cylY(M.polymer, 0.017, 0.02, 0.11, 0, -0.1, -0.26, 10);                                              // front grip
  b.rbox(M.dark, 0.04, 0.016, 0.06, 0.005, 0, -0.04, -0.26);
  b.rbox(M.rubber, 0.05, 0.012, 0.1, 0.005, 0, 0.0, 0.3);                                                // shoulder pad
  b.build(root);

  const warhead = buildRocket(M);       // loaded round sticking out of the front
  warhead.position.set(0, 0.05, -0.5 - 0.17);
  root.add(warhead);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.05, -0.85);
  root.add(muzzle);

  const handR = holder(0, -0.082, 0.078);
  handR.add(rightGripHand(M));
  handR.rotation.x = 0.4;
  handR.position.set(0, -0.062, 0.078); handR.userData.rest.set(0, -0.062, 0.078);
  root.add(handR);
  const handL = holder(0, -0.06, -0.26);
  handL.add(leftSupportHand(M, 0.03));
  handL.position.set(0, -0.045, -0.26); handL.userData.rest.set(0, -0.045, -0.26);
  root.add(handL);
  return { root, muzzle, warhead, handL, handR };
}
