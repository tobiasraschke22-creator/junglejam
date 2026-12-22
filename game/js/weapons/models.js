// First-person models: hand grenade, plus the entry point for the standard weapons (guns-main.js, guns-class.js).
import * as THREE from 'three';
import { GunBuilder } from './gunparts.js';
export { buildRifle, buildPistol } from './guns-main.js';
export { buildSniper } from './guns-class.js';

/** Ribbed fragmentation grenade with fuze, safety lever and pull ring. */
export function buildGrenade(M) {
  const g = new THREE.Group(), b = new GunBuilder(), R = 0.034, H = 0.041;
  // turned about Z, then stood upright (axis = Y)
  const up = new THREE.Matrix4().makeRotationX(Math.PI / 2), pts = [];
  for (let i = 0; i <= 18; i++) { const a = (i / 18) * Math.PI, groove = i % 3 === 0 ? 0.94 : 1; pts.push([Math.sin(a) * R * groove, -Math.cos(a) * H]); }
  pts[0][0] = pts[18][0] = 0;
  const e = new GunBuilder();
  e.turn(M.olive, pts, 0, { seg: 24 }).turn(M.brass, [[R * 0.9, -0.0195], [R * 0.93, -0.0195], [R * 0.93, -0.015], [R * 0.9, -0.015]], 0, { seg: 24 });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; e.box(M.dark, 0.0016, 0.0022, 0.05, Math.cos(a) * R * 0.955, Math.sin(a) * R * 0.955, 0, 0, 0, a); }
  e.turn(M.metal, [[0, -0.062], [0.0085, -0.062], [0.0105, -0.058], [0.0105, -0.046], [0.0135, -0.045], [0.0135, -0.037], [0, -0.037]], 0, { seg: 16 });
  for (const list of e.by.values()) for (const geo of list) geo.applyMatrix4(up);
  for (const [mat, list] of e.by) b.by.set(mat, list);
  b.solid(M.steel, [[-0.0065, 0.066], [0.0065, 0.066], [0.0065, 0.0595], [-0.0065, 0.0595]], 0.03, 0.0012, { x: 0.012, seg: 1 });
  b.rbox(M.steel, 0.0028, 0.074, 0.013, 0.001, 0.0335, 0.026, 0, 0, 0, 0.2);
  b.cylX(M.steel, 0.0016, 0.03, -0.006, 0.054, 0, 8).torus(M.steel, 0.0125, 0.0014, -0.022, 0.044, 0, 0, Math.PI / 2, 0.2);
  b.build(g);
  return g;
}
