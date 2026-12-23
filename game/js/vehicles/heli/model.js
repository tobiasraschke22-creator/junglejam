// Procedural attack helicopter (low poly, merged per material). Hull-local frame: -Z forward, +X right, origin = hull centre.
// Parts: belly tub + cabin shell with glass, open right door with a swivelling door gun, tail boom with spinning tail rotor,
// main rotor (blades + soft disc), skids, stub wings with rocket pods, chin cannon, pilot and gunner silhouettes.
import * as THREE from 'three';
import { VehicleBuilder } from '../vehicle-kit.js';
import { crewFigure } from '../crew.js';
import { materials } from '../jeep-model.js';
import { SEAT, DOOR } from './consts.js';
import { noSnow } from '../../world/snow-cover.js';

export const ROTOR_POS = new THREE.Vector3(0, 1.95, 0.6);
export const ROTOR_R = 4.3;
export const TAIL_POS = new THREE.Vector3(0.17, 0.95, 5.85);

/** Returns { root, glass, frame, rotor, disc, tailRotor, doorYaw, doorPitch, doorMuzzle, driver, gunner, materials }. */
export function buildHeli(env, team, quality) {
  const M = materials(env, quality), low = quality === 'low', ts = M.team[team];
  const root = new THREE.Group(), hb = new VehicleBuilder(low), fb = new VehicleBuilder(low);
  // own, lighter glass (the shared one would be a haze over the whole view); heli.js hides it in the cockpit view
  const glass = noSnow(M.glass.clone()); glass.opacity = 0.24; glass.envMapIntensity = 0.5; glass.depthWrite = false;

  // ---------------------------------------------------------------- fuselage: rounded tub, side walls, roof with twin engines, tail
  hb.loft(M.paint, [[-3.05, -0.3, -0.1, 0.12, 2.5], [-2.85, -0.46, 0.03, 0.42, 2.8], [-2.4, -0.57, 0.12, 0.7, 3.2], [-1.6, -0.62, 0.14, 0.86, 4], [1.6, -0.62, 0.14, 0.88, 4], [2.5, -0.42, 0.3, 0.7, 3.4], [3.2, 0.1, 0.62, 0.42, 2.6]]);
  hb.loft(M.paint, [[1.75, 0.0, 1.06, 0.86, 5], [2.3, 0.06, 1.05, 0.76, 4], [3.1, 0.3, 0.98, 0.42, 2.6], [4.4, 0.48, 0.9, 0.23, 2.2], [6.0, 0.62, 0.88, 0.13, 2]]);   // rear cabin -> boom
  hb.loft(M.paint, [[-1.62, 0.99, 1.03, 0.7, 5], [-1.3, 0.97, 1.1, 0.84, 5], [1.9, 0.97, 1.14, 0.88, 5], [2.4, 0.95, 1.08, 0.7, 4]]);                                 // roof
  hb.loft(M.paint, [[-0.35, 1.05, 1.2, 0.3, 3], [0.1, 1.02, 1.6, 0.56, 3.5], [1.3, 1.02, 1.6, 0.6, 3.5], [2.6, 0.95, 1.12, 0.3, 2.6]]);                               // gearbox fairing
  for (const s of [-1, 1]) {
    hb.loft(M.paint, [[-0.2, 1.1, 1.5, 0.17, 2.4, s * 0.62], [0.3, 1.06, 1.54, 0.22, 2.6, s * 0.62], [1.6, 1.08, 1.5, 0.2, 2.4, s * 0.62]], { seg: low ? 8 : 12 });      // engines
    hb.cylZ(M.dark, 0.145, 0.15, 0.04, s * 0.62, 1.3, -0.205, 12); hb.cylZ(M.dark, 0.12, 0.17, 0.5, s * 0.68, 1.3, 1.75, 10, 0, s * 0.35);                               // intake, exhaust
    hb.wing(M.paint, [s * 0.1, 0.72, 5.0, 5.55, 0.07], [s * 1.0, 0.72, 5.15, 5.5, 0.03]); hb.wing(M.paint, [s * 1.0, 0.5, 5.12, 5.55, 0.04], [s * 1.0, 1.05, 5.25, 5.6, 0.02], true);   // tail plane with end plates
    hb.box(ts, 0.012, 0.16, 0.7, s * 0.245, 0.7, 4.2);
    // skids
    hb.rods(M.dark, [[s * 0.92, -0.72, -1.95], [s * 0.92, -0.93, -1.65], [s * 0.92, -0.95, 1.45]], 0.045, 7);
    for (const z of [-0.95, 0.85]) hb.rods(M.dark, [[s * 0.92, -0.95, z], [s * 0.8, -0.72, z], [s * 0.4, -0.58, z]], 0.035, 6);
    // stub wing with a rocket pod and an anti-tank missile rail
    hb.wing(M.paint, [s * 0.75, 0.1, -0.25, 0.5, 0.12], [s * 1.85, 0.02, -0.1, 0.4, 0.07]); hb.box(M.dark, 0.06, 0.12, 0.5, s * 1.55, 0.0, 0.0);
    hb.loft(M.plate, [[-0.76, -0.28, 0.08, 0.18, 2, s * 1.55], [0.35, -0.28, 0.08, 0.18, 2, s * 1.55], [0.6, -0.18, -0.02, 0.08, 2, s * 1.55]], { seg: 10 });
    for (let i = 0; i < 7; i++) { const a = i * 1.047, r = i < 6 ? 0.105 : 0; hb.cylZ(M.dark, 0.04, 0.04, 0.02, s * 1.55 + Math.cos(a) * r, -0.1 + Math.sin(a) * r, -0.765, 6); }
    hb.sign(M, s < 0 ? 'tail' : 'keys', 0.05, 0.05, s * 1.86, 0.02, -0.02, 0, s * Math.PI / 2);                                                                          // position lights
  }
  hb.box(M.paint, 0.06, 0.88, 1.75, -0.85, 0.56, 1.0); hb.box(M.paint, 0.06, 0.88, 0.78, 0.85, 0.56, 1.5); hb.box(M.canvas, 1.66, 0.88, 0.05, 0, 0.56, 1.8);             // walls, quilted bulkhead
  hb.box(M.dark, 0.05, 0.05, 1.5, 0.86, 1.0, 0.35); hb.box(M.dark, 0.05, 0.04, 1.6, 0.87, 0.15, 0.35); for (const z of [-0.42, 0.12]) hb.rod(M.paint, [-0.85, 0.14, z], [-0.84, 1.0, z], 0.035, 6);   // door rails, left posts
  hb.wing(M.paint, [0, 0.7, 5.1, 6.05, 0.12], [0, 1.95, 5.75, 6.3, 0.05], true); hb.wing(M.paint, [0, 0.66, 5.4, 6.0, 0.08], [0, 0.15, 5.8, 6.1, 0.04], true);            // fin
  hb.box(ts, 0.14, 0.3, 0.42, 0, 1.45, 5.92); hb.box(ts, 0.7, 0.012, 0.7, 0, 1.128, -0.85); hb.box(ts, 0.012, 0.22, 0.9, -0.886, 0.5, 1.05);
  hb.cylY(M.dark, 0.09, 0.14, 0.42, ROTOR_POS.x, 1.75, ROTOR_POS.z, 10); hb.rod(M.dark, [0.35, 1.12, -1.1], [0.35, 1.5, -1.0], 0.008, 4);

  // ---------------------------------------------------------------- cockpit: hooded instrument panel, screens, consoles, controls, seats
  hb.profile(M.dark, [[-2.28, 0.05], [-2.2, 0.36], [-2.02, 0.45], [-1.9, 0.43], [-1.95, 0.39], [-1.86, 0.12], [-1.86, 0.05]], 1.3, 0.012);
  const pz = -1.892, pr = -0.32;
  hb.sign(M, 'horizon', 0.19, 0.17, -0.47, 0.28, pz, pr); hb.sign(M, 'map', 0.19, 0.17, -0.25, 0.28, pz, pr); hb.sign(M, 'warn', 0.14, 0.1, -0.06, 0.32, pz + 0.004, pr); hb.sign(M, 'map', 0.19, 0.17, 0.32, 0.28, pz, pr);
  hb.sign(M, 'dial', 0.09, 0.09, 0.1, 0.33, pz + 0.006, pr, 0, 0, true); hb.sign(M, 'rpm', 0.09, 0.09, 0.1, 0.23, pz + 0.018, pr, 0, 0, true); hb.sign(M, 'rpm', 0.08, 0.08, -0.06, 0.21, pz + 0.02, pr, 0, 0, true); hb.sign(M, 'keys', 0.13, 0.12, 0.51, 0.28, pz, pr);
  hb.rbox(M.dark, 0.24, 0.16, 0.9, 0.02, 0, 0.2, -1.38); hb.sign(M, 'keys', 0.2, 0.3, 0, 0.283, -1.55, -Math.PI / 2); hb.sign(M, 'warn', 0.2, 0.16, 0, 0.283, -1.28, -Math.PI / 2);
  hb.rbox(M.dark, 0.36, 0.05, 0.42, 0.02, 0, 0.955, -1.4); hb.sign(M, 'keys', 0.32, 0.34, 0, 0.928, -1.4, Math.PI / 2);                                                   // overhead panel
  for (const x of [SEAT.pilot[0], 0.4]) {
    hb.rods(M.dark, [[x, 0.14, -1.62], [x, 0.36, -1.58], [x, 0.44, -1.63]], 0.016, 6); hb.rbox(M.dark, 0.045, 0.1, 0.045, 0.01, x, 0.47, -1.635, 0.3);                    // cyclic
    for (const k of [-0.11, 0.11]) hb.box(M.dark, 0.09, 0.12, 0.02, x + k, 0.22, -1.84, -0.4);
    if (x < 0) { hb.seat(M, x, 0.32, -1.13, 0.44); hb.rod(M.dark, [x - 0.27, 0.2, -1.0], [x - 0.27, 0.42, -1.35], 0.016, 6); hb.cylZ(M.dark, 0.026, 0.026, 0.12, x - 0.27, 0.44, -1.4, 7, 0.5); }
  }
  hb.seat(M, SEAT.gunner[0], 0.32, SEAT.gunner[2], 0.44); hb.box(M.dark, 1.6, 0.02, 3.6, 0, 0.145, -0.1); hb.rbox(M.plate, 0.5, 0.3, 0.34, 0.03, -0.5, 0.31, 0.9); hb.rbox(M.canvas, 0.6, 0.3, 0.4, 0.05, 0.3, 0.3, 1.5);

  // ---------------------------------------------------------------- glazing: slanted windscreen halves, chin, doors. Frames hidden in the cockpit view
  const fr = (a, b, r = 0.03) => fb.rod(M.paint, a, b, r, 6);
  for (const s of [-1, 1]) {
    quad(hb, glass, [0, 0.11, -2.5], [s * 0.72, 0.11, -2.28], [s * 0.7, 1.0, -1.55], [0, 1.02, -1.62]);
    quad(hb, glass, [s * 0.72, 0.11, -2.28], [s * 0.85, 0.12, -1.5], [s * 0.83, 1.0, -1.3], [s * 0.7, 1.0, -1.55]);
    quad(hb, glass, [s * 0.85, 0.12, -1.5], [s * 0.86, 0.12, -0.42], [s * 0.84, 1.0, -0.42], [s * 0.83, 1.0, -1.3]);
    fr([s * 0.72, 0.11, -2.28], [s * 0.7, 1.0, -1.55]); fr([s * 0.85, 0.12, -1.5], [s * 0.83, 1.0, -1.3]); fr([s * 0.86, 0.12, -0.42], [s * 0.84, 1.0, -0.42], 0.035); fr([0, 0.11, -2.5], [s * 0.72, 0.11, -2.28]); fr([s * 0.72, 0.11, -2.28], [s * 0.85, 0.12, -1.5]);
  }
  fr([0, 0.11, -2.5], [0, 1.02, -1.62], 0.025);
  // chin turret with the cannon, sight ball, landing lamp
  hb.sphere(M.plate, 0.2, 0, -0.52, -2.15, 1, 0.8, 1, 10); hb.rbox(M.dark, 0.16, 0.16, 0.5, 0.03, 0, -0.55, -2.3); hb.cylZ(M.dark, 0.03, 0.04, 0.95, 0, -0.5, -2.85, 8); hb.cylZ(M.dark, 0.05, 0.05, 0.12, 0, -0.5, -3.28, 8);
  hb.sphere(M.plate, 0.13, 0, -0.12, -3.02, 1, 1, 1, 10); hb.sign(M, 'horizon', 0.1, 0.1, 0, -0.12, -3.155, 0, Math.PI, 0, true); hb.lampAt(M, 'head', 0.07, 0.34, -0.3, -2.82); hb.lampAt(M, 'head', 0.07, -0.34, -0.3, -2.82);
  hb.cylY(M.dark, 0.035, 0.05, 0.3, DOOR.pivot[0], 0.14, DOOR.pivot[2], 7);
  hb.build(root);
  const frame = new THREE.Group();
  fb.build(frame); root.add(frame);

  // ---------------------------------------------------------------- main rotor: hub, grips, four tapered blades; soft disc at speed
  const rotor = new THREE.Group(), rb = new VehicleBuilder(low);
  rotor.position.copy(ROTOR_POS);
  rb.cylY(M.dark, 0.13, 0.2, 0.16, 0, 0, 0, 10); rb.cylY(M.dark, 0.07, 0.1, 0.12, 0, 0.13, 0, 8);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), at = (r, k, y) => [c * r - sn * k, y, sn * r + c * k];
    rb.rod(M.dark, at(0.1, 0, 0.02), at(0.75, 0, 0.04), 0.055, 6); rb.rod(M.dark, at(0.16, 0.12, -0.1), at(0.6, 0.12, 0.02), 0.014, 4);
    rb.box(M.dark, ROTOR_R - 0.7, 0.03, 0.27, c * (ROTOR_R + 0.7) / 2, 0.045, sn * (ROTOR_R + 0.7) / 2, 0.06, -a);
  }
  rb.build(rotor);
  const discMat = new THREE.MeshBasicMaterial({ color: 0xcfd5d0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(ROTOR_R, 24).rotateX(-Math.PI / 2), discMat);
  disc.frustumCulled = false; disc.renderOrder = 2; disc.visible = false;
  rotor.add(disc);
  root.add(rotor);

  const tailRotor = new THREE.Group(), tb = new VehicleBuilder(low);
  tailRotor.position.copy(TAIL_POS);
  tb.cylX(M.dark, 0.08, 0.14, -0.03, 0, 0, 8);
  tb.box(M.dark, 0.025, 1.36, 0.13, 0, 0, 0); tb.box(M.dark, 0.025, 0.13, 1.36, 0, 0, 0);
  tb.build(tailRotor);
  root.add(tailRotor);

  // ---------------------------------------------------------------- door gun (swivels in yaw, then pitch)
  const doorYaw = new THREE.Group(), doorPitch = new THREE.Group(), gb = new VehicleBuilder(low);
  doorYaw.position.set(DOOR.pivot[0], DOOR.pivot[1], DOOR.pivot[2]);
  gb.rbox(M.dark, 0.1, 0.13, 0.5, 0.02, 0, 0, -0.06); gb.cylZ(M.dark, 0.022, 0.026, 0.75, 0, 0.01, -0.68, 8); gb.cylZ(M.dark, 0.034, 0.034, 0.12, 0, 0.01, -1.06, 8); gb.cylZ(M.dark, 0.04, 0.04, 0.3, 0, 0.01, -0.42, 8);
  gb.rbox(M.plate, 0.13, 0.18, 0.24, 0.02, 0.13, -0.08, -0.04); gb.box(M.dark, 0.012, 0.05, 0.02, 0, 0.09, -0.26);
  for (const s of [-1, 1]) gb.rod(M.dark, [s * 0.05, -0.05, 0.24], [s * 0.05, 0.06, 0.26], 0.014, 5);
  gb.build(doorPitch);
  const doorMuzzle = new THREE.Object3D(); doorMuzzle.position.set(0, 0, -DOOR.len); doorPitch.add(doorMuzzle);
  doorYaw.add(doorPitch);
  root.add(doorYaw);

  const crew = (pos, pose) => { const g = crewFigure(M, team, pose, low); g.position.set(pos[0], pos[1] - 0.1, pos[2]); root.add(g); return g; };
  const driver = crew(SEAT.pilot, 'stick'), gunner = crew(SEAT.gunner, 'sit');
  if (!low) root.traverse((o) => { if (o.isMesh && o.material !== glass && o !== disc) o.castShadow = true; });
  return { root, glass, frame, rotor, disc, tailRotor, doorYaw, doorPitch, doorMuzzle, driver, gunner, materials: M, team: ts };
}

/** One glass pane from four corners. */
function quad(b, mat, p, q, r, s) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...p, ...q, ...r, ...p, ...r, ...s], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2));
  g.computeVertexNormals();
  b._add(g, mat, 0, 0, 0);
}
