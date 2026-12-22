// Tactical gloves + camouflage sleeves. Built in "weapon space" so they follow the weapon.
import * as THREE from 'three';
import { GunBuilder } from './gunparts.js';

const V = (p) => new THREE.Vector3(p[0], p[1], p[2]), UP = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion(), _e = new THREE.Euler();

/** Rounded finger segment from a to b, radius r. */
function limb(b, mat, a, c, r, sx = 1) {
  const A = V(a), C = V(c), d = C.clone().sub(A), g = new THREE.CapsuleGeometry(r, d.length(), 3, 9);
  g.scale(sx, 1, 1);
  _e.setFromQuaternion(_q.setFromUnitVectors(UP, d.clone().normalize()), 'YXZ');
  A.add(C).multiplyScalar(0.5);
  b._add(g, mat, A.x, A.y, A.z, _e.x, _e.y, _e.z);
}
/** Finger through the joints pts, a little thinner toward the tip, with a knuckle pad on the first joint. */
function finger(b, M, pts, r = 0.0098) {
  for (let i = 1; i < pts.length; i++) limb(b, i === pts.length - 1 ? M.cuff : M.glove, pts[i - 1], pts[i], r * (1 - (i - 1) * 0.07));
}
const palm = (b, mat, r, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => b._add(new THREE.SphereGeometry(r, 14, 10), mat, x, y, z, rx, ry, rz, sx, sy, sz);

/** Glove cuff, strap (+ watch) and a sleeve with soft folds along +Z, wrist at the origin. */
function arm(M, watch = false, k = 1) {
  const g = new THREE.Group(), b = new GunBuilder();
  b.lathe(M.glove, [[0.024 * k, -0.02], [0.027 * k, 0], [0.029 * k, 0.02], [0.0335 * k, 0.05], [0.0345 * k, 0.066], [0.031 * k, 0.07]], 16);
  b.lathe(M.strap, [[0.029 * k, 0.018], [0.0315 * k, 0.02], [0.0325 * k, 0.036], [0.031 * k, 0.039]], 16);
  b.rbox(M.cuff, 0.02, 0.006, 0.018, 0.002, 0.004, 0.0315 * k, 0.028);
  if (watch) {
    b.lathe(M.strap, [[0.036 * k, 0.078], [0.0385 * k, 0.08], [0.0385 * k, 0.1], [0.036 * k, 0.102]], 16);
    b.cylY(M.dark, 0.0165, 0.018, 0.009, 0, 0.0415 * k, 0.09, 18);
    b.cylY(M.glass, 0.0135, 0.0135, 0.0015, 0, 0.0465 * k, 0.09, 18);
  }
  b.build(g);
  // sleeve: one lathe with uneven rings = cloth folds instead of stacked rings
  const pts = [];
  for (let i = 0; i <= 26; i++) { const t = i / 26, z = 0.056 + t * 1.05; pts.push([(0.0355 + 0.022 * t + 0.0022 * Math.sin(i * 1.9) * (1 - t * 0.6) + (i === 1 ? 0.003 : 0)) * k, z]); }
  const s = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), 18), P = s.attributes.position;
  for (let i = 0; i < P.count; i++) {   // folds run slightly around the arm
    const x = P.getX(i), z = P.getZ(i), y = P.getY(i), a = Math.atan2(z, x), f = 1 + 0.045 * Math.sin(a * 2 + y * 38) + 0.025 * Math.sin(a * 3 - y * 61);
    P.setX(i, x * f); P.setZ(i, z * f);
  }
  s.computeVertexNormals(); s.rotateX(Math.PI / 2);
  const uv = s.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.45, uv.getY(i) * 1.7);
  const m = new THREE.Mesh(s, M.sleeve); m.frustumCulled = false; g.add(m);
  return g;
}

