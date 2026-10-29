// First-person weapon models, built from primitives. Forward is -Z, origin near the grip.
// Each builder returns { root, muzzle (Object3D at the barrel tip), mag, slide, bolt, charge, handL, handR }.
import * as THREE from 'three';
import { ModelBuilder } from './modelkit.js';
import { rightGripHand, leftSupportHand } from './hands.js';

function holder(x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.userData.rest = new THREE.Vector3(x, y, z);
  return g;
}

export function buildRifle(M) {
  const root = new THREE.Group();
  const b = new ModelBuilder();
  // receivers
  b.box(M.metal, 0.046, 0.052, 0.27, 0, 0.035, -0.07);
  b.box(M.metal, 0.044, 0.05, 0.17, 0, -0.012, 0.0);
  b.box(M.metal, 0.04, 0.034, 0.06, 0, -0.045, -0.055);
  b.box(M.dark, 0.004, 0.022, 0.07, 0.0245, 0.036, -0.06);        // ejection port cover
  b.box(M.dark, 0.012, 0.016, 0.03, 0.026, 0.02, 0.02);           // forward assist
  // top rail with ribs
  b.box(M.dark, 0.026, 0.01, 0.46, 0, 0.066, -0.14);
  for (let i = 0; i < 13; i++) b.box(M.dark, 0.03, 0.006, 0.01, 0, 0.073, -0.34 + i * 0.035);
  // handguard + delta rings
  b.cylZ(M.polymer, 0.033, 0.034, 0.3, 0, 0.012, -0.37, 14);
  b.cylZ(M.dark, 0.036, 0.036, 0.016, 0, 0.012, -0.225, 14);
  b.cylZ(M.dark, 0.036, 0.036, 0.016, 0, 0.012, -0.515, 14);
  for (let i = 0; i < 5; i++) {                                    // heat-shield slots
    b.box(M.dark, 0.07, 0.01, 0.026, 0, 0.012, -0.29 - i * 0.045);
  }
  // barrel, gas block, front sight, muzzle device
  b.cylZ(M.steel, 0.0085, 0.0085, 0.32, 0, 0.012, -0.64, 10);
  b.box(M.dark, 0.026, 0.032, 0.045, 0, 0.034, -0.56);
  b.box(M.dark, 0.006, 0.045, 0.008, 0, 0.07, -0.56);
  b.box(M.dark, 0.016, 0.01, 0.01, 0, 0.049, -0.56);
  b.cylZ(M.dark, 0.0135, 0.0125, 0.07, 0, 0.012, -0.795, 12);
  for (let i = 0; i < 3; i++) b.cylZ(M.metal, 0.0145, 0.0145, 0.006, 0, 0.012, -0.78 - i * 0.017, 12);
  // grip, trigger guard, trigger
  b.box(M.polymer, 0.034, 0.1, 0.046, 0, -0.085, 0.078, 0.38, 0, 0);
  b.box(M.metal, 0.005, 0.012, 0.075, 0, -0.046, 0.02);
  b.box(M.metal, 0.005, 0.034, 0.012, 0, -0.056, 0.057);
  b.box(M.metal, 0.005, 0.024, 0.008, 0, -0.04, 0.028, 0.3, 0, 0);
  // buffer tube + stock
  b.cylZ(M.dark, 0.0145, 0.0145, 0.12, 0, 0.012, 0.15, 12);
  b.box(M.polymer, 0.04, 0.074, 0.1, 0, -0.008, 0.212);
  b.box(M.rubber, 0.043, 0.082, 0.012, 0, -0.008, 0.266);
  // vertical foregrip
  b.cylY(M.polymer, 0.0155, 0.02, 0.07, 0, -0.058, -0.33, 10);
  // reflex sight
  b.box(M.dark, 0.034, 0.012, 0.075, 0, 0.078, -0.06);
  b.box(M.dark, 0.007, 0.045, 0.024, 0.0185, 0.1, -0.062);
  b.box(M.dark, 0.007, 0.045, 0.024, -0.0185, 0.1, -0.062);
  b.box(M.dark, 0.044, 0.008, 0.07, 0, 0.126, -0.062);
  b.box(M.glass, 0.03, 0.04, 0.002, 0, 0.1, -0.088);
  b.box(M.dot, 0.0042, 0.0042, 0.002, 0, 0.1, -0.0865);
  b.build(root);

  const mag = new THREE.Group();
  const mb = new ModelBuilder();
  mb.box(M.metal, 0.031, 0.125, 0.054, 0, -0.1, -0.05, -0.1, 0, 0);
  mb.box(M.dark, 0.034, 0.012, 0.058, 0, -0.165, -0.04, -0.1, 0, 0);
  mb.box(M.brass, 0.012, 0.008, 0.03, 0, -0.045, -0.054);          // visible top round
  mb.build(mag);
  root.add(mag);

  const charge = holder(0, 0.07, 0.07);
  new ModelBuilder().box(M.dark, 0.022, 0.014, 0.04).box(M.dark, 0.034, 0.008, 0.012, 0, 0.002, 0.024).build(charge);
  root.add(charge);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.012, -0.835);
  root.add(muzzle);

  const handR = holder(0, -0.082, 0.078);
  handR.add(rightGripHand(M));
  handR.rotation.x = 0.38;
  root.add(handR);
  const handL = holder(0, -0.0, -0.33);
  handL.add(leftSupportHand(M, 0.037));
  root.add(handL);
  return { root, muzzle, mag, charge, handL, handR, magRest: new THREE.Vector3() };
}

