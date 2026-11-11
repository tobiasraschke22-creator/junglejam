// First-person models of the arsenal (Ausbaustufe 12 E4), part 1: light machine gun, shotgun, marksman rifle, PDW.
// Same conventions as models-class.js (forward -Z, origin near the grip). Own shapes, low detail.
import * as THREE from 'three';
import { ModelBuilder } from './modelkit.js';
import { pistolGrip, hands, charge } from './models-class.js';

function magGroup(root, M, pts, w, mat, base, capZ) {
  const mag = new THREE.Group();
  const mb = new ModelBuilder();
  mb.profile(M.metal, pts, w, 0.003);
  mb.rbox(M.dark, w + 0.004, 0.012, 0.05, 0.004, 0, base, capZ);
  mb.build(mag);
  root.add(mag);
  return mag;
}

function finish(root, M, muzzleZ, muzzleY, leftZ, leftW, chargeZ, mag) {
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, muzzleY, muzzleZ);
  root.add(muzzle);
  const c = chargeZ == null ? null : charge(root, M, chargeZ);
  const h = hands(root, M, leftZ, leftW);
  return { root, muzzle, mag, charge: c, handL: h.handL, handR: h.handR };
}

/** "Hammerfeuer" LMG: long shrouded barrel, bipod, top cover and a round ammo drum under the receiver. */
export function buildLmg(M) {
  const root = new THREE.Group();
  const b = new ModelBuilder();
  b.profile(M.metal, [[-0.2, -0.02], [-0.2, 0.07], [0.12, 0.074], [0.14, 0.05], [0.14, -0.02]], 0.05, 0.005);   // receiver
  b.rbox(M.dark, 0.05, 0.02, 0.2, 0.004, 0, 0.082, -0.04);                                                     // feed cover
  b.rbox(M.dark, 0.028, 0.01, 0.46, 0.003, 0, 0.098, -0.2);                                                     // carry rail
  b.lathe(M.polymer, [[0.034, -0.52], [0.036, -0.512], [0.036, -0.2], [0.034, -0.2]], 12, 0, 0.026, 0);          // shroud
  for (let i = 0; i < 5; i++) b.rbox(M.dark, 0.078, 0.008, 0.02, 0.002, 0, 0.026, -0.26 - i * 0.045);
  b.lathe(M.metal, [[0.0115, -0.74], [0.0115, -0.52]], 10, 0, 0.026, 0);                                         // barrel
  b.lathe(M.dark, [[0.0145, -0.7], [0.0145, -0.78], [0.011, -0.78]], 10, 0, 0.026, 0);                           // flash hider
  b.rbox(M.dark, 0.008, 0.04, 0.008, 0.002, 0, 0.1, -0.52);                                                      // front sight
  b.cylY(M.dark, 0.004, 0.004, 0.14, 0.03, -0.04, -0.55, 6, 0.5, 0, 0.35);                                       // bipod legs (folded)
  b.cylY(M.dark, 0.004, 0.004, 0.14, -0.03, -0.04, -0.55, 6, 0.5, 0, -0.35);
  pistolGrip(b, M);
  b.profile(M.polymer, [[0.14, 0.05], [0.28, 0.054], [0.36, 0.04], [0.364, -0.08], [0.26, -0.05], [0.14, -0.026]], 0.04, 0.006);
  b.rbox(M.rubber, 0.046, 0.12, 0.014, 0.005, 0, -0.016, 0.37);
  b.build(root);
  const mag = magGroup(root, M, [[-0.1, -0.02], [-0.04, -0.02], [-0.03, -0.12], [-0.11, -0.14]], 0.06, M.metal, -0.145, -0.07);
  const drum = new ModelBuilder().cylX(M.metal, 0.06, 0.07, 0, -0.1, -0.07, 14).build(); mag.add(drum);
  return finish(root, M, -0.78, 0.026, -0.3, 0.036, 0.04, mag);
}

/** "Streuer" shotgun: smooth barrel over a tube magazine with a sliding pump forearm and bead sight. */
export function buildShotgun(M) {
  const root = new THREE.Group();
  const b = new ModelBuilder();
  b.profile(M.metal, [[-0.12, 0.0], [-0.12, 0.058], [0.12, 0.06], [0.14, 0.04], [0.14, 0.0]], 0.04, 0.004);
  b.rbox(M.dark, 0.005, 0.02, 0.08, 0.002, 0.021, 0.034, -0.03);                                               // loading gate
  b.lathe(M.metal, [[0.0125, -0.7], [0.0125, -0.12]], 12, 0, 0.044, 0);                                         // barrel
  b.lathe(M.dark, [[0.011, -0.5], [0.011, -0.12]], 12, 0, 0.014, 0);                                            // tube magazine
  b.lathe(M.dark, [[0.015, -0.7], [0.012, -0.71]], 12, 0, 0.044, 0);
  b.sphere(M.brass, 0.005, 0, 0.062, -0.7);                                                                     // bead sight
  b.rbox(M.polymer, 0.05, 0.05, 0.2, 0.012, 0, 0.012, -0.34);                                                   // pump forearm
  for (let i = 0; i < 5; i++) b.rbox(M.dark, 0.054, 0.006, 0.01, 0.002, 0, 0.0, -0.26 - i * 0.03);
  pistolGrip(b, M);
  b.profile(M.polymer, [[0.14, 0.05], [0.26, 0.052], [0.34, 0.036], [0.345, -0.09], [0.24, -0.04], [0.14, -0.02]], 0.036, 0.006);
  b.rbox(M.rubber, 0.04, 0.12, 0.014, 0.005, 0, -0.025, 0.35);
  b.build(root);
  return finish(root, M, -0.71, 0.044, -0.34, 0.034, null, null);
}

