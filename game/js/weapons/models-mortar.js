// Models of the field mortar "Feldmörser" (weapon id `mortar`): first-person carry model (tube on the shoulder, base plate strapped on,
// folded bipod), the placed world model (base plate, elevating tube, bipod, sight) and the mortar shell. Forward = -Z like all weapon models.
import * as THREE from 'three';
import { GunBuilder } from './gunparts.js';
import { longHands } from './guns-main.js';

const _d = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0);

/** Thin rod from a to c (both THREE.Vector3). */
function limb(b, mat, a, c, r) {
  _d.subVectors(c, a);
  const g = new THREE.CylinderGeometry(r, r, _d.length(), 8, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_y, _d.normalize()));
  b._add(g, mat, (a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2, 0, 0, 0);
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** The barrel itself (muzzle at -Z, breech ball at +Z), shared by carry and world model. */
function tube(b, M, len) {
  b.tube(M.olive, 0.047, -len, 0.02, 0, { bore: 0.0405, ch: 0.003, seg: 26, deep: 0.12 });
  const ring = (mat, r, z, w) => b.turn(mat, [[r - 0.005, z], [r, z + 0.0015], [r, z + w - 0.0015], [r - 0.005, z + w]], 0, { seg: 26 });
  ring(M.metal, 0.054, -len - 0.002, 0.045); ring(M.dark, 0.0525, -len * 0.55 - 0.02, 0.055); ring(M.metal, 0.054, -len * 0.55, 0.014);
  for (let i = 0; i < 6; i++) ring(M.dark, 0.051, -len * 0.4 + i * 0.026, 0.012);                                  // cooling fins
  b.turn(M.dark, [[0, 0.0], [0.05, 0.0], [0.056, 0.012], [0.056, 0.04], [0.03, 0.062], [0.02, 0.07], [0, 0.07]], 0, { seg: 26 }).sphere(M.steel, 0.026, 0, 0, 0.085, 1, 1, 1, 16);   // breech cap and ball
  // sight: bracket, body, eyepiece, wheel
  b.solid(M.dark, [[-0.35, 0.0], [-0.29, 0.0], [-0.29, 0.05], [-0.35, 0.05]], 0.022, 0.003, { x: 0.056 });
  b.solid(M.dark, [[-0.345, 0.046], [-0.295, 0.046], [-0.295, 0.094], [-0.345, 0.094]], 0.028, 0.004, { x: 0.062 });
  b.tube(M.dark, 0.0095, -0.375, -0.265, 0.078, { x: 0.062, seg: 14 }).turn(M.glass, [[0, -0.3762], [0.008, -0.3762]], 0.078, { x: 0.062, seg: 14 }).cylX(M.steel, 0.011, 0.012, 0.081, 0.062, -0.32, 16);
}

/** First-person carry model: tube on the right forearm, base plate slung under it, bipod folded along the tube. */
export function buildFieldMortar(M) {
  const root = new THREE.Group(), b = new GunBuilder();
  tube(b, M, 0.72);
  b.cylY(M.metal, 0.12, 0.116, 0.012, 0, -0.07, 0.03, 26, Math.PI / 2 - 0.2, 0, 0).cylY(M.dark, 0.108, 0.108, 0.016, 0, -0.07, 0.03, 26, Math.PI / 2 - 0.2, 0, 0);   // base plate strapped on
  for (const z of [-0.2, -0.05]) b.turn(M.rubber, [[0.05, z], [0.0565, z + 0.002], [0.0565, z + 0.026], [0.05, z + 0.028]], 0, { seg: 26 });                          // straps
  for (const s of [-1, 1]) { limb(b, M.dark, V(s * 0.035, -0.05, -0.5), V(s * 0.04, -0.05, -0.2), 0.0075); limb(b, M.steel, V(s * 0.04, -0.05, -0.2), V(s * 0.042, -0.05, -0.08), 0.0055); }   // folded bipod legs
  b.build(root);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, -0.725); root.add(muzzle);
  return { root, muzzle, ...longHands(root, M, -0.3, 0.034, { y: -0.07, z: 0.01, ly: -0.065 }) };   // both hands under the tube
}

/** World model of the placed mortar. { root, tube (elevation pivot), muzzle, setAim(yaw, elevation) }; origin = ground below the breech. */
export function buildMortarWorld(M) {
  const root = new THREE.Group(), base = new THREE.Group(), pivot = new THREE.Group();
  const b = new GunBuilder();
  b.cylY(M.metal, 0.28, 0.3, 0.03, 0, 0.015, 0, 28);                                                              // round base plate
  b.cylY(M.dark, 0.31, 0.31, 0.012, 0, 0.004, 0, 24);                                                            // rim
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; b.rbox(M.dark, 0.03, 0.02, 0.2, 0.004, Math.cos(a) * 0.17, 0.038, Math.sin(a) * 0.17, 0, Math.PI / 2 - a, 0); }   // ribs
  b.cylY(M.metal, 0.07, 0.09, 0.05, 0, 0.055, 0, 14);                                                            // socket
  b.torus(M.metal, 0.04, 0.008, 0.26, 0.04, 0.0, Math.PI / 2, 0, 0);                                             // carry handle
  limb(b, M.dark, V(0.03, 0.4, -0.26), V(0.36, 0.01, -0.62), 0.012);                                             // bipod legs
  limb(b, M.dark, V(-0.03, 0.4, -0.26), V(-0.36, 0.01, -0.62), 0.012);
  b.rbox(M.metal, 0.12, 0.03, 0.035, 0.006, 0, 0.4, -0.26); limb(b, M.steel, V(0.16, 0.27, -0.4), V(-0.16, 0.27, -0.4), 0.008); b.cylX(M.dark, 0.03, 0.012, 0.09, 0.4, -0.26, 18);                                                        // yoke
  b.rbox(M.dark, 0.09, 0.012, 0.06, 0.003, 0.36, 0.006, -0.62); b.rbox(M.dark, 0.09, 0.012, 0.06, 0.003, -0.36, 0.006, -0.62);   // feet
  b.build(base);
  const t = new GunBuilder();
  tube(t, M, 1.0);
  t.build(pivot);
  pivot.position.set(0, 0.08, 0.02);
  root.add(base, pivot);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, -1.0); pivot.add(muzzle);
  return { root, tube: pivot, muzzle, setAim(yaw, elev) { root.rotation.y = yaw; pivot.rotation.x = elev; } };
}

/** Mortar shell along -Z, ~0.45 m long, origin at the centre; fins at the tail (+Z). */
export function buildShell(M) {
  const g = new THREE.Group(), b = new GunBuilder();
  b.turn(M.olive, [[0, -0.19], [0.014, -0.185], [0.03, -0.13], [0.0405, -0.06], [0.0405, 0.0], [0.032, 0.07], [0.017, 0.13], [0.013, 0.15], [0.013, 0.22], [0, 0.22]], 0, { seg: 20 });
  b.turn(M.steel, [[0, -0.228], [0.006, -0.226], [0.0125, -0.2], [0.0145, -0.184], [0, -0.184]], 0, { seg: 14 }).turn(M.brass, [[0.039, -0.045], [0.0418, -0.045], [0.0418, -0.03], [0.039, -0.03]], 0, { seg: 20 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.box(M.dark, 0.026, 0.0025, 0.06, Math.cos(a) * 0.025, Math.sin(a) * 0.025, 0.195, 0, 0, a); }
  b.build(g);
  return g;
}