/** Right hand wrapped around a pistol grip (grip axis = Y). Origin = grip centre. */
function makeRightGripHand(M, lean = 0) {
  const b = new GunBuilder();
  palm(b, M.glove, 0.028, 0.026, 0.0, 0.022, 0.62, 1.5, 1.15, 0, 0.35, 0);            // back of the hand
  palm(b, M.glove, 0.0165, 0.014, 0.024, 0.03, 1.2, 1.1, 0.8);                        // web between thumb and index finger
  b.rbox(M.strap, 0.007, 0.054, 0.026, 0.003, 0.0405, 0.004, 0.004, 0, 0.35, 0);        // knuckle guard
  finger(b, M, [[0.036, 0.034, 0.0], [0.03, 0.036, -0.032], [0.02, 0.0365, -0.058]], 0.0092);   // index finger along the frame
  for (let i = 0; i < 3; i++) {
    const y = 0.013 - i * 0.0205, d = i * 0.0015;
    finger(b, M, [[0.034, y, 0.004 + d], [0.029, y - 0.001, -0.024 + d], [0.004, y - 0.002, -0.032 + d], [-0.018, y - 0.002, -0.018 + d]], 0.0098 - i * 0.0004);
  }
  finger(b, M, [[0.008, 0.031, 0.028], [-0.018, 0.036, 0.013], [-0.0245, 0.034, -0.02]], 0.0095);   // thumb over the left side
  const g = b.build(), a = arm(M, false);
  a.position.set(0.034 + lean, -0.01, 0.062);
  a.rotation.set(0.45, 0.32, 0.0);
  g.add(a);
  return g;
}

/** Left hand cupping the handguard from underneath. Origin = centre of the hold point. */
function makeLeftSupportHand(M, width = 0.034) {
  const b = new GunBuilder(), w = width;
  palm(b, M.glove, 0.034, -0.004, -w - 0.006, 0.01, 1.05, 0.5, 1.35);
  b.rbox(M.strap, 0.05, 0.007, 0.03, 0.003, 0.0, -w - 0.0215, -0.006);
  for (let i = 0; i < 4; i++) {
    const z = -0.034 + i * 0.0215, up = 0.004 - Math.abs(i - 1.3) * 0.003;
    finger(b, M, [[0.012, -w - 0.007, z], [w + 0.007, -w * 0.72, z - 0.002], [w + 0.006, -0.004 + up, z - 0.003], [w - 0.004, 0.014 + up, z - 0.003]], 0.0098);
  }
  finger(b, M, [[-0.022, -w - 0.004, 0.018], [-w - 0.008, -w * 0.5, -0.004], [-w - 0.006, 0.004, -0.024]], 0.0106);
  const g = b.build(), a = arm(M, true);
  a.position.set(-0.024, -w - 0.012, 0.058);
  a.rotation.set(0.3, -0.38, 0.0);
  g.add(a);
  return g;
}

/** Left hand cupping the pistol grip from the left/front. Stays inside the grip silhouette. */
function makePistolSupportHand(M) {
  const b = new GunBuilder();
  palm(b, M.glove, 0.027, -0.025, -0.008, 0.02, 0.6, 1.4, 1.1, 0, -0.3, 0);
  for (let i = 0; i < 4; i++) { const y = 0.006 - i * 0.0185; finger(b, M, [[-0.03, y, 0.0], [-0.02, y, -0.034], [0.006, y, -0.044], [0.026, y, -0.03]], 0.0092); }
  finger(b, M, [[-0.024, 0.026, 0.026], [-0.026, 0.036, 0.0], [-0.024, 0.038, -0.03]], 0.0098);
  const g = b.build(), a = arm(M, true, 0.9);
  a.position.set(-0.03, -0.03, 0.045);
  a.rotation.set(0.95, -0.5, 0);   // steeply down so it leaves the screen fast (clean ADS view)
  g.add(a);
  return g;
}

// Every weapon has its own hands object, but equal hands share one geometry (built once per material set).
const made = new WeakMap();
const shared = (make) => (M, v) => {
  let c = made.get(M); if (!c) made.set(M, c = new Map());
  const k = make.name + '|' + v;
  if (!c.has(k)) c.set(k, make(M, v));
  return c.get(k).clone();
};
export const rightGripHand = shared(makeRightGripHand);
export const leftSupportHand = shared(makeLeftSupportHand);
export const pistolSupportHand = shared(makePistolSupportHand);
