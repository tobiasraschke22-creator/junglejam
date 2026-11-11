// First-person models of the arsenal, part 2: long-range rifle, grenade launcher, heavy anti-tank launcher, throwing axe.
import * as THREE from 'three';
import { ModelBuilder, holder } from './modelkit.js';
import { pistolGrip, hands } from './models-class.js';
import { rightGripHand, leftSupportHand } from './hands.js';

/** "Falke" long-range rifle: bolt action, fat suppressed barrel, big scope, bipod, adjustable cheek riser. */
export function buildLtr(M) {
  const root = new THREE.Group();
  const b = new ModelBuilder();
  b.profile(M.metal, [[-0.24, 0.014], [-0.24, 0.064], [0.12, 0.068], [0.125, 0.014]], 0.044, 0.004);
  b.rbox(M.metal, 0.05, 0.04, 0.07, 0.006, 0, -0.04, -0.1);
  b.rbox(M.dark, 0.026, 0.01, 0.4, 0.003, 0, 0.07, -0.08);
  b.lathe(M.metal, [[0.0125, -0.95], [0.0125, -0.24]], 12, 0, 0.03, 0);                                           // heavy barrel
  b.lathe(M.dark, [[0.021, -0.7], [0.021, -1.0], [0.0125, -1.0]], 12, 0, 0.03, 0);                                 // suppressor
  b.cylZ(M.dark, 0.026, 0.03, 0.32, 0, 0.12, -0.06, 14);                                                          // scope tube
  b.cylZ(M.dark, 0.036, 0.028, 0.07, 0, 0.12, -0.26, 14);
  b.cylZ(M.glass, 0.032, 0.032, 0.004, 0, 0.12, -0.298, 14);
  b.rbox(M.dark, 0.014, 0.036, 0.014, 0.003, 0, 0.092, -0.14);
  b.rbox(M.dark, 0.014, 0.036, 0.014, 0.003, 0, 0.092, 0.02);
  b.cylY(M.dark, 0.004, 0.004, 0.16, 0.03, -0.05, -0.5, 6, 0.55, 0, 0.3);                                         // bipod
  b.cylY(M.dark, 0.004, 0.004, 0.16, -0.03, -0.05, -0.5, 6, 0.55, 0, -0.3);
  pistolGrip(b, M);
  b.profile(M.polymer, [[0.12, 0.05], [0.24, 0.058], [0.36, 0.05], [0.37, -0.09], [0.24, -0.06], [0.12, -0.026]], 0.04, 0.006);
  b.rbox(M.rubber, 0.044, 0.12, 0.016, 0.005, 0, -0.02, 0.38);
  b.build(root);
  const bolt = holder(0.03, 0.04, 0.03);
  new ModelBuilder().cylX(M.metal, 0.005, 0.07, 0.04, 0, 0, 8).sphere(M.dark, 0.012, 0.08, 0, 0).build(bolt);
  root.add(bolt);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.03, -1.0); root.add(muzzle);
  const h = hands(root, M, -0.34, 0.038);
  return { root, muzzle, bolt, handL: h.handL, handR: h.handR };
}

/** "Kobold": short break-action 40 mm launcher, broad barrel, ladder sight, loaded round pokes out as `warhead`. */
export function buildGlauncher(M) {
  const root = new THREE.Group();
  const b = new ModelBuilder();
  b.lathe(M.dark, [[0.032, -0.4], [0.034, -0.39], [0.034, 0.04]], 16, 0, 0.04, 0);                                // barrel
  b.rbox(M.metal, 0.07, 0.08, 0.14, 0.01, 0, 0.0, 0.04);                                                         // receiver
  b.rbox(M.dark, 0.012, 0.05, 0.012, 0.002, 0, 0.1, -0.1);                                                       // ladder sight
  b.rbox(M.dark, 0.03, 0.006, 0.05, 0.002, 0, 0.126, -0.1);
  b.rbox(M.polymer, 0.05, 0.05, 0.16, 0.012, 0, -0.01, -0.24);                                                    // forearm
  pistolGrip(b, M);
  b.profile(M.polymer, [[0.1, 0.03], [0.2, 0.034], [0.28, 0.026], [0.285, -0.07], [0.2, -0.04], [0.1, -0.02]], 0.036, 0.006);
  b.rbox(M.rubber, 0.04, 0.09, 0.014, 0.005, 0, -0.015, 0.29);
  b.build(root);
  const warhead = new THREE.Group();
  new ModelBuilder().lathe(M.olive, [[0, -0.07], [0.02, -0.04], [0.026, 0], [0.026, 0.06]], 12, 0, 0, 0).build(warhead);
  warhead.rotation.x = Math.PI / 2; warhead.position.set(0, 0.04, -0.4);
  root.add(warhead);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.04, -0.46); root.add(muzzle);
  const h = hands(root, M, -0.24, 0.032);
  return { root, muzzle, warhead, handL: h.handL, handR: h.handR };
}

