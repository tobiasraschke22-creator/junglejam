// Procedural military jeep: olive body, open cab, windshield frame, roll bar, spare wheel, team stripe.
// Forward is -Z, origin = hull centre (see jeep.js). Wheels are separate groups (steer + spin).
import { noSnow } from '../world/snow-cover.js';
import { TEAMS } from '../config.js';
import * as THREE from 'three';
import { VehicleBuilder, arch } from './vehicle-kit.js';
import { camoTexture, lampTexture } from './vehicle-tex.js';
import { crewFigure } from './crew.js';
import { upgradeVehicleMaterials } from './paint.js';
import { hitPaint } from './damage-paint.js';

export const WHEEL_R = 0.38;
export const MOUNTS = [   // wheel mount points (hull-local), front pair first
  [-0.84, -0.05, -1.25], [0.84, -0.05, -1.25], [-0.84, -0.05, 1.2], [0.84, -0.05, 1.2],
];

let shared = null;
export function materials(env, quality = 'low') {
  if (shared) return shared;
  const std = (o) => noSnow(new THREE.MeshStandardMaterial({ envMap: env, ...o }));
  const camo = camoTexture('#565d3c', ['#3d4730', '#6d6848', '#2f3527']);
  shared = {
    paint: std({ color: 0xffffff, map: camo, metalness: 0.15, roughness: 0.72, envMapIntensity: 0.6 }),        // hull, camouflage
    plate: std({ color: 0x4b5338, metalness: 0.2, roughness: 0.7, envMapIntensity: 0.6 }),                      // plain olive: hatches, boxes, fittings
    air: std({ color: 0xffffff, map: camoTexture('#8b949a', ['#717b83', '#9aa3a6'], 5), metalness: 0.3, roughness: 0.55, envMapIntensity: 0.7 }),   // jet
    dark: std({ color: 0x22252a, metalness: 0.7, roughness: 0.5, envMapIntensity: 0.8 }),
    canvas: std({ color: 0x6b6444, metalness: 0, roughness: 0.95, envMapIntensity: 0.15 }),
    rubber: std({ color: 0x111213, metalness: 0, roughness: 0.95, envMapIntensity: 0.2 }),
    glass: std({ color: 0x3a5a66, metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.26, envMapIntensity: 1.2, side: THREE.DoubleSide }),
    lamp: new THREE.MeshBasicMaterial({ map: lampTexture() }),   // lamps + instruments (vehicle-tex.js)
    team: { A: std({ color: TEAMS.A.color, roughness: 0.6, metalness: 0.2 }), B: std({ color: TEAMS.B.color, roughness: 0.6, metalness: 0.2 }) },
    wheel: std({ color: 0xffffff, vertexColors: true, metalness: 0.15, roughness: 0.85, envMapIntensity: 0.25 }),   // tyre + rim in one mesh (wheelGeometry)
    crew: std({ color: 0xffffff, vertexColors: true, roughness: 0.85, metalness: 0, envMapIntensity: 0.2 }),   // seated figures (crew.js)
    char: std({ color: 0x151412, roughness: 0.95, metalness: 0.1, envMapIntensity: 0.2 }),
  };
  if (quality !== 'low') upgradeVehicleMaterials(shared);   // clear coat + mud / dust / chips (vehicles/paint.js)
  for (const m of [shared.paint, shared.plate, shared.air, shared.dark, shared.canvas, shared.team.A, shared.team.B]) hitPaint(m);
  return shared;
}

