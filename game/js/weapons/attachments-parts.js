// Small first-person meshes of the attachments (built from the materials of the viewmodel, see materials.js). Local origin of the
// sight parts = top of the mount rail; barrel parts start at the muzzle and grow toward -Z; all pieces are merged per material.
import * as THREE from 'three';
import { ModelBuilder } from './modelkit.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Red-dot sight: housing with two walls, glass window and a glowing dot. h = window centre height above the rail. */
export function redDot(M, h) {
  const g = new THREE.Group(), b = new ModelBuilder();
  const yc = clamp(h, 0.026, 0.07), top = yc + 0.018;
  b.rbox(M.dark, 0.032, 0.012, 0.06, 0.003, 0, 0.006, 0);
  for (const s of [-1, 1]) b.rbox(M.dark, 0.006, top, 0.044, 0.002, s * 0.0135, top / 2, 0);
  b.rbox(M.dark, 0.034, 0.008, 0.052, 0.003, 0, top, 0);
  b.box(M.glass, 0.021, 0.03, 0.002, 0, yc, -0.022);
  b.box(M.dot, 0.0035, 0.0035, 0.002, 0, yc, -0.0205);
  return b.build(g);
}

/** Scope: tube with objective bell, ocular, two mounts and an elevation turret. h as in redDot. */
export function scopeTube(M, h) {
  const g = new THREE.Group(), b = new ModelBuilder();
  const yc = clamp(h, 0.034, 0.075);
  b.cylZ(M.dark, 0.02, 0.022, 0.2, 0, yc, 0, 14);
  b.cylZ(M.dark, 0.03, 0.02, 0.05, 0, yc, -0.115, 14);
  b.cylZ(M.glass, 0.027, 0.027, 0.004, 0, yc, -0.142, 14);
  b.cylZ(M.rubber, 0.026, 0.022, 0.03, 0, yc, 0.115, 14);
  for (const z of [-0.055, 0.055]) b.rbox(M.dark, 0.016, yc, 0.014, 0.003, 0, yc / 2, z);
  b.cylY(M.dark, 0.008, 0.008, 0.018, 0, yc + 0.026, -0.01, 8);
  return b.build(g);
}

/** Marker ring around a built-in optic (scope option on weapons that already carry one). */
export function opticRing(M, r) {
  const g = new THREE.Group(), b = new ModelBuilder();
  b.cylZ(M.brass, r + 0.004, r + 0.004, 0.014, 0, 0, 0, 16);
  b.cylZ(M.dot, r + 0.0045, r + 0.0045, 0.003, 0, 0, 0.009, 16);
  b.rbox(M.dark, 0.012, 0.012, 0.03, 0.002, 0, r + 0.01, 0);
  return b.build(g);
}

/** Suppressor, starts at the muzzle. length 0.19. */
export const SUPPRESSOR_LEN = 0.19;
export function suppressor(M) {
  const g = new THREE.Group(), b = new ModelBuilder();
  b.cylZ(M.dark, 0.0185, 0.0185, SUPPRESSOR_LEN, 0, 0, -SUPPRESSOR_LEN / 2, 14);
  b.cylZ(M.metal, 0.0195, 0.0195, 0.012, 0, 0, -SUPPRESSOR_LEN + 0.006, 14);
  for (const z of [-0.045, -0.1, -0.15]) b.cylZ(M.metal, 0.0192, 0.0192, 0.006, 0, 0, z, 14);
  return b.build(g);
}

/** Muzzle brake with ring ports. length 0.05. */
export const BRAKE_LEN = 0.05;
export function brake(M) {
  const g = new THREE.Group(), b = new ModelBuilder();
  b.cylZ(M.dark, 0.0155, 0.0155, 0.07, 0, 0, -0.015, 12);
  for (const z of [0.0, -0.022, -0.044]) b.cylZ(M.steel, 0.0185, 0.0185, 0.008, 0, 0, z, 12);
  for (const s of [-1, 1]) b.rbox(M.rubber, 0.006, 0.014, 0.014, 0.001, s * 0.0165, 0, -0.011);
  return b.build(g);
}

/** Red speed tab under a magazine (box size from the magazine's own bounds). */
export function speedTab(M, box) {
  const g = new THREE.Group(), b = new ModelBuilder();
  const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  b.rbox(M.dot, s.x * 0.8, 0.012, s.z * 0.5, 0.002, c.x, box.min.y - 0.004, c.z);
  b.rbox(M.brass, s.x * 0.5, 0.02, 0.008, 0.002, c.x, box.min.y - 0.012, c.z + s.z * 0.2);
  return b.build(g);
}

/** Ammo pouch on the side of a gun without a magazine part. fast = red-tabbed speed loader instead of spare shells. */
export function pouch(M, fast) {
  const g = new THREE.Group(), b = new ModelBuilder();
  if (fast) {
    b.rbox(M.dark, 0.014, 0.036, 0.07, 0.003, 0, 0, 0);
    b.rbox(M.dot, 0.016, 0.008, 0.03, 0.002, 0, -0.02, 0);
  } else {
    b.rbox(M.olive, 0.018, 0.044, 0.1, 0.004, 0, 0, 0);
    for (let i = 0; i < 4; i++) b.cylY(M.brass, 0.005, 0.005, 0.016, 0.0, 0.028, -0.036 + i * 0.024, 8);
  }
  return b.build(g);
}

/** Pistol grip extension (larger magazine) or red-tabbed base plate (quick magazine). */
export function gripPad(M, fast) {
  const g = new THREE.Group(), b = new ModelBuilder();
  b.rbox(M.dark, 0.036, fast ? 0.012 : 0.034, 0.058, 0.004, 0, fast ? -0.139 : -0.148, 0.085, 0.2);
  if (fast) b.rbox(M.dot, 0.02, 0.01, 0.03, 0.002, 0, -0.15, 0.088, 0.2);
  return b.build(g);
}
