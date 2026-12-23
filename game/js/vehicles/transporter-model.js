// Troop transporter model (Bauplan 19 E11): a small military truck, forward is -Z, origin = hull centre like the jeep (jeep-model.js).
// Closed cab with windows and dashboard, load bed with plank sides, benches and tarpaulin hoops. Merged per material.
// Seat figures (hidden until occupied): driver + front passenger in the cab, four riders on the benches.
import * as THREE from 'three';
import { VehicleBuilder, arch } from './vehicle-kit.js';
import { materials, buildWheel, addWheels } from './jeep-model.js';
import { crewFigure } from './crew.js';

/** Wheel mount points (hull-local), front pair first: longer wheelbase and wider track than the jeep. */
export const T_MOUNTS = [[-0.98, -0.05, -1.55], [0.98, -0.05, -1.55], [-0.98, -0.05, 1.45], [0.98, -0.05, 1.45]];
/** Seat anchor points (hull-local): driver, front passenger, then the bench riders (left back, left front, right back, right front). */
export const T_SEATS = [[-0.5, 0.05, -1.25], [0.5, 0.05, -1.25], [-0.72, -0.02, 1.75], [-0.72, -0.02, 0.85], [0.72, -0.02, 1.75], [0.72, -0.02, 0.85]];
export const T_HULL = { hx: 1.0, hy: 0.32, hz: 2.4, oy: 0.0 };