/** "Adler" marksman rifle: long slim rifle, fixed 4x scope on a rail, 10-round mag, wooden-tone stock. */
export function buildDmr(M) {
  const root = new THREE.Group();
  const b = new ModelBuilder();
  b.profile(M.metal, [[-0.2, 0.014], [-0.2, 0.062], [0.1, 0.066], [0.105, 0.014]], 0.042, 0.004);
  b.rbox(M.metal, 0.05, 0.036, 0.055, 0.006, 0, -0.038, -0.1);
  b.rbox(M.dark, 0.026, 0.01, 0.3, 0.003, 0, 0.068, -0.05);                                                      // rail
  b.lathe(M.polymer, [[0.03, -0.46], [0.034, -0.452], [0.034, -0.2]], 12, 0, 0.012, 0);                          // handguard
  b.lathe(M.metal, [[0.0095, -0.78], [0.0095, -0.46]], 10, 0, 0.012, 0);                                         // long barrel
  b.lathe(M.dark, [[0.013, -0.74], [0.013, -0.8], [0.0095, -0.8]], 10, 0, 0.012, 0);                             // brake
  b.cylZ(M.dark, 0.022, 0.026, 0.2, 0, 0.115, -0.04, 12);                                                         // scope tube
  b.cylZ(M.glass, 0.02, 0.02, 0.004, 0, 0.115, -0.142, 12);                                                       // front lens
  b.cylZ(M.dark, 0.03, 0.022, 0.05, 0, 0.115, -0.16, 12);
  b.rbox(M.dark, 0.012, 0.03, 0.012, 0.003, 0, 0.088, -0.1);                                                      // scope mounts
  b.rbox(M.dark, 0.012, 0.03, 0.012, 0.003, 0, 0.088, 0.03);
  pistolGrip(b, M);
  b.profile(M.polymer, [[0.1, 0.05], [0.22, 0.054], [0.32, 0.044], [0.325, -0.08], [0.22, -0.05], [0.1, -0.026]], 0.036, 0.006);
  b.rbox(M.rubber, 0.04, 0.11, 0.014, 0.005, 0, -0.012, 0.33);
  b.build(root);
  const mag = magGroup(root, M, [[-0.078, -0.03], [-0.03, -0.03], [-0.024, -0.1], [-0.066, -0.1]], 0.028, M.metal, -0.106, -0.05);
  return finish(root, M, -0.8, 0.012, -0.3, 0.036, 0.06, mag);
}

/** "Wespe" PDW: very short bullpup-style body, stubby forward grip, long curved mag, no stock. */
export function buildPdw(M) {
  const root = new THREE.Group();
  const b = new ModelBuilder();
  b.profile(M.polymer, [[-0.3, 0.0], [-0.3, 0.07], [0.16, 0.08], [0.2, 0.04], [0.2, -0.03], [0.0, -0.03]], 0.052, 0.012);
  b.rbox(M.dark, 0.056, 0.014, 0.14, 0.004, 0, 0.084, -0.1);                                                      // top sight rail
  b.rbox(M.dark, 0.006, 0.02, 0.01, 0.002, 0, 0.1, -0.26);                                                        // front post
  b.rbox(M.dark, 0.03, 0.02, 0.03, 0.004, 0, 0.1, -0.04);
  b.lathe(M.dark, [[0.011, -0.42], [0.011, -0.3]], 10, 0, 0.034, 0);                                              // short barrel
  b.cylY(M.polymer, 0.016, 0.018, 0.08, 0, -0.06, -0.2, 8);                                                       // foregrip
  b.rbox(M.rubber, 0.056, 0.07, 0.014, 0.005, 0, 0.0, 0.2);                                                       // butt pad
  pistolGrip(b, M);
  b.build(root);
  const mag = magGroup(root, M, [[-0.09, -0.02], [-0.03, -0.02], [-0.02, -0.15], [-0.07, -0.16]], 0.03, M.metal, -0.16, -0.05);
  return finish(root, M, -0.42, 0.034, -0.2, 0.034, null, mag);
}
