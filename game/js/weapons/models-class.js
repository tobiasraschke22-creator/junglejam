// First-person models of the class weapons: compact SMG (medic) and carbine (engineer).
// Same conventions as models.js (forward -Z, origin near the grip); lower detail than the rifle.
import * as THREE from 'three';
import { ModelBuilder, holder } from './modelkit.js';
import { rightGripHand, leftSupportHand } from './hands.js';

export function pistolGrip(b, M) {
  b.profile(M.polymer, [[0.045, -0.016], [0.088, -0.016], [0.086, -0.05], [0.118, -0.118], [0.082, -0.124], [0.066, -0.075], [0.044, -0.04]], 0.032, 0.005);
  b.rbox(M.metal, 0.004, 0.012, 0.075, 0.0015, 0, -0.03, 0.02);            // trigger guard
  b.rbox(M.metal, 0.004, 0.032, 0.01, 0.0015, 0, -0.016, -0.02);
  b.rbox(M.dark, 0.005, 0.024, 0.008, 0.002, 0, -0.012, 0.022, 0.3, 0, 0); // trigger
}

export function hands(root, M, leftZ, leftW) {
  const handR = holder(0, -0.082, 0.078);
  handR.add(rightGripHand(M));
  handR.rotation.x = 0.38;
  root.add(handR);
  const handL = holder(0, 0.0, leftZ);
  handL.add(leftSupportHand(M, leftW));
  root.add(handL);
  return { handR, handL };
}

export function charge(root, M, z) {
  const c = holder(0, 0.07, z);
  new ModelBuilder().rbox(M.dark, 0.022, 0.014, 0.04, 0.004).build(c);
  root.add(c);
  return c;
}
