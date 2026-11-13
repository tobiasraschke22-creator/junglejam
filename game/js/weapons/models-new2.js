// First-person models of the class-expansion weapons (CLAUDE.md 17, E4), part 2: revolver, dart pistol, light mortar, torch, guided launcher.
// Sidearms carry `pistolLike` (viewmodel-parts.js: hands stay out of the sight picture, no loose magazine part).
import * as THREE from 'three';
import { ModelBuilder, holder } from './modelkit.js';
import { pistolGrip, hands } from './models-class.js';
import { rightGripHand, pistolSupportHand } from './hands.js';
import { buildGlauncher } from './models-arsenal2.js';

function sidearmHands(root, M) {
  const handR = holder(0, -0.056, 0.046);
  handR.add(rightGripHand(M, -0.008));
  handR.rotation.x = 0.2;
  root.add(handR);
  const handL = holder(0, -0.056, 0.046);
  handL.add(pistolSupportHand(M));
  root.add(handL);
  return { handR, handL };
}
const GRIP = [[0.04, -0.016], [0.09, -0.02], [0.1, -0.06], [0.118, -0.12], [0.075, -0.126], [0.058, -0.07], [0.042, -0.04]];

/** "Sechser": six-shot revolver, fluted cylinder, long barrel with underlug, hammer, wooden grip. */
export function buildRevolver(M) {
  const root = new THREE.Group(), b = new ModelBuilder();
  b.profile(M.steel, [[-0.07, 0.03], [0.06, 0.036], [0.095, 0.01], [0.075, -0.03], [0.0, -0.035], [-0.07, -0.01]], 0.028, 0.004);   // frame
  b.cylZ(M.steel, 0.03, 0.03, 0.07, 0, 0.012, -0.025, 12);                                                                         // cylinder
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; b.rbox(M.dark, 0.008, 0.008, 0.05, 0.002, Math.cos(a) * 0.029, 0.012 + Math.sin(a) * 0.029, -0.025); }
  b.lathe(M.steel, [[0.0095, -0.21], [0.0095, -0.06]], 10, 0, 0.03, 0);                                                           // barrel
  b.lathe(M.dark, [[0.013, -0.19], [0.013, -0.06]], 10, 0, 0.008, 0);                                                              // underlug
  b.rbox(M.dark, 0.006, 0.014, 0.008, 0.002, 0, 0.046, -0.2);                                                                      // front sight
  b.rbox(M.dark, 0.022, 0.01, 0.016, 0.003, 0, 0.044, 0.05);                                                                       // rear sight
  b.rbox(M.dark, 0.008, 0.026, 0.012, 0.003, 0, 0.042, 0.1, 0.5);                                                                  // hammer
  b.rbox(M.metal, 0.004, 0.012, 0.07, 0.0015, 0, -0.036, 0.04);                                                                    // trigger guard
  b.profile(M.wood, GRIP, 0.03, 0.005);
  b.build(root);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.03, -0.21); root.add(muzzle);
  return { root, muzzle, pistolLike: true, ...sidearmHands(root, M) };
}

/** "Betäuber": dart pistol, fat polymer body, gas bottle under the barrel, see-through dart magazine on top. */
export function buildDartgun(M) {
  const root = new THREE.Group(), b = new ModelBuilder();
  b.profile(M.polymer, [[-0.1, 0.034], [0.07, 0.04], [0.09, 0.0], [0.07, -0.03], [0.0, -0.034], [-0.1, -0.02]], 0.04, 0.006);
  b.lathe(M.dark, [[0.016, -0.18], [0.016, -0.06]], 12, 0, 0.026, 0);                                                              // barrel
  b.lathe(M.brass, [[0.018, -0.18], [0.018, -0.172], [0.01, -0.172]], 12, 0, 0.026, 0);
  b.cylZ(M.steel, 0.017, 0.017, 0.12, 0, -0.012, -0.1, 12);                                                                         // gas bottle
  b.rbox(M.glass, 0.03, 0.026, 0.1, 0.004, 0, 0.058, -0.03);                                                                       // dart magazine
  for (let i = 0; i < 3; i++) b.cylZ(M.dot, 0.005, 0.005, 0.04, 0, 0.058, -0.06 + i * 0.03, 6);                                    // darts
  b.rbox(M.dark, 0.006, 0.016, 0.008, 0.002, 0, 0.074, -0.1);
  b.rbox(M.dark, 0.022, 0.012, 0.016, 0.003, 0, 0.078, 0.05);
  b.rbox(M.metal, 0.004, 0.012, 0.07, 0.0015, 0, -0.036, 0.04);
  b.profile(M.polymer, GRIP, 0.032, 0.005);
  b.build(root);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.026, -0.18); root.add(muzzle);
  return { root, muzzle, pistolLike: true, ...sidearmHands(root, M) };
}

