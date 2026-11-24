// Models of the field mortar "Feldmörser" (weapon id `mortar`): first-person carry model (tube on the shoulder, base plate strapped on,
// folded bipod), the placed world model (base plate, elevating tube, bipod, sight) and the mortar shell. Forward = -Z like all weapon models.
import * as THREE from 'three';
import { ModelBuilder } from './modelkit.js';
import { hands } from './models-class.js';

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
  b.lathe(M.dark, [[0.044, -len], [0.05, -len + 0.02], [0.05, 0.0], [0.06, 0.05], [0.0, 0.06]], 18, 0, 0, 0);   // tube + breech cap
  b.lathe(M.metal, [[0.056, -len], [0.056, -len + 0.07], [0.05, -len + 0.07], [0.05, -len + 0.01]], 18, 0, 0, 0);   // muzzle collar
  b.lathe(M.metal, [[0.052, -len * 0.55], [0.056, -len * 0.55], [0.056, -len * 0.55 + 0.05], [0.052, -len * 0.55 + 0.05]], 18, 0, 0, 0);   // clamp ring
  b.sphere(M.metal, 0.05, 0, 0, 0.065, 1, 1, 1, 14);                                                            // breech ball
  b.rbox(M.dark, 0.03, 0.04, 0.12, 0.006, 0.062, 0.04, -0.3);                                                    // sight bracket
}

/** First-person carry model: tube on the right forearm, base plate slung under it, bipod folded along the tube. */
export function buildFieldMortar(M) {
  const root = new THREE.Group(), b = new ModelBuilder();
  tube(b, M, 0.72);
  b.cylY(M.metal, 0.12, 0.12, 0.018, 0, -0.07, 0.03, 16, Math.PI / 2 - 0.2, 0, 0);                               // base plate strapped on
  b.rbox(M.rubber, 0.05, 0.016, 0.2, 0.005, 0, -0.058, -0.12);                                                    // strap
  limb(b, M.dark, V(0.035, -0.04, -0.46), V(0.04, -0.04, -0.12), 0.007);                                         // folded bipod legs
  limb(b, M.dark, V(-0.035, -0.04, -0.46), V(-0.04, -0.04, -0.12), 0.007);
  b.rbox(M.glass, 0.016, 0.016, 0.004, 0.001, 0.062, 0.074, -0.36);                                              // sight lens
  b.build(root);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, -0.72); root.add(muzzle);
  const h = hands(root, M, -0.3, 0.034);
  for (const [hd, y, z] of [[h.handR, -0.07, 0.01], [h.handL, -0.065, -0.3]]) { hd.position.set(0, y, z); hd.userData.rest.set(0, y, z); }   // both hands under the tube
  return { root, muzzle, handL: h.handL, handR: h.handR };
}

/** World model of the placed mortar. { root, tube (elevation pivot), muzzle, setAim(yaw, elevation) }; origin = ground below the breech. */
export function buildMortarWorld(M) {
  const root = new THREE.Group(), base = new THREE.Group(), pivot = new THREE.Group();
  const b = new ModelBuilder();
  b.cylY(M.metal, 0.3, 0.3, 0.03, 0, 0.015, 0, 24);                                                              // round base plate
  b.cylY(M.dark, 0.31, 0.31, 0.012, 0, 0.004, 0, 24);                                                            // rim
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; b.rbox(M.dark, 0.03, 0.02, 0.2, 0.004, Math.cos(a) * 0.17, 0.038, Math.sin(a) * 0.17, 0, Math.PI / 2 - a, 0); }   // ribs
  b.cylY(M.metal, 0.07, 0.09, 0.05, 0, 0.055, 0, 14);                                                            // socket
  b.torus(M.metal, 0.04, 0.008, 0.26, 0.04, 0.0, Math.PI / 2, 0, 0);                                             // carry handle
  limb(b, M.dark, V(0.03, 0.4, -0.26), V(0.36, 0.01, -0.62), 0.012);                                             // bipod legs
  limb(b, M.dark, V(-0.03, 0.4, -0.26), V(-0.36, 0.01, -0.62), 0.012);
  b.rbox(M.metal, 0.1, 0.02, 0.03, 0.004, 0, 0.4, -0.26);                                                        // yoke
  b.rbox(M.dark, 0.09, 0.012, 0.06, 0.003, 0.36, 0.006, -0.62); b.rbox(M.dark, 0.09, 0.012, 0.06, 0.003, -0.36, 0.006, -0.62);   // feet
  b.build(base);
  const t = new ModelBuilder();
  tube(t, M, 1.0);
  t.build(pivot);
  pivot.position.set(0, 0.08, 0.02);
  root.add(base, pivot);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, -1.0); pivot.add(muzzle);
  return { root, tube: pivot, muzzle, setAim(yaw, elev) { root.rotation.y = yaw; pivot.rotation.x = elev; } };
}

/** Mortar shell along -Z, ~0.45 m long, origin at the centre; fins at the tail (+Z). */
export function buildShell(M) {
  const g = new THREE.Group(), b = new ModelBuilder();
  b.lathe(M.olive, [[0.0, -0.22], [0.022, -0.18], [0.04, -0.1], [0.042, 0.04], [0.03, 0.16], [0.016, 0.2], [0.0, 0.2]], 12);
  b.lathe(M.brass, [[0.042, -0.06], [0.044, -0.06], [0.044, -0.03], [0.042, -0.03]], 12);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283; b.rbox(M.dark, 0.004, 0.05, 0.1, 0.001, Math.cos(a) * 0.035, Math.sin(a) * 0.035, 0.2, 0, 0, a - 1.5708); }
  b.build(g);
  return g;
}
