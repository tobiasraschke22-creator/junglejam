// First-person models: hand grenade, plus the entry point for the standard weapons (guns-main.js, guns-class.js).
import * as THREE from 'three';
import { ModelBuilder } from './modelkit.js';
export { buildRifle, buildPistol } from './guns-main.js';
export { buildSniper } from './guns-class.js';

export function buildGrenade(M) {
  const g = new THREE.Group();
  const b = new ModelBuilder();
  b.sphere(M.olive, 0.034, 0, 0, 0, 1, 1.22, 1, 16);
  for (let i = -1; i <= 1; i++) b.torus(M.dark, 0.0345, 0.0025, 0, i * 0.02, 0, Math.PI / 2, 0, 0);
  b.cylY(M.steel, 0.012, 0.014, 0.024, 0, 0.047, 0);
  b.rbox(M.steel, 0.008, 0.075, 0.014, 0.003, 0.034, 0.012, 0, 0, 0, -0.08);
  b.torus(M.steel, 0.013, 0.0022, 0.018, 0.058, 0, 0, Math.PI / 2, 0);
  b.build(g);
  return g;
}
