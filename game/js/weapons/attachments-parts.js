// Small first-person meshes of the attachments (built from the materials of the viewmodel, see materials.js). Local origin of the
// sight parts = top of the mount rail; barrel parts start at the muzzle and grow toward -Z; all pieces are merged per material.
import * as THREE from 'three';
import { ModelBuilder } from './modelkit.js';
import { GunBuilder } from './gunparts.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Window height above the rail that the sight really gets (the aim pose follows it, viewmodel.js). */
export const sightHeight = (kind, h) => (kind === 'scope' ? clamp(h, 0.034, 0.075) : clamp(h, 0.026, 0.07));

/** Red-dot sight: compact window sight with a glowing dot. h = window centre height above the rail. */
export function redDot(M, h) {
  return new GunBuilder().reflex(M, 0, sightHeight('reddot', h), 0, 0.92).build(new THREE.Group());
}

/** Scope: turned tube with objective bell, eyepiece, clamp rings and turrets. h as in redDot. */
export function scopeTube(M, h) {
  const b = new GunBuilder(), y = sightHeight('scope', h);
  b.turn(M.dark, [[0, -0.15], [0.0275, -0.15], [0.029, -0.146], [0.029, -0.112], [0.017, -0.082], [0.017, 0.062], [0.022, 0.082], [0.0235, 0.09], [0.0235, 0.122], [0.021, 0.126], [0, 0.126]], y, { seg: 22 });
  b.turn(M.steel, [[0, -0.1515], [0.0292, -0.1515], [0.0292, -0.147], [0, -0.147]], y, { seg: 22 }).turn(M.glass, [[0, -0.1525], [0.0255, -0.1525]], y, { seg: 22 });
  b.turn(M.glass, [[0.019, 0.1272], [0, 0.1272]], y, { seg: 22 }).turn(M.rubber, [[0, 0.094], [0.0245, 0.094], [0.0245, 0.112], [0, 0.112]], y, { seg: 12 });
  for (const z of [-0.055, 0.04]) {
    b.turn(M.metal, [[0, z - 0.009], [0.0205, z - 0.009], [0.0205, z + 0.009], [0, z + 0.009]], y, { seg: 18 });
    b.solid(M.metal, [[z - 0.013, 0], [z + 0.013, 0], [z + 0.009, y - 0.012], [z - 0.009, y - 0.012]], 0.024, 0.002);
  }
  b.rbox(M.dark, 0.035, 0.035, 0.032, 0.004, 0, y, -0.008);
  b.cylY(M.dark, 0.0108, 0.0118, 0.016, 0, y + 0.0245, -0.008, 18).cylX(M.dark, 0.0108, 0.015, 0.0245, y, -0.008, 18);
  return b.build(new THREE.Group());
}

/** Marker ring around a built-in optic (scope option on weapons that already carry one). */
export function opticRing(M, r) {
  const g = new THREE.Group(), b = new ModelBuilder();
  b.cylZ(M.brass, r + 0.004, r + 0.004, 0.014, 0, 0, 0, 16);
  b.cylZ(M.dot, r + 0.0045, r + 0.0045, 0.003, 0, 0, 0.009, 16);
  b.rbox(M.dark, 0.012, 0.012, 0.03, 0.002, 0, r + 0.01, 0);
  return b.build(g);
}

/** Suppressor, slides over the muzzle device (OVER m behind the muzzle point). */
export const SUPPRESSOR_LEN = 0.17;
const OVER = 0.055;
export function suppressor(M) {
  const b = new GunBuilder(), r = 0.0195, L = SUPPRESSOR_LEN;
  b.tube(M.dark, r, -L, OVER, 0, { bore: 0.0062, ch: 0.003, seg: 20 });
  for (const z of [OVER - 0.012, OVER - 0.02, OVER - 0.028]) b.turn(M.rubber, [[0, z - 0.0025], [r + 0.0005, z - 0.0025], [r + 0.0005, z + 0.0025], [0, z + 0.0025]], 0, { seg: 20 });
  b.turn(M.metal, [[0, -L + 0.012], [r + 0.0006, -L + 0.012], [r + 0.0006, -L + 0.02], [0, -L + 0.02]], 0, { seg: 20 });
  return b.build(new THREE.Group());
}

/** Heavy muzzle brake with side ports, slides over the muzzle device. */
export const BRAKE_LEN = 0.04;
export function brake(M) {
  const b = new GunBuilder(), r = 0.0185;
  b.tube(M.dark, r, -BRAKE_LEN, OVER, 0, { bore: 0.0068, ch: 0.004, seg: 8 });
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) b.box(M.rubber, 0.006, 0.016, 0.013, s * 0.0152, 0, -0.024 + i * 0.022, 0, s * 0.4);
  b.turn(M.steel, [[0, OVER - 0.012], [r + 0.0008, OVER - 0.012], [r + 0.0008, OVER - 0.005], [0, OVER - 0.005]], 0, { seg: 16 });
  return b.build(new THREE.Group());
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