export function buildSniper(M) {
  const root = new THREE.Group();
  const b = new ModelBuilder();
  // barrel group
  b.cylZ(M.dark, 0.0105, 0.0145, 0.66, 0, 0.022, -0.5, 14);
  b.cylZ(M.dark, 0.0175, 0.0175, 0.075, 0, 0.022, -0.86, 14);     // muzzle brake
  for (let i = 0; i < 4; i++) b.box(M.rubber, 0.04, 0.006, 0.01, 0, 0.022, -0.835 - i * 0.017);
  b.cylZ(M.steel, 0.02, 0.02, 0.22, 0, 0.025, -0.02, 16);          // receiver
  b.box(M.metal, 0.03, 0.04, 0.1, 0.005, 0.01, 0.02);
  // wooden stock: fore-end, grip, butt
  b.box(M.wood, 0.05, 0.046, 0.44, 0, -0.012, -0.28);
  b.box(M.wood, 0.046, 0.034, 0.3, 0, 0.012, -0.38);
  b.box(M.wood, 0.046, 0.075, 0.12, 0, -0.01, 0.03);
  b.box(M.wood, 0.05, 0.095, 0.1, 0, -0.07, 0.092, 0.45, 0, 0);    // pistol grip
  b.box(M.wood, 0.044, 0.1, 0.2, 0, -0.01, 0.2, 0.06, 0, 0);       // butt
  b.box(M.wood, 0.036, 0.03, 0.12, 0, 0.045, 0.19);                // cheek riser
  b.box(M.rubber, 0.048, 0.115, 0.014, 0, -0.012, 0.31, 0.06, 0, 0);
  b.box(M.dark, 0.044, 0.01, 0.1, 0, -0.04, -0.22);                // fore-end bottom plate
  b.box(M.metal, 0.005, 0.012, 0.085, 0, -0.05, 0.05);            // trigger guard
  b.box(M.metal, 0.005, 0.03, 0.012, 0, -0.066, 0.095);
  b.box(M.dark, 0.04, 0.03, 0.09, 0, -0.04, -0.02);               // magazine floor plate
  // scope
  b.cylZ(M.dark, 0.0135, 0.0135, 0.27, 0, 0.082, -0.03, 16);
  b.cylZ(M.dark, 0.027, 0.0135, 0.075, 0, 0.082, -0.2, 16);       // objective bell
  b.cylZ(M.dark, 0.0135, 0.021, 0.05, 0, 0.082, 0.14, 16);        // eyepiece
  b.cylZ(M.glass, 0.0255, 0.0255, 0.003, 0, 0.082, -0.239, 16);   // front lens
  b.cylZ(M.steel, 0.0175, 0.0175, 0.016, 0, 0.082, -0.1, 14);     // mount rings
  b.cylZ(M.steel, 0.0175, 0.0175, 0.016, 0, 0.082, 0.04, 14);
  b.box(M.steel, 0.02, 0.04, 0.03, 0, 0.052, -0.1);
  b.box(M.steel, 0.02, 0.04, 0.03, 0, 0.052, 0.04);
  b.cylY(M.dark, 0.011, 0.011, 0.028, 0, 0.113, -0.03, 12);      // turrets
  b.cylX(M.dark, 0.011, 0.028, 0.026, 0.082, -0.03, 12);
  b.build(root);

  const bolt = holder(0, 0.028, 0.045);
  const bb = new ModelBuilder();
  bb.cylZ(M.steel, 0.009, 0.009, 0.11, 0, 0, 0.03, 12);
  bb.cylX(M.steel, 0.0065, 0.06, 0.03, -0.005, 0.1, 8);
  bb.sphere(M.dark, 0.0145, 0.062, -0.005, 0.1);
  bb.build(bolt);
  root.add(bolt);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.022, -0.9);
  root.add(muzzle);

  const handR = holder(0, -0.072, 0.093);
  handR.add(rightGripHand(M));
  handR.rotation.x = 0.45;
  root.add(handR);
  const handL = holder(0, -0.0, -0.3);
  handL.add(leftSupportHand(M, 0.034));
  handL.position.y = -0.045; handL.userData.rest.y = -0.045;
  root.add(handL);
  return { root, muzzle, bolt, handL, handR };
}