/** "Mörserchen": the grenade launcher body with a muzzle collar and a folded bipod. */
export function buildMortar(M) {
  const m = buildGlauncher(M);
  const b = new ModelBuilder();
  b.lathe(M.metal, [[0.042, -0.4], [0.042, -0.33]], 16, 0, 0.04, 0);
  b.cylY(M.dark, 0.004, 0.004, 0.16, 0.03, -0.04, -0.3, 6, 0.5, 0, 0.35);
  b.cylY(M.dark, 0.004, 0.004, 0.16, -0.03, -0.04, -0.3, 6, 0.5, 0, -0.35);
  b.build(m.root);
  return m;
}

/** "Schneider": welding torch, olive gas tank, gauge, long copper nozzle with a glowing tip. */
export function buildCutter(M) {
  const root = new THREE.Group(), b = new ModelBuilder();
  b.rbox(M.dark, 0.05, 0.07, 0.24, 0.008, 0, 0.02, -0.03);
  b.cylZ(M.olive, 0.036, 0.036, 0.26, 0, -0.04, -0.06, 14);                                                                         // tank
  b.cylZ(M.dark, 0.012, 0.016, 0.03, 0, -0.04, 0.08, 10);
  b.cylX(M.brass, 0.018, 0.012, 0.03, 0.05, 0.0, 12);                                                                               // gauge
  b.lathe(M.steel, [[0.011, -0.5], [0.011, -0.18]], 10, 0, 0.03, 0);                                                               // nozzle pipe
  b.lathe(M.brass, [[0.017, -0.5], [0.006, -0.55], [0.0, -0.55]], 10, 0, 0.03, 0);
  b.sphere(M.dot, 0.008, 0, 0.03, -0.552);                                                                                         // glowing tip
  b.lathe(M.dark, [[0.02, -0.2], [0.02, -0.16]], 10, 0, 0.03, 0);
  pistolGrip(b, M);
  b.build(root);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.03, -0.55); root.add(muzzle);
  const h = hands(root, M, -0.22, 0.034);
  return { root, muzzle, handL: h.handL, handR: h.handR };
}

/** "Stinger": slim shoulder tube with a seeker head, optical sight and the loaded missile nose (`warhead`). */
export function buildStinger(M) {
  const root = new THREE.Group(), b = new ModelBuilder();
  b.lathe(M.olive, [[0.045, -0.5], [0.048, -0.49], [0.048, 0.3]], 18, 0, 0.06, 0);                                                  // tube
  b.lathe(M.dark, [[0.05, 0.3], [0.058, 0.36], [0.052, 0.37]], 18, 0, 0.06, 0);                                                     // rear nozzle
  b.lathe(M.dark, [[0.0, -0.56], [0.034, -0.53], [0.048, -0.5]], 16, 0, 0.06, 0);                                                   // seeker head
  b.sphere(M.glass, 0.016, 0, 0.06, -0.556, 1, 1, 0.5);
  b.cylZ(M.dark, 0.02, 0.024, 0.16, 0, 0.135, -0.08, 12);                                                                        // sight
  b.cylZ(M.glass, 0.018, 0.018, 0.004, 0, 0.135, -0.162, 12);
  b.rbox(M.dark, 0.03, 0.04, 0.05, 0.004, 0, 0.108, -0.08);
  b.rbox(M.metal, 0.05, 0.05, 0.1, 0.005, 0.0, 0.0, 0.06);                                                                          // grip stock
  b.rbox(M.dark, 0.04, 0.05, 0.08, 0.005, 0.045, 0.06, -0.3);                                                                       // battery / coolant unit
  b.profile(M.polymer, [[0.05, -0.02], [0.092, -0.02], [0.1, -0.1], [0.07, -0.106], [0.056, -0.07]], 0.032, 0.005);
  b.rbox(M.rubber, 0.06, 0.016, 0.12, 0.006, 0, 0.04, 0.3);
  b.build(root);
  const warhead = new THREE.Group();
  new ModelBuilder().lathe(M.olive, [[0, -0.12], [0.02, -0.08], [0.027, 0], [0.027, 0.08]], 12).lathe(M.brass, [[0.027, 0.0], [0.029, 0.0], [0.029, 0.012]], 12).build(warhead);
  warhead.position.set(0, 0.06, -0.62);
  root.add(warhead);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.06, -0.8); root.add(muzzle);
  const h = hands(root, M, -0.3, 0.03);
  for (const [hd, y] of [[h.handR, -0.056], [h.handL, -0.06]]) { hd.position.y = y; hd.userData.rest.y = y; }
  return { root, muzzle, warhead, handL: h.handL, handR: h.handR };
}
