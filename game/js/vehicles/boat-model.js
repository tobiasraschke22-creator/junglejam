// Schlauchboot mit festem Rumpf (RIB): Bug zeigt nach -Z, Ursprung = Rumpfmitte wie beim Jeep. Je Material ein Netz (vehicle-kit.js).
// Steuerstand in der Mitte, Außenborder am Heck, drehbares MG im Bug (Gruppen turret -> gun -> mg = Mündung).
import * as THREE from 'three';
import { VehicleBuilder } from './vehicle-kit.js';
import { materials } from './jeep-model.js';
import { crewFigure } from './crew.js';

export const B_HULL = { hx: 1.05, hy: 0.32, hz: 2.6, oy: 0.05 };
export const GUN_PIVOT = new THREE.Vector3(0, 0.95, -1.35);

export function buildBoat(env, team, quality) {
  const M = materials(env, quality), low = quality === 'low', ts = M.team[team], seg = low ? 7 : 12;
  const root = new THREE.Group(), body = new THREE.Group(), b = new VehicleBuilder(low);
  // fester Kielrumpf, Boden
  b.prism(M.plate, [[-0.42, [[0.35, 2.5], [0.35, -1.5], [0, -2.35], [0, -2.35], [-0.35, -1.5], [-0.35, 2.5]]], [0.06, [[0.86, 2.55], [0.86, -1.6], [0.12, -2.75], [-0.12, -2.75], [-0.86, -1.6], [-0.86, 2.55]]]]);
  b.box(M.dark, 1.5, 0.03, 3.9, 0, 0.09, 0.45);
  // Luftschläuche, am Bug zusammengeführt
  for (const s of [-1, 1]) {
    const line = [[s * 0.95, 0.2, 2.75], [s * 0.95, 0.2, -1.2], [s * 0.82, 0.24, -1.95], [s * 0.5, 0.3, -2.55], [0, 0.34, -2.85]];
    b.rods(M.rubber, line, 0.23, seg);
    for (const p of line.slice(1, 4)) b.sphere(M.rubber, 0.23, p[0], p[1], p[2], 1, 1, 1, seg);
    b.cylZ(M.rubber, 0.23, 0.08, 0.34, s * 0.95, 0.2, 2.9, seg);
    b.box(ts, 0.02, 0.14, 0.7, s * 1.175, 0.22, 0.4);
    for (const z of low ? [1.6] : [1.9, 0.9, -0.3]) b.box(M.canvas, 0.05, 0.03, 0.34, s * 0.95, 0.44, z);
    b.sphere(M.rubber, 0.225, 0, 0.34, -2.85, 1, 1, 1, seg);
  }
  // Steuerstand mit Scheibe, Sitz, Gerätebügel
  b.rbox(M.plate, 0.62, 0.72, 0.42, 0.05, 0, 0.45, 0.1); b.box(M.glass, 0.6, 0.36, 0.012, 0, 0.98, -0.04, 0.35);
  b.sign(M, 'dial', 0.13, 0.13, -0.16, 0.72, 0.315, 0, 0, 0, true); b.sign(M, 'map', 0.2, 0.14, 0.12, 0.72, 0.315);
  b.torus(M.dark, 0.17, 0.016, 0, 0.72, 0.42, -0.35); b.seat(M, 0, 0.42, 1.0, 0.62);
  b.rods(M.dark, [[-0.72, 0.3, 2.1], [-0.62, 1.55, 2.2], [0.62, 1.55, 2.2], [0.72, 0.3, 2.1]], 0.035, 6);
  b.box(ts, 0.5, 0.2, 0.02, 0, 1.4, 2.2); b.sign(M, 'warn', 0.14, 0.06, 0, 1.63, 2.2);
  // Außenborder, Tank, Kisten
  b.rbox(M.dark, 0.42, 0.5, 0.5, 0.08, 0, 0.62, 2.85); b.box(M.plate, 0.16, 0.95, 0.22, 0, -0.1, 2.9); b.cylZ(M.dark, 0.16, 0.16, 0.06, 0, -0.52, 3.04, 8);
  b.rbox(M.canvas, 0.5, 0.26, 0.36, 0.04, 0.42, 0.24, 1.8); if (!low) b.rbox(M.paint, 0.4, 0.3, 0.6, 0.03, -0.45, 0.26, 1.75);
  b.cylY(M.dark, 0.05, 0.07, 0.75, 0, 0.5, GUN_PIVOT.z, 8);                                     // MG-Lafette
  b.build(body);
  root.add(body);

  const turret = new THREE.Group(), gun = new THREE.Group(), mg = new THREE.Object3D(), g = new VehicleBuilder(low);
  g.rbox(M.dark, 0.13, 0.16, 0.62, 0.02, 0, 0.06, 0.05); g.cylZ(M.dark, 0.028, 0.034, 0.75, 0, 0.08, -0.62, 8); g.cylZ(M.plate, 0.045, 0.045, 0.14, 0, 0.08, -0.98, 8);
  g.rbox(M.plate, 0.18, 0.2, 0.24, 0.02, -0.18, 0.0, 0.0); g.box(M.plate, 0.5, 0.42, 0.02, 0, 0.1, -0.22, 0.12);
  for (const s of [-1, 1]) g.rod(M.dark, [s * 0.1, 0.08, 0.36], [s * 0.1, 0.18, 0.5], 0.02, 6);
  g.build(gun); mg.position.set(0, 0.08, -1.1); gun.add(mg);
  turret.position.copy(GUN_PIVOT); turret.add(gun); body.add(turret);

  const driver = crewFigure(M, team, 'drive', low);
  driver.position.set(0, 0.2, 0.92); body.add(driver);
  return { root, body, wheels: [], driver, turret, gun, mg, materials: M, team: ts };
}
