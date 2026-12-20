// Troop transporter model (Bauplan 19 E11): a small military truck, forward is -Z, origin = hull centre like the jeep (jeep-model.js).
// Open cab (jeep style) with windshield, open load bed with side boards and two benches, tailgate, four wheels, team stripes. Few triangles: boxes only,
// merged per material (6 draw calls for the body, 4 + 1 for the wheels, same wheel geometry as the jeep).
// Seat figures (hidden until occupied): driver + front passenger in the cab, four riders on the benches.
import * as THREE from 'three';
import { ModelBuilder, SOFT } from '../weapons/modelkit.js';
import { materials, buildWheel, buildFigure } from './jeep-model.js';

/** Wheel mount points (hull-local), front pair first: longer wheelbase and wider track than the jeep. */
export const T_MOUNTS = [[-0.98, -0.05, -1.55], [0.98, -0.05, -1.55], [-0.98, -0.05, 1.45], [0.98, -0.05, 1.45]];
/** Seat anchor points (hull-local): driver, front passenger, then the bench riders (left back, left front, right back, right front). */
export const T_SEATS = [[-0.5, 0.05, -1.25], [0.5, 0.05, -1.25], [-0.72, -0.02, 1.75], [-0.72, -0.02, 0.85], [0.72, -0.02, 1.75], [0.72, -0.02, 0.85]];
export const T_HULL = { hx: 1.0, hy: 0.32, hz: 2.4, oy: 0.0 };

/** Returns { root, body, wheels[4], driver, passenger, riders[4], materials, team } like buildJeep (+ passenger, riders). */
export function buildTransporter(env, team, quality) {
  const M = materials(env, quality), low = quality === 'low', ts = M.team[team];
  const root = new THREE.Group(), body = new THREE.Group();
  const b = new ModelBuilder(low ? {} : SOFT);
  b.rbox(M.dark, 1.9, 0.14, 4.7, 0.03, 0, -0.3, 0);                           // chassis frame / floor
  b.rbox(M.paint, 1.94, 0.62, 1.45, 0.07, 0, 0.1, -1.52);                      // cab (lower block)
  b.rbox(M.paint, 1.8, 0.5, 0.5, 0.07, 0, 0.0, -2.35);                         // hood
  b.rbox(M.paint, 1.94, 0.42, 0.1, 0.02, 0, 0.3, -0.72);                       // cab rear wall
  for (const s of [-1, 1]) {
    b.cylY(M.dark, 0.022, 0.022, 0.5, s * 0.88, 0.45, -1.98, 6, -0.28, 0, 0);  // windshield posts
    b.rbox(M.paint, 0.46, 0.08, 1.0, 0.03, s * 0.98, 0.15, -1.55);             // front fenders
    b.rbox(M.paint, 0.08, 0.48, 2.7, 0.03, s * 0.97, 0.08, 1.15);              // bed side boards
    b.rbox(M.canvas, 0.34, 0.08, 1.7, 0.04, s * 0.7, 0.05, 1.3);               // benches
    b.rbox(M.canvas, 0.06, 0.34, 1.7, 0.03, s * 0.9, 0.3, 1.3);                // bench backs
    b.sphere(M.lamp, 0.1, s * 0.6, 0.0, -2.62, 1, 1, 0.6, 8);
  }
  b.rbox(M.glass, 1.6, 0.4, 0.01, 0.003, 0, 0.5, -2.04, -0.28, 0, 0);          // windshield
  b.rbox(M.dark, 1.5, 0.34, 0.07, 0.02, 0, 0.0, -2.62);                        // grille
  b.rbox(M.dark, 2.0, 0.16, 0.18, 0.04, 0, -0.3, -2.68);                       // front bumper
  b.rbox(M.dark, 2.0, 0.14, 0.14, 0.04, 0, -0.3, 2.42);                        // rear bumper
  b.rbox(M.paint, 1.9, 0.5, 0.07, 0.02, 0, 0.1, 2.38);                         // tailgate
  b.rbox(M.dark, 0.5, 0.1, 0.02, 0.01, 0, -0.05, 2.43);
  b.cylZ(M.dark, 0.04, 0.04, 0.7, 1.0, -0.38, 1.9, 8);                         // exhaust
  b.rbox(ts, 0.3, 0.012, 0.5, 0.004, 0, 0.255, -2.35);                          // team stripes: hood, side boards
  for (const s of [-1, 1]) b.rbox(ts, 0.012, 0.16, 2.0, 0.004, s * 1.015, 0.12, 1.15);
  b.build(body);
  root.add(body);

  const place = (g, i) => { g.position.set(T_SEATS[i][0], T_SEATS[i][1], T_SEATS[i][2]); body.add(g); return g; };
  const driver = place(buildFigure(M, ts), 0), passenger = place(buildFigure(M, ts), 1);
  const riders = [2, 3, 4, 5].map((i) => {
    const g = place(buildFigure(M, ts), i);
    g.rotation.y = T_SEATS[i][0] < 0 ? Math.PI / 2 : -Math.PI / 2;           // sit sideways on the benches, looking out
    return g;
  });

  const spare = buildWheel(M, false);
  spare.position.set(0, -0.05, 2.62); spare.rotation.y = Math.PI / 2; spare.scale.setScalar(0.8);
  body.add(spare);
  const wheels = T_MOUNTS.map((m, i) => {
    const w = buildWheel(M, !low);
    w.position.set(m[0], m[1] - 0.25, m[2]);
    w.userData.front = i < 2;
    w.userData.side = m[0] < 0 ? -1 : 1;
    if (m[0] > 0) w.userData.spin.children[0].rotation.y = Math.PI;
    root.add(w);
    return w;
  });
  root.traverse((o) => { if (o.isMesh) o.frustumCulled = true; });
  return { root, body, wheels, driver, passenger, riders, materials: M, team: ts };
}
