// Procedural main battle tank. Hull-local frame: -Z forward, origin = hull centre (see tank.js).
// Parts: hull (glacis, skirts, engine deck), running gear (tank-tracks.js), turret yawing about the ring,
// gun group pitching about the trunnion (barrel slides back on recoil), coax MG, commander hatch, team markings.
import * as THREE from 'three';
import { VehicleBuilder } from './vehicle-kit.js';
import { materials } from './jeep-model.js';
import { crewFigure } from './crew.js';
import { TRACK, buildTrack, trackMaterials, addTrackPlate } from './tank-tracks.js';

export const TURRET_PIVOT = new THREE.Vector3(0, 0.55, 0.35);   // hull-local
export const GUN_PIVOT = new THREE.Vector3(0, 0.34, -1.55);      // turret-local
export const BARREL_LEN = 4.3;

/** Turret outline on one height: right rear, right front ... left rear (symmetric). half = [[x, z], ...] from the rear to the nose. */
const plan = (y, half) => [y, [...half, ...half.map(([x, z]) => [-x, z]).reverse()]];

export function buildTank(env, team, quality) {
  const M = materials(env, quality), low = quality === 'low', ts = M.team[team];
  const root = new THREE.Group();

  // ---------------------------------------------------------------- hull
  const hull = new THREE.Group(), hb = new VehicleBuilder(low);
  hb.profile(M.paint, [[-3.3, -0.62], [-3.68, -0.2], [-3.5, -0.02], [-2.35, 0.46], [-1.0, 0.5], [2.2, 0.5], [3.45, 0.42], [3.5, -0.4], [3.1, -0.6]], 2.3, 0.04);
  for (const s of [-1, 1]) {
    hb.profile(M.paint, [[-3.6, 0.2], [-3.3, 0.33], [3.4, 0.36], [3.5, 0.22], [3.3, 0.26], [-3.2, 0.24]], 0.92, 0.012, s * 1.54);             // fenders
    for (let i = 0; i < 6; i++) {                                                                                                      // skirt plates with gaps, rubber lip
      const z = -2.62 + i * 1.02;
      hb.rbox(i < 3 ? M.paint : M.plate, i < 3 ? 0.13 : 0.06, 0.44, 0.98, 0.02, s * 1.99, 0.06, z);
      hb.box(M.dark, 0.03, 0.14, 0.98, s * 1.98, -0.21, z);
      if (!low) for (const y of [-0.06, 0.18]) hb.box(M.dark, 0.03, 0.05, 0.05, s * 2.05, y, z + 0.36);
    }
    hb.box(M.dark, 0.86, 0.36, 0.03, s * 1.54, 0.04, -3.58, 0.15); hb.box(M.dark, 0.86, 0.3, 0.03, s * 1.54, 0.1, 3.5, -0.1);            // mud flaps
    hb.lampAt(M, 'head', 0.085, s * 0.88, 0.2, -3.3); hb.rods(M.dark, [[s * 1.02, 0.12, -3.35], [s * 1.02, 0.34, -3.38], [s * 0.74, 0.34, -3.38], [s * 0.74, 0.16, -3.35]], 0.012, 5);
    hb.rbox(M.dark, 0.1, 0.2, 0.16, 0.03, s * 0.78, -0.3, -3.62); hb.rbox(M.dark, 0.1, 0.2, 0.14, 0.03, s * 0.78, -0.3, 3.52);           // tow hooks
    hb.sign(M, 'tail', 0.2, 0.1, s * 0.95, 0.24, 3.515); hb.rbox(M.plate, 0.62, 0.17, 1.3, 0.03, s * 1.6, 0.43, 1.75);                    // tail lamps, tool boxes
    hb.cylY(M.dark, 0.42, 0.42, 0.05, s * 0.52, 0.53, 2.55, low ? 10 : 18); hb.cylY(M.plate, 0.1, 0.12, 0.07, s * 0.52, 0.55, 2.55, 8);    // cooling fans
    for (let i = 0; i < 4; i++) hb.box(M.plate, 0.84, 0.03, 0.03, s * 0.52, 0.565, 2.55, 0, (i / 4) * Math.PI);
    hb.rods(M.dark, [[s * 1.18, 0.47, 1.0], [s * 1.2, 0.48, -1.4], [s * 0.9, 0.47, -2.2]], 0.025, 5);                                    // tow cable
    if (!low) { hb.rod(M.plate, [s * 1.6, 0.4, -0.2], [s * 1.6, 0.4, -1.7], 0.022, 5); hb.box(M.dark, 0.2, 0.03, 0.26, s * 1.6, 0.4, -1.8); for (let i = 0; i < 7; i++) hb.box(M.dark, 0.78, 0.02, 0.035, s * 0.52, 0.5, 1.05 + i * 0.09); }
  }
  hb.rbox(M.dark, 1.5, 0.26, 0.05, 0.02, 0, 0.18, 3.5); for (let i = 0; i < 4; i++) hb.box(M.plate, 1.5, 0.02, 0.05, 0, 0.09 + i * 0.06, 3.525);   // exhaust grille
  hb.cylY(M.plate, 0.32, 0.36, 0.08, -0.5, 0.5, -1.95, 12); for (const k of [-0.35, 0, 0.35]) hb.rbox(M.dark, 0.16, 0.09, 0.09, 0.02, -0.5 + k, 0.5, -2.32 + Math.abs(k) * 0.25, 0, -k);   // driver hatch, periscopes
  hb.box(ts, 0.7, 0.012, 0.3, 0.45, 0.382, -2.6, 0.39); hb.box(ts, 0.5, 0.16, 0.012, 0, 0.36, 3.515);                                     // team marks front, rear, sides
  for (const s of [-1, 1]) { hb.box(ts, 0.012, 0.2, 0.7, s * 2.062, 0.08, -0.58); addTrackPlate(hb, M, s); }
  hb.build(hull);
  root.add(hull);

  // ---------------------------------------------------------------- running gear
  const tm = trackMaterials(M, env);
  const tracks = [-1, 1].map((s, i) => {
    const t = buildTrack(M, tm[i], s, low);
    t.group.position.set(s * TRACK.x, 0, 0);
    root.add(t.group);
    return t;
  });

  // ---------------------------------------------------------------- turret: wedge front, angled walls, stowage basket
  const turret = new THREE.Group(), tb = new VehicleBuilder(low);
  turret.position.copy(TURRET_PIVOT);
  tb.cylY(M.dark, 1.02, 1.02, 0.1, 0, -0.01, 0, low ? 12 : 24);
  tb.prism(M.paint, [plan(0.05, [[1.05, 1.75], [1.2, 0.6], [1.12, -0.95], [0.42, -1.5]]), plan(0.4, [[1.2, 1.95], [1.4, 0.7], [1.32, -1.15], [0.42, -2.15]]), plan(0.86, [[0.95, 1.85], [1.02, 0.6], [0.95, -0.95], [0.42, -1.35]])]);
  tb.box(M.dark, 0.84, 0.7, 0.03, 0, 0.45, -1.47);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) tb.cylZ(M.dark, 0.05, 0.06, 0.24, s * (1.34 + (k % 2) * 0.05), 0.5 + (k > 1 ? 0.13 : 0), -0.75 + (k % 2) * 0.3, 7, 0.4, -s * 0.5);   // smoke dischargers
    tb.rbox(M.plate, 0.16, 0.3, 1.0, 0.03, s * 1.36, 0.48, 1.1);                                                                             // side stowage
    tb.box(ts, 0.012, 0.18, 0.7, s * 1.446, 0.5, 1.1);
    tb.rods(M.dark, [[s * 1.15, 0.2, 1.9], [s * 1.12, 0.2, 2.65], [0, 0.2, 2.65]], 0.02, 5); tb.rods(M.dark, [[s * 1.15, 0.62, 1.85], [s * 1.12, 0.62, 2.65], [0, 0.62, 2.65]], 0.02, 5);   // basket
    for (const x of [0.4, 0.8, 1.12]) tb.rod(M.dark, [s * x, 0.2, 2.65], [s * x, 0.62, 2.65], 0.014, 4);
    tb.rod(M.dark, [s * 0.85, 0.85, 1.6], [s * 0.93, 2.5, 1.85], 0.012, 4);                                                                  // whip aerials
  }
  tb.box(M.dark, 2.2, 0.03, 0.75, 0, 0.18, 2.28); tb.cylX(M.canvas, 0.17, 1.5, -0.15, 0.4, 2.2, 9); tb.rbox(M.canvas, 0.5, 0.36, 0.36, 0.06, 0.78, 0.4, 2.4); tb.rbox(M.plate, 0.6, 0.28, 0.3, 0.03, -0.6, 0.34, 2.48);
  tb.box(ts, 0.8, 0.012, 0.5, 0, 0.872, 1.35);                                                                                            // roof recognition panel
  // roof: gunner sight, commander's cupola with periscopes, loader hatch, MG with shield on a ring
  tb.rbox(M.plate, 0.44, 0.26, 0.42, 0.04, -0.5, 0.96, -0.6); tb.box(M.dark, 0.28, 0.15, 0.02, -0.5, 0.97, -0.815);
  tb.cylY(M.plate, 0.4, 0.44, 0.14, 0.55, 0.92, 0.55, low ? 10 : 16); for (let i = 0; i < (low ? 4 : 7); i++) { const a = (i / 6 - 0.5) * 3.6; tb.rbox(M.dark, 0.14, 0.1, 0.09, 0.02, 0.55 + Math.sin(a) * 0.37, 1.02, 0.55 - Math.cos(a) * 0.37, 0, -a); }
  tb.cylY(M.plate, 0.3, 0.33, 0.07, -0.5, 0.89, 0.55, 12); tb.box(M.dark, 0.14, 0.04, 0.05, -0.5, 0.94, 0.4);
  tb.cylY(M.plate, 0.09, 0.12, 0.36, 0.05, 1.02, 0.1, 8); tb.rbox(M.plate, 0.18, 0.2, 0.18, 0.03, 0.05, 1.24, 0.1); tb.box(M.dark, 0.12, 0.1, 0.02, 0.05, 1.25, 0.005);   // panoramic sight
  tb.rod(M.dark, [0.55, 0.98, 0.16], [0.55, 1.2, 0.12], 0.025, 6); tb.rbox(M.dark, 0.09, 0.12, 0.5, 0.02, 0.55, 1.24, 0.12); tb.cylZ(M.dark, 0.018, 0.024, 0.75, 0.55, 1.25, -0.48, 7); tb.rbox(M.plate, 0.16, 0.13, 0.22, 0.02, 0.68, 1.2, 0.12);
  tb.build(turret);

  // hatch lid (swings open when occupied) + commander
  const hatch = new THREE.Group(), hlb = new VehicleBuilder(low);
  hatch.position.set(0.55, 1.0, 0.85);
  hlb.cylY(M.plate, 0.28, 0.3, 0.06, 0, 0, -0.3, 12);
  hlb.build(hatch);
  turret.add(hatch);
  const driver = crewFigure(M, team, 'hatch', low);
  driver.position.set(0.55, 0.42, 0.55);
  turret.add(driver);

  // ---------------------------------------------------------------- gun: mantlet, stepped barrel (slides on recoil), coax MG
  const gun = new THREE.Group(), barrel = new THREE.Group(), gb = new VehicleBuilder(low), L = BARREL_LEN, seg = low ? 9 : 14;
  gun.position.copy(GUN_PIVOT);
  gb.lathe(M.dark, [[0.075, -L - 0.2], [0.115, -L - 0.2], [0.115, -L + 0.12], [0.1, -L + 0.14], [0.105, -2.75], [0.165, -2.68], [0.165, -2.1], [0.115, -2.02], [0.125, -1.2], [0.15, -1.15], [0.15, 0.1], [0.075, 0.1], [0.075, -L - 0.2]], seg);
  for (const z of low ? [] : [-1.65, -3.2, -3.7]) gb.cylZ(M.dark, 0.122, 0.122, 0.035, 0, 0, z, seg);                                       // sleeve clamps
  gb.rbox(M.dark, 0.07, 0.07, 0.12, 0.01, 0, 0.12, -L + 0.02);                                                                             // muzzle reference
  gb.build(barrel);
  gun.add(barrel);
  const cb = new VehicleBuilder(low);
  cb.prism(M.paint, [[-0.27, [[0.36, 0.1], [0.36, -0.35], [-0.36, -0.35], [-0.36, 0.1]]], [0.0, [[0.38, 0.1], [0.38, -0.62], [-0.38, -0.62], [-0.38, 0.1]]], [0.36, [[0.36, 0.1], [0.36, -0.2], [-0.36, -0.2], [-0.36, 0.1]]]]);
  cb.cylZ(M.paint, 0.2, 0.24, 0.22, 0, 0, -0.66, seg);
  cb.cylZ(M.paint, 0.022, 0.03, 0.6, 0.3, -0.02, -0.8, 7);
  cb.build(gun);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, -L - 0.3); barrel.add(muzzle);
  const mg = new THREE.Object3D(); mg.position.set(0.3, -0.02, -1.15); gun.add(mg);
  turret.add(gun);
  root.add(turret);

  if (!low) hull.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }), turret.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  return { root, hull, turret, gun, barrel, muzzle, mg, hatch, driver, tracks, materials: M, team: ts };
}
