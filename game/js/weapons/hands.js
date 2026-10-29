// Gloved hands with camo sleeves. Built in "weapon space" so they follow the weapon.
import * as THREE from 'three';
import { ModelBuilder } from './modelkit.js';

/** Right hand wrapped around a pistol grip (grip axis = Y). Origin = grip centre. */
export function rightGripHand(M, lean = 0) {
  const b = new ModelBuilder();
  // back of the hand (outer side of the grip)
  b.box(M.glove, 0.024, 0.078, 0.074, 0.034, 0.0, 0.012, 0, 0, 0);
  b.box(M.glove, 0.02, 0.05, 0.05, 0.03, 0.04, 0.0, 0.2, 0, 0);          // thumb web
  // four fingers curling round the front
  for (let i = 0; i < 4; i++) {
    const y = -0.032 + i * 0.0205 - 0.012;
    b.box(M.glove, 0.034, 0.019, 0.02, 0.026, y, -0.026, 0, 0.5, 0);
    b.box(M.glove, 0.012, 0.019, 0.034, 0.003, y, -0.04, 0, -0.3, 0);   // finger tip toward the left
  }
  // thumb on the left side
  b.box(M.glove, 0.016, 0.02, 0.058, -0.026, 0.026, -0.012, 0, 0.1, 0.0);
  b.box(M.glove, 0.014, 0.018, 0.03, -0.026, 0.028, -0.045, 0, 0.2, 0);
  // cuff + sleeve going back/down out of the screen
  const g = new THREE.Group();
  b.build(g);
  const sl = new ModelBuilder();
  sl.cylZ(M.cuff, 0.03, 0.032, 0.05, 0, 0, 0, 12);
  sl.cylZ(M.sleeve, 0.033, 0.04, 0.5, 0, 0, 0.29, 12);
  const arm = sl.build();
  arm.position.set(0.046 + lean, -0.012, 0.08);
  arm.rotation.set(0.45, 0.32, 0.0);
  g.add(arm);
  return g;
}

/** Left hand cupping the handguard from underneath. Origin = centre of the hold point. */
export function leftSupportHand(M, width = 0.034) {
  const b = new ModelBuilder();
  // palm under the handguard
  b.box(M.glove, 0.07, 0.026, 0.09, 0, -width - 0.006, 0.0);
  // fingers up the right side
  for (let i = 0; i < 4; i++) {
    const z = -0.034 + i * 0.0225;
    b.box(M.glove, 0.016, 0.052, 0.02, width + 0.01, -width * 0.35, z, 0, 0, -0.1);
    b.box(M.glove, 0.034, 0.016, 0.02, width * 0.55, width * 0.35, z, 0, 0, 0);
  }
  // thumb up the left side along the rail
  b.box(M.glove, 0.016, 0.022, 0.07, -width - 0.01, -width * 0.2, -0.012, 0, 0.05, 0);
  const g = new THREE.Group();
  b.build(g);
  const sl = new ModelBuilder();
  sl.cylZ(M.cuff, 0.03, 0.032, 0.05, 0, 0, 0, 12);
  sl.cylZ(M.sleeve, 0.033, 0.04, 0.55, 0, 0, 0.3, 12);
  const arm = sl.build();
  arm.position.set(-0.03, -width - 0.01, 0.07);
  arm.rotation.set(0.3, -0.38, 0.0);
  g.add(arm);
  return g;
}

/** Left hand cupping the pistol grip from the left/front. Origin = grip centre, stays inside the grip silhouette. */
export function pistolSupportHand(M) {
  const b = new ModelBuilder();
  b.box(M.glove, 0.018, 0.075, 0.05, -0.027, -0.005, 0.02);                  // palm on the left of the grip
  for (let i = 0; i < 3; i++) {                                               // fingers across the front
    b.box(M.glove, 0.04, 0.016, 0.018, -0.008, -0.022 - i * 0.0185 + 0.012, -0.022);
  }
  b.box(M.glove, 0.012, 0.016, 0.05, -0.03, 0.04, -0.01);                    // thumb along the frame
  const g = new THREE.Group();
  b.build(g);
  const sl = new ModelBuilder();
  sl.cylZ(M.cuff, 0.03, 0.032, 0.05, 0, 0, 0, 12);
  sl.cylZ(M.sleeve, 0.033, 0.04, 0.5, 0, 0, 0.29, 12);
  const arm = sl.build();
  arm.position.set(-0.035, -0.03, 0.045);
  arm.rotation.set(0.5, -0.5, 0);
  g.add(arm);
  return g;
}