const _wheelGeo = {};
/** Tyre + rim + hub in ONE geometry with vertex colours, built once per tread type and shared by every wheel (userData.shared). */
function wheelGeometry(treads) {
  const key = treads ? 't' : 'p';
  if (_wheelGeo[key]) return _wheelGeo[key];
  const b = new VehicleBuilder(!treads), RUB = { c: 0x1b1c1c }, RIM = { c: 0x474e35 }, HUB = { c: 0x2a2c28 }, seg = treads ? 18 : 10;
  b.lathe(RUB, [[0.215, -0.12], [0.3, -0.145], [0.36, -0.115], [0.37, 0], [0.36, 0.115], [0.3, 0.145], [0.215, 0.12]], seg);
  b.lathe(RIM, [[0, -0.08], [0.22, -0.08], [0.225, 0.125], [0.19, 0.06], [0.13, 0.035], [0.1, 0.075], [0, 0.075]], treads ? 12 : 8);   // drum with a dished outer face
  b.cylZ(HUB, 0.06, 0.05, 0.05, 0, 0, 0.085, 8);
  if (treads) {
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.box(HUB, 0.022, 0.022, 0.02, Math.cos(a) * 0.115, Math.sin(a) * 0.115, 0.075, 0, 0, a); }
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, s = i % 2 ? 1 : -1; b.box(RUB, 0.03, 0.05, 0.13, Math.cos(a) * 0.374, Math.sin(a) * 0.374, s * 0.072, 0, 0, a + s * 0.1); }
  }
  const geo = b.tinted();
  geo.rotateY(Math.PI / 2);             // lathe axis (Z) -> wheel axle (X), dish to the outside (+X)
  return (_wheelGeo[key] = geo);
}

export function buildWheel(M, treads) {
  const mesh = new THREE.Mesh(wheelGeometry(treads), M.wheel);
  mesh.userData.shared = true; mesh.castShadow = false; mesh.receiveShadow = false;
  const spin = new THREE.Group(); spin.add(mesh);
  const steer = new THREE.Group(); steer.add(spin);
  steer.userData.spin = spin;
  return steer;
}

/** Four wheels on their mount points (jeep, transporter). */
export function addWheels(root, M, mounts, treads) {
  return mounts.map((m, i) => {
    const w = buildWheel(M, treads), side = m[0] < 0 ? -1 : 1;
    w.position.set(m[0], m[1] - 0.25, m[2]);
    w.userData.front = i < 2; w.userData.side = side;
    if (side < 0) w.userData.spin.children[0].rotation.y = Math.PI;   // dish outwards on the left as well
    root.add(w);
    return w;
  });
}

