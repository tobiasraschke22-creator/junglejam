// Combat knife held in a right hand (grip axis = Y, blade points up +Y; the rig tilts it forward).
import * as THREE from 'three';
import { ModelBuilder } from './modelkit.js';
import { rightGripHand } from './hands.js';

export function buildKnifeRig(M) {
  const g = new THREE.Group();
  g.add(rightGripHand(M, 0));
  const b = new ModelBuilder();
  // blade: drop-point profile (z across, y along), spine toward the shooter, edge forward, plus fuller groove
  b.profile(M.steel, [[-0.013, 0.062], [0.012, 0.062], [0.012, 0.19], [0.0, 0.245], [-0.006, 0.236], [-0.013, 0.2]], 0.0042, 0.0012);
  // profile() extrudes across X; steel blade rotated so its flat faces sideways: ok for a first-person view
  b.rbox(M.dark, 0.0046, 0.12, 0.006, 0.001, 0, 0.14, 0.004);                       // fuller / blood groove
  b.rbox(M.dark, 0.016, 0.012, 0.042, 0.003, 0, 0.056, 0.0);                         // cross guard
  b.rbox(M.rubber, 0.026, 0.105, 0.03, 0.007, 0, -0.0, -0.002);                      // rubber handle
  for (let i = 0; i < 5; i++) b.rbox(M.dark, 0.028, 0.004, 0.032, 0.001, 0, -0.04 + i * 0.02, -0.002);   // grip rings
  b.rbox(M.dark, 0.022, 0.014, 0.032, 0.004, 0, -0.058, -0.002);                     // pommel
  b.build(g);
  return g;
}
