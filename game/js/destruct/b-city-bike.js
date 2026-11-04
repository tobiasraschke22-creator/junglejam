// Berlin clutter: a bicycle leaning on a wall / railing (9 boxes + 2 disc wheels, visual only, no collider).
import * as THREE from 'three';

const qL = new THREE.Quaternion(), qP = new THREE.Quaternion(), ex = new THREE.Vector3(1, 0, 0);

/** Bike axis = local x of `obj`; `lean` = roll about that axis in radians (positive leans toward local +z = the wall). */
export function buildBike(S, obj, rnd, lean = 0.22) {
  const col = [[0.1, 0.1, 0.12], [0.55, 0.1, 0.1], [0.12, 0.25, 0.5], [0.75, 0.75, 0.72], [0.2, 0.4, 0.25], [0.8, 0.55, 0.1]][Math.floor(rnd() * 6)];
  const cl = Math.cos(lean), sl = Math.sin(lean);
  qL.setFromAxisAngle(ex, lean);
  const add = (pool, mat, x, y, z, sx, sy, sz, rx, ry, rz, tn) => {
    qP.setFromEuler(new THREE.Euler(rx, ry, rz));
    const q = qL.clone().multiply(qP);                                  // own rotation first, then the lean
    const p = S.part(obj, { pool, at: [x, y * cl - z * sl, y * sl + z * cl], size: [sx, sy, sz], hp: 30, mat, tint: { r: tn[0], g: tn[1], b: tn[2] }, frag: 0, kind: 'bike', q });
    p.phys = false;
  };
  const dark = [0.05, 0.05, 0.06];
  add('drum', 'metal', 0.55, 0.34, 0, 0.68, 0.035, 0.68, Math.PI / 2, 0, 0, dark);    // wheels (discs standing on edge)
  add('drum', 'metal', -0.55, 0.34, 0, 0.68, 0.035, 0.68, Math.PI / 2, 0, 0, dark);
  add('cmetal', 'metal', 0.0, 0.64, 0, 0.9, 0.03, 0.03, 0, 0, 0, col);                // top tube
  add('cmetal', 'metal', 0.0, 0.48, 0, 0.78, 0.03, 0.03, 0, 0, 0.75, col);            // down tube
  add('cmetal', 'metal', -0.3, 0.55, 0, 0.03, 0.4, 0.03, 0, 0, 0.12, col);            // seat tube
  add('cmetal', 'metal', 0.5, 0.62, 0, 0.03, 0.62, 0.03, 0, 0, -0.3, dark);           // fork
  add('cmetal', 'metal', -0.34, 0.82, 0, 0.22, 0.05, 0.1, 0, 0, 0, dark);             // saddle
  add('cmetal', 'metal', 0.56, 0.95, 0, 0.03, 0.03, 0.5, 0, 0, 0, dark);              // handlebar
}