/** Returns { root, wheels[4], body, driver, materials, team }. team = 'A' | 'B'. */
export function buildJeep(env, team, quality) {
  const M = materials(env, quality), low = quality === 'low', ts = M.team[team];
  const root = new THREE.Group(), body = new THREE.Group(), b = new VehicleBuilder(low);
  // side panels with wheel arches and a low door cut-out, tub, bonnet
  const n = low ? 5 : 8, side = [[-1.8, -0.2], [-1.8, 0.14], [-1.72, 0.2], [-0.72, 0.27], [-0.6, 0.27], [-0.5, 0.0], [0.38, 0.0], [0.5, 0.3], [1.82, 0.3], [1.84, -0.2],
    ...arch(1.2, -0.3, 0.47, n, -0.2), [0.7, -0.33], [-0.75, -0.33], ...arch(-1.25, -0.3, 0.47, n, -0.2)];
  for (const s of [-1, 1]) {
    b.profile(M.paint, side, 0.22, 0.02, s * 0.8);
    b.rbox(M.dark, 0.12, 0.05, 0.95, 0.02, s * 0.93, -0.3, -0.02);                                           // step
    b.box(M.dark, 0.2, 0.3, 0.02, s * 0.8, -0.32, 1.76); b.box(M.dark, 0.2, 0.24, 0.02, s * 0.8, -0.32, -0.72);   // mud flaps
  }
  b.box(M.dark, 1.42, 0.08, 3.5, 0, -0.29, 0.02);                                                              // floor + frame
  b.profile(M.paint, [[-1.79, -0.2], [-1.79, 0.2], [-1.66, 0.29], [-0.56, 0.38], [-0.56, -0.2]], 1.36, 0.03);  // engine bay + bonnet
  b.box(M.paint, 1.38, 0.4, 0.06, 0, 0.06, 1.8);                                                               // tailgate
  b.box(M.paint, 1.38, 0.05, 1.15, 0, -0.12, 1.22);                                                            // cargo floor
  // face: slotted grille, lamps, bumper with winch and tow hooks
  b.rbox(M.dark, 0.94, 0.3, 0.05, 0.015, 0, 0.02, -1.8);
  for (let i = 0; i < 7; i++) b.box(M.paint, 0.055, 0.3, 0.04, -0.4 + i * 0.133, 0.02, -1.825);
  for (const s of [-1, 1]) {
    b.lampAt(M, 'head', 0.09, s * 0.575, 0.05, -1.86); b.sign(M, 'warn', 0.1, 0.04, s * 0.8, 0.1, -1.826, 0, Math.PI);
    b.sign(M, 'tail', 0.09, 0.12, s * 0.8, 0.1, 1.852); b.rbox(M.dark, 0.09, 0.13, 0.12, 0.02, s * 0.45, -0.2, -2.0);
  }
  b.rbox(M.dark, 1.76, 0.17, 0.14, 0.035, 0, -0.25, -1.92); b.rbox(M.dark, 1.72, 0.13, 0.12, 0.03, 0, -0.27, 1.92);
  b.cylX(M.dark, 0.075, 0.42, 0, -0.1, -1.95, 10);
  // windscreen: frame, two panes, wipers
  const wz = (y) => -0.55 + (y - 0.38) * 0.2;
  for (const s of [-1, 0, 1]) b.rod(M.plate, [s * 0.68, 0.36, wz(0.36)], [s * 0.68, 0.9, wz(0.9)], s ? 0.028 : 0.018, 6);
  b.rod(M.plate, [-0.7, 0.9, wz(0.9)], [0.7, 0.9, wz(0.9)], 0.028, 6); b.rod(M.plate, [-0.7, 0.4, wz(0.4)], [0.7, 0.4, wz(0.4)], 0.028, 6);
  b.box(M.glass, 1.34, 0.48, 0.01, 0, 0.65, wz(0.65), 0.2);
  // dashboard: shelf, instruments, wheel, levers, seats
  b.profile(M.dark, [[-0.56, 0.02], [-0.56, 0.4], [-0.38, 0.4], [-0.31, 0.2], [-0.4, 0.02]], 1.36, 0.02);
  b.sign(M, 'dial', 0.12, 0.12, -0.47, 0.31, -0.318, -0.33, 0, 0, true); b.sign(M, 'rpm', 0.12, 0.12, -0.33, 0.31, -0.318, -0.33, 0, 0, true);
  b.sign(M, 'warn', 0.14, 0.09, -0.14, 0.31, -0.318, -0.33); b.sign(M, 'map', 0.2, 0.15, 0.16, 0.305, -0.318, -0.33);
  b.torus(M.dark, 0.17, 0.016, -0.4, 0.45, -0.17, -0.45); b.rod(M.dark, [-0.4, 0.45, -0.17], [-0.4, 0.26, -0.36], 0.022, 6);
  for (const r of [0.5, 2.6, 4.7]) b.rod(M.dark, [-0.4, 0.45, -0.17], [-0.4 + Math.cos(r) * 0.16, 0.45 + Math.sin(r) * 0.144, -0.17 - Math.sin(r) * 0.07], 0.012, 5);
  b.rbox(M.dark, 0.2, 0.16, 0.9, 0.04, 0, -0.18, 0.1); b.rod(M.dark, [0.0, -0.12, -0.05], [-0.03, 0.2, 0.0], 0.012, 5); b.sphere(M.dark, 0.028, -0.03, 0.21, 0.0, 1, 1, 1, 6);
  b.seat(M, -0.4, 0.13, 0.26); b.seat(M, 0.4, 0.13, 0.26);
  // roll cage
  for (const s of [-1, 1]) b.rods(M.dark, [[s * 0.74, 0.28, 0.72], [s * 0.72, 1.12, 0.72], [s * 0.72, 1.12, 1.5], [s * 0.74, 0.3, 1.74]], 0.03, low ? 5 : 8);
  b.rod(M.dark, [-0.73, 1.12, 0.72], [0.73, 1.12, 0.72], 0.03, 8); b.rod(M.dark, [-0.73, 1.12, 1.5], [0.73, 1.12, 1.5], 0.03, 8); b.rod(M.dark, [-0.7, 0.34, 0.72], [0.7, 1.1, 0.72], 0.02, 6);
  // load: radio with whip aerial, crates, jerry cans, tools, rolled tarpaulin
  b.rbox(M.plate, 0.42, 0.3, 0.3, 0.03, 0.42, 0.06, 1.0); b.sign(M, 'keys', 0.3, 0.2, 0.42, 0.08, 1.151); b.rod(M.dark, [0.66, 0.3, 1.6], [0.7, 1.95, 1.78], 0.009, 4);
  b.rbox(M.plate, 0.6, 0.3, 0.44, 0.03, -0.3, 0.06, 1.35);
  for (const s of [0, 1]) { b.rbox(M.plate, 0.17, 0.42, 0.3, 0.035, 0.28 + s * 0.21, 0.12, 1.5); b.box(M.dark, 0.03, 0.04, 0.2, 0.28 + s * 0.21, 0.35, 1.5); }
  b.cylX(M.canvas, 0.1, 1.3, 0, 0.42, 1.62, low ? 7 : 10);
  if (!low) {
    for (const s of [-1, 1]) {
      b.rod(M.dark, [s * 0.7, 0.72, -0.5], [s * 0.95, 0.76, -0.46], 0.012, 5); b.rbox(M.dark, 0.13, 0.17, 0.03, 0.01, s * 0.99, 0.77, -0.46);   // mirrors
      b.box(M.dark, 0.02, 0.05, 0.09, s * 0.69, 0.3, -1.15); b.rod(M.dark, [s * 0.34 - 0.16, 0.42, wz(0.42) - 0.02], [s * 0.34 + 0.12, 0.62, wz(0.62) - 0.02], 0.007, 4);
      b.box(M.canvas, 0.012, 0.03, 0.88, s * 0.9, 0.2, -0.06);                                                                                 // door strap
    }
    b.rod(M.canvas, [0.925, 0.16, 0.6], [0.925, 0.16, 1.6], 0.017, 5); b.rbox(M.dark, 0.02, 0.17, 0.22, 0.01, 0.925, 0.16, 0.62);              // shovel
    for (let i = 0; i < 5; i++) b.box(M.dark, 0.5, 0.012, 0.03, 0, 0.35 + i * 0.0065, -1.1 + i * 0.08, 0.08);                                   // bonnet louvres
  }
  b.cylZ(M.dark, 0.032, 0.032, 0.5, 0.6, -0.34, 1.68, 7);
  // team markings
  b.box(ts, 0.3, 0.01, 0.32, 0, 0.334, -1.4, 0.08);
  for (const s of [-1, 1]) b.box(ts, 0.012, 0.15, 0.62, s * 0.915, 0.2, 1.2);
  b.box(ts, 0.4, 0.12, 0.012, -0.42, 0.12, 1.836);
  b.build(body);

  const spare = buildWheel(M, false);      // on the tailgate
  spare.position.set(0.16, 0.22, 1.96); spare.rotation.y = -Math.PI / 2; spare.scale.setScalar(0.9);
  body.add(spare);
  const driver = crewFigure(M, team, 'drive', low);
  driver.position.set(-0.4, 0.0, 0.28);
  body.add(driver);
  root.add(body);
  const wheels = addWheels(root, M, MOUNTS, !low);
  return { root, body, wheels, driver, materials: M, team: ts };
}

/** Darken everything for the burnt wreck. */
export function charModel(model) {
  const M = model.materials;
  model.root.traverse((o) => {
    if (o.isMesh && o.material !== M.rubber && o.material !== M.glass) o.material = M.char;
  });
}