export function buildPistol(M) {
  const root = new THREE.Group();
  const b = new ModelBuilder();
  // polymer frame, dust cover, trigger guard, grip
  b.box(M.polymer, 0.031, 0.024, 0.15, 0, 0.0, -0.035);
  b.box(M.polymer, 0.031, 0.02, 0.06, 0, -0.012, -0.095);
  b.box(M.polymer, 0.033, 0.095, 0.056, 0, -0.058, 0.046, 0.2, 0, 0);
  b.box(M.polymer, 0.005, 0.014, 0.07, 0.013, -0.02, -0.02);
  b.box(M.polymer, 0.005, 0.014, 0.07, -0.013, -0.02, -0.02);
  b.box(M.polymer, 0.028, 0.008, 0.012, 0, -0.03, -0.054);
  b.box(M.metal, 0.005, 0.016, 0.01, 0, -0.016, -0.005, 0.25, 0, 0);   // trigger
  b.box(M.dark, 0.034, 0.012, 0.052, 0, -0.112, 0.062, 0.2, 0, 0);     // mag base
  for (let i = 0; i < 4; i++) b.box(M.rubber, 0.035, 0.008, 0.045, 0, -0.04 - i * 0.017, 0.054 + i * 0.006, 0.2, 0, 0);
  b.build(root);

  const slide = holder(0, 0.0, 0);
  const sb = new ModelBuilder();
  sb.box(M.dark, 0.03, 0.034, 0.19, 0, 0.027, -0.045);
  sb.box(M.metal, 0.0305, 0.012, 0.19, 0, 0.012, -0.045);
  for (let i = 0; i < 5; i++) sb.box(M.metal, 0.0315, 0.03, 0.004, 0, 0.027, 0.03 - i * 0.008);   // rear serrations
  sb.box(M.dark, 0.012, 0.01, 0.014, 0, 0.049, -0.13);               // front sight
  sb.box(M.dark, 0.022, 0.008, 0.014, 0, 0.049, 0.03);               // rear sight
  sb.box(M.steel, 0.004, 0.012, 0.045, 0.0155, 0.032, -0.03);        // ejection port
  sb.cylZ(M.steel, 0.006, 0.006, 0.02, 0, 0.026, -0.148, 10);
  sb.build(slide);
  root.add(slide);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.027, -0.145);
  root.add(muzzle);

  const mag = new THREE.Group();
  new ModelBuilder().box(M.metal, 0.026, 0.1, 0.045, 0, -0.064, 0.05, 0.2, 0, 0).box(M.dark, 0.034, 0.012, 0.052, 0, -0.118, 0.063, 0.2, 0, 0).build(mag);
  // mag visible only while reloading (inside the grip otherwise): hidden by the base above
  mag.visible = false;
  root.add(mag);

  const handR = holder(0, -0.056, 0.046);
  handR.add(rightGripHand(M, -0.008));
  handR.rotation.x = 0.2;
  root.add(handR);
  const handL = holder(-0.03, -0.07, 0.045);
  const lh = leftSupportHand(M, 0.026);
  lh.rotation.set(0, 0, 1.45);
  lh.position.set(-0.005, 0.0, 0.005);
  handL.add(lh);
  root.add(handL);
  return { root, muzzle, slide, mag, handL, handR };
}

export function buildGrenade(M) {
  const g = new THREE.Group();
  const b = new ModelBuilder();
  b.sphere(M.olive, 0.034, 0, 0, 0, 1, 1.22, 1, 14);
  for (let i = -1; i <= 1; i++) b.torus(M.dark, 0.0345, 0.0025, 0, i * 0.02, 0, Math.PI / 2, 0, 0);
  b.cylY(M.steel, 0.012, 0.014, 0.024, 0, 0.047, 0);
  b.box(M.steel, 0.008, 0.075, 0.014, 0.034, 0.012, 0, 0, 0, -0.08);   // spoon
  b.torus(M.steel, 0.013, 0.0022, 0.018, 0.058, 0, 0, Math.PI / 2, 0);  // pull ring
  b.build(g);
  return g;
}
