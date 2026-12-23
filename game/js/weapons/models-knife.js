// Combat knife held in a right hand (grip axis = Y, blade points up +Y; the rig tilts it forward).
import * as THREE from 'three';
import { GunBuilder } from './gunparts.js';
import { rightGripHand } from './hands.js';

export function buildKnifeRig(M) {
  const g = new THREE.Group(), b = new GunBuilder();
  const hand = rightGripHand(M, 0);
  hand.children[hand.userData.arm].rotation.x = 1.62;   // the rig tilts the blade forward: the forearm still comes from below
  g.add(hand);
  // clip-point blade: thick dark spine, ground bright edge (forward, -Z), fuller, saw teeth on the spine
  b.solid(M.dark, [[-0.007, 0.062], [0.013, 0.062], [0.013, 0.168], [0.009, 0.2], [-0.004, 0.232], [-0.007, 0.21]], 0.005, 0.0012);
  b.solid(M.steel, [[-0.017, 0.07], [-0.013, 0.063], [-0.004, 0.063], [-0.004, 0.232], [-0.0055, 0.25], [-0.011, 0.234], [-0.0165, 0.2]], 0.0044, 0.002, { seg: 1 });
  b.solid(M.rubber, [[0.001, 0.078], [0.0045, 0.078], [0.0045, 0.182], [0.001, 0.188]], 0.0054, 0.0004, { seg: 1 });
  for (let i = 0; i < 7; i++) b.solid(M.dark, [[0.012, 0.082 + i * 0.011], [0.0165, 0.086 + i * 0.011], [0.012, 0.091 + i * 0.011]], 0.0036, 0.0004, { seg: 1 });
  b.solid(M.dark, [[-0.028, 0.05], [0.022, 0.05], [0.026, 0.056], [0.02, 0.062], [-0.022, 0.062], [-0.031, 0.058]], 0.017, 0.003);                              // cross guard
  b.solid(M.rubber, [[-0.014, 0.052], [0.013, 0.052], [0.0125, 0.02], [0.0145, -0.01], [0.0125, -0.05], [-0.0135, -0.05], [-0.0165, -0.02], [-0.0135, 0.01], [-0.017, 0.032]], 0.025, 0.008, { seg: 3, crease: 1 });
  for (let i = 0; i < 6; i++) b.solid(M.dark, [[-0.0168, -0.036 + i * 0.014], [0.015, -0.036 + i * 0.014], [0.015, -0.0325 + i * 0.014], [-0.0168, -0.0325 + i * 0.014]], 0.0258, 0.0012, { seg: 1 });
  b.solid(M.steel, [[-0.0155, -0.049], [0.0145, -0.049], [0.0125, -0.066], [-0.0135, -0.066]], 0.024, 0.005, { seg: 2 });                                           // pommel
  b.build(g);
  return g;
}