/** "Brecher" heavy launcher: fat shoulder tube with a huge rear venturi, optical sight and a big loaded warhead. */
export function buildAtl(M) {
  const root = new THREE.Group();
  const b = new ModelBuilder();
  b.lathe(M.olive, [[0.07, -0.46], [0.074, -0.45], [0.074, 0.1], [0.07, 0.12], [0.07, 0.4]], 20, 0, 0.06, 0);       // tube
  b.lathe(M.dark, [[0.062, 0.38], [0.09, 0.4], [0.098, 0.56], [0.09, 0.56]], 20, 0, 0.06, 0);                      // venturi
  b.lathe(M.metal, [[0.076, -0.34], [0.08, -0.34], [0.08, -0.3], [0.076, -0.3]], 18, 0, 0.06, 0);                  // bands
  b.lathe(M.metal, [[0.076, 0.0], [0.08, 0.0], [0.08, 0.05], [0.076, 0.05]], 18, 0, 0.06, 0);
  b.cylZ(M.dark, 0.022, 0.026, 0.16, 0.0, 0.17, -0.06, 12);                                                         // optical sight
  b.cylZ(M.glass, 0.02, 0.02, 0.004, 0, 0.17, -0.142, 12);
  b.rbox(M.dark, 0.02, 0.05, 0.05, 0.004, 0, 0.12, -0.06);
  b.profile(M.polymer, [[0.06, -0.04], [0.1, -0.04], [0.112, -0.13], [0.078, -0.134], [0.064, -0.09]], 0.034, 0.005);
  b.rbox(M.metal, 0.04, 0.04, 0.14, 0.005, 0, -0.01, 0.06);
  b.cylY(M.polymer, 0.018, 0.02, 0.12, 0, -0.11, -0.28, 10);
  b.rbox(M.rubber, 0.07, 0.016, 0.12, 0.006, 0, 0.04, 0.3);                                                          // shoulder pad
  b.build(root);
  const warhead = new THREE.Group();
  new ModelBuilder().lathe(M.olive, [[0, -0.2], [0.04, -0.14], [0.07, -0.06], [0.07, 0.1]], 16).lathe(M.brass, [[0.07, -0.02], [0.073, -0.02], [0.073, 0.0]], 16).build(warhead);
  warhead.position.set(0, 0.06, -0.58);
  root.add(warhead);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.06, -0.9); root.add(muzzle);
  const handR = holder(0, -0.082, 0.078);
  handR.add(rightGripHand(M));
  handR.rotation.x = 0.4;
  handR.position.set(0, -0.062, 0.078); handR.userData.rest.set(0, -0.062, 0.078);
  root.add(handR);
  const handL = holder(0, -0.08, -0.28);
  handL.add(leftSupportHand(M, 0.03));
  handL.position.set(0, -0.06, -0.28); handL.userData.rest.set(0, -0.06, -0.28);
  root.add(handL);
  return { root, muzzle, warhead, handL, handR };
}

/** "Wurfbeil": short throwing axe held in the right hand (no support hand). */
export function buildThrown(M) {
  const root = new THREE.Group();
  const b = new ModelBuilder();
  b.cylZ(M.polymer, 0.014, 0.016, 0.28, 0, 0.02, -0.04, 8);                                                          // handle
  b.rbox(M.rubber, 0.034, 0.034, 0.05, 0.008, 0, 0.02, 0.1);                                                         // pommel wrap
  b.profile(M.metal, [[-0.2, 0.0], [-0.16, 0.07], [-0.1, 0.075], [-0.1, -0.03], [-0.17, -0.05]], 0.012, 0.002, 0, 0.02, 0);   // blade
  b.rbox(M.dark, 0.03, 0.05, 0.05, 0.006, 0, 0.04, -0.16);                                                           // head block
  b.build(root);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.04, -0.3); root.add(muzzle);
  const handR = holder(0, -0.02, 0.05);
  handR.add(rightGripHand(M));
  handR.rotation.x = 0.2;
  root.add(handR);
  return { root, muzzle, handR };
}