/** Returns { root, body, wheels[4], driver, passenger, riders[4], materials, team } like buildJeep (+ passenger, riders). */
export function buildTransporter(env, team, quality) {
  const M = materials(env, quality), low = quality === 'low', ts = M.team[team];
  const root = new THREE.Group(), body = new THREE.Group(), b = new VehicleBuilder(low), n = low ? 5 : 8;
  for (const s of [-1, 1]) {
    // cab side with front arch, door seams, windows
    b.profile(M.paint, [[-2.58, -0.2], [-2.58, 0.12], [-2.48, 0.2], [-1.98, 0.26], [-1.9, 0.46], [-0.66, 0.46], [-0.66, -0.3], [-1.02, -0.3], ...arch(-1.55, -0.3, 0.48, n, -0.2)], 0.24, 0.025, s * 0.88);
    b.rod(M.paint, [s * 0.96, 0.44, -1.88], [s * 0.88, 1.24, -1.6], 0.04, 6); b.rod(M.paint, [s * 0.96, 0.44, -0.72], [s * 0.88, 1.24, -0.72], 0.045, 6); b.rod(M.dark, [s * 0.96, 0.44, -1.34], [s * 0.885, 1.24, -1.34], 0.018, 5);
    b.box(M.glass, 0.01, 0.74, 0.86, s * 0.915, 0.83, -1.18, 0, 0, s * 0.1);
    b.box(M.dark, 0.012, 0.62, 0.014, s * 1.0, 0.12, -0.78); b.box(M.dark, 0.02, 0.035, 0.14, s * 1.01, 0.28, -0.9);
    b.rbox(M.dark, 0.2, 0.05, 0.4, 0.02, s * 0.98, -0.36, -0.86);
    b.lampAt(M, 'head', 0.095, s * 0.88, 0.02, -2.62); b.sign(M, 'tail', 0.16, 0.08, s * 0.8, -0.2, 2.44);
    b.rod(M.dark, [s * 0.96, 0.6, -1.82], [s * 1.12, 0.66, -1.86], 0.014, 5); b.rbox(M.dark, 0.05, 0.26, 0.15, 0.02, s * 1.14, 0.76, -1.86);
    // load bed: arch panel, planks, posts, bench
    b.profile(M.paint, [[-0.5, 0.18], [2.36, 0.18], [2.36, -0.2], ...arch(1.45, -0.3, 0.48, n, -0.2), [-0.5, -0.2]], 0.1, 0.015, s * 0.99);
    for (const y of [0.29, 0.44]) b.rbox(M.canvas, 0.05, 0.12, 2.84, 0.012, s * 0.99, y, 0.93);
    for (let i = 0; i < 5; i++) b.box(M.dark, 0.03, 0.4, 0.06, s * 1.025, 0.3, -0.42 + i * 0.68);
    b.rbox(M.canvas, 0.36, 0.05, 1.9, 0.015, s * 0.72, 0.1, 1.3); b.box(M.dark, 0.05, 0.26, 1.7, s * 0.6, -0.04, 1.3);
    b.box(M.dark, 0.22, 0.32, 0.02, s * 0.95, -0.34, 2.02);
  }
  b.box(M.dark, 1.5, 0.14, 4.9, 0, -0.34, -0.05); b.box(M.plate, 1.9, 0.05, 2.86, 0, -0.15, 0.93);                // frame, bed floor
  // bonnet, grille, bumper
  b.profile(M.paint, [[-2.6, -0.24], [-2.6, 0.24], [-2.46, 0.36], [-1.92, 0.46], [-1.92, -0.24]], 1.54, 0.04);
  b.rbox(M.dark, 1.2, 0.36, 0.05, 0.015, 0, 0.02, -2.61); for (let i = 0; i < 5; i++) b.box(M.plate, 1.2, 0.03, 0.03, 0, -0.12 + i * 0.07, -2.64);
  b.rbox(M.dark, 2.06, 0.2, 0.16, 0.04, 0, -0.3, -2.72); for (const s of [-1, 1]) { b.rbox(M.dark, 0.08, 0.12, 0.12, 0.02, s * 0.5, -0.24, -2.84); b.sign(M, 'warn', 0.12, 0.05, s * 0.76, -0.28, -2.802, 0, Math.PI); }
  // cab: roof with hatch, windscreen, rear wall, dashboard, seats
  b.loft(M.paint, [[-1.7, 1.22, 1.27, 0.88, 6], [-1.55, 1.2, 1.33, 0.93, 6], [-0.75, 1.2, 1.34, 0.93, 6], [-0.62, 1.22, 1.29, 0.9, 6]], { seg: low ? 12 : 20 });
  b.cylY(M.plate, 0.27, 0.3, 0.07, 0.4, 1.35, -1.1, 12); b.box(M.glass, 1.76, 0.78, 0.01, 0, 0.84, -1.74, 0.34);
  b.rod(M.paint, [0, 0.46, -1.88], [0, 1.24, -1.6], 0.02, 6); b.box(M.paint, 1.86, 0.92, 0.06, 0, 0.18, -0.68); b.box(M.paint, 1.86, 0.2, 0.06, 0, 1.14, -0.68); b.box(M.glass, 1.7, 0.4, 0.01, 0, 0.84, -0.68);
  b.profile(M.dark, [[-1.92, 0.0], [-1.92, 0.48], [-1.72, 0.48], [-1.65, 0.28], [-1.74, 0.0]], 1.7, 0.02); b.box(M.dark, 1.7, 0.05, 1.2, 0, -0.24, -1.25);
  b.sign(M, 'dial', 0.13, 0.13, -0.58, 0.39, -1.652, -0.33, 0, 0, true); b.sign(M, 'rpm', 0.13, 0.13, -0.42, 0.39, -1.652, -0.33, 0, 0, true); b.sign(M, 'keys', 0.24, 0.13, -0.12, 0.39, -1.652, -0.33); b.sign(M, 'map', 0.22, 0.15, 0.3, 0.385, -1.652, -0.33);
  b.torus(M.dark, 0.2, 0.018, -0.5, 0.5, -1.55, -0.6); b.rod(M.dark, [-0.5, 0.5, -1.55], [-0.5, 0.3, -1.72], 0.025, 6);
  b.seat(M, -0.5, 0.18, -1.23); b.seat(M, 0.5, 0.18, -1.23);
  // tailgate, tarpaulin hoops with the cover rolled up behind the cab, tanks, exhaust stack
  b.box(M.paint, 1.88, 0.42, 0.06, 0, 0.1, 2.38); b.box(M.dark, 1.9, 0.12, 0.12, 0, -0.32, 2.42);
  for (const z of low ? [-0.4, 2.2] : [-0.4, 0.9, 2.2]) b.rods(M.dark, [[-0.99, 0.5, z], [-0.96, 1.25, z], [-0.7, 1.5, z], [0.7, 1.5, z], [0.96, 1.25, z], [0.99, 0.5, z]], 0.02, 5);
  b.cylX(M.canvas, 0.13, 1.7, 0, 1.5, -0.36, low ? 7 : 10);
  b.cylZ(M.plate, 0.2, 0.2, 0.7, -0.78, -0.34, 0.2, 10); b.rbox(M.dark, 0.3, 0.3, 0.5, 0.03, 0.78, -0.36, 0.2); b.rod(M.dark, [0.84, -0.2, -0.56], [0.84, 1.5, -0.56], 0.04, 7); b.rod(M.plate, [0.84, 0.5, -0.56], [0.84, 1.1, -0.56], 0.065, 7);
  if (!low) { for (const s of [-1, 1]) b.rod(M.dark, [s * 0.4 - 0.2, 0.5, -1.9], [s * 0.4 + 0.14, 0.72, -1.82], 0.008, 4); b.rbox(M.plate, 0.5, 0.26, 0.36, 0.03, 0.05, 0.0, -0.22); b.rod(M.dark, [-0.9, 1.3, -0.75], [-0.96, 2.4, -0.6], 0.009, 4); }
  // team markings: bonnet, roof, doors, tailgate
  b.box(ts, 0.34, 0.01, 0.34, 0, 0.418, -2.2, 0.18); b.box(ts, 0.5, 0.012, 0.4, -0.4, 1.342, -1.15); b.box(ts, 0.5, 0.14, 0.012, 0.5, 0.14, 2.416);
  for (const s of [-1, 1]) b.box(ts, 0.012, 0.16, 0.5, s * 1.043, 0.02, 0.35);
  b.build(body);
  root.add(body);

  const place = (i, pose) => { const g = crewFigure(M, team, pose, low); g.position.set(T_SEATS[i][0], T_SEATS[i][1], T_SEATS[i][2]); body.add(g); return g; };
  const driver = place(0, 'drive'), passenger = place(1, 'sit');
  const riders = [2, 3, 4, 5].map((i) => { const g = place(i, 'sit'); g.rotation.y = T_SEATS[i][0] < 0 ? -Math.PI / 2 : Math.PI / 2; return g; });   // on the benches, facing each other

  const spare = buildWheel(M, false);
  spare.position.set(-0.45, 0.62, -0.5); spare.rotation.y = -Math.PI / 2; spare.scale.setScalar(0.95);
  body.add(spare);
  const wheels = addWheels(root, M, T_MOUNTS, !low);
  return { root, body, wheels, driver, passenger, riders, materials: M, team: ts };
}
