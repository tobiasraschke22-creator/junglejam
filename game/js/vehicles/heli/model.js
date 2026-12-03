// Procedural attack helicopter (low poly, merged per material). Hull-local frame: -Z forward, +X right, origin = hull centre.
// Parts: belly tub + cabin shell with glass, open right door with a swivelling door gun, tail boom with spinning tail rotor,
// main rotor (blades + soft disc), skids, stub wings with rocket pods, chin cannon, pilot and gunner silhouettes.
import * as THREE from 'three';
import { ModelBuilder, SOFT } from '../../weapons/modelkit.js';
import { materials } from '../jeep-model.js';
import { SEAT, DOOR } from './consts.js';

export const ROTOR_POS = new THREE.Vector3(0, 1.95, 0.6);
export const ROTOR_R = 4.3;
export const TAIL_POS = new THREE.Vector3(0.17, 0.95, 5.85);

function figure(M, ts, pos) {
  const g = new THREE.Group();
  const b = new ModelBuilder();
  b.rbox(M.canvas, 0.4, 0.5, 0.28, 0.07, 0, 0.28, 0);
  b.sphere(M.skin, 0.1, 0, 0.64, 0, 1, 1.1, 1, 10);
  b.sphere(ts, 0.125, 0, 0.68, 0, 1, 0.75, 1.05, 10);
  b.build(g);
  g.position.set(pos[0], pos[1], pos[2]);
  g.visible = false;
  return g;
}

/** Returns { root, glass, frame, rotor, disc, tailRotor, doorYaw, doorPitch, doorMuzzle, driver, gunner, materials }. */
export function buildHeli(env, team, quality) {
  const M = materials(env, quality), low = quality === 'low';
  const ts = M.team[team];
  const root = new THREE.Group();
  const hb = new ModelBuilder(low ? {} : SOFT), fb = new ModelBuilder(low ? {} : SOFT);
  // own, lighter glass (the shared jeep glass is dark + strongly reflective: a haze over the whole view); heli.js hides it in the cockpit view
  const glass = M.glass.clone(); glass.opacity = 0.18; glass.envMapIntensity = 0.35; glass.depthWrite = false;

  // ---------------------------------------------------------------- body
  hb.profile(M.paint, [[-2.45, -0.5], [-2.75, -0.1], [-2.3, 0.14], [1.5, 0.14], [2.0, -0.05], [1.9, -0.4], [-1.4, -0.58]], 1.7, 0.05);  // belly tub
  hb.rbox(M.paint, 1.7, 0.08, 3.9, 0.02, 0, 1.0, 0.05);                                         // cabin ceiling
  hb.rbox(M.paint, 1.35, 0.5, 2.3, 0.12, 0, 1.28, 0.75);                                        // engine cowling
  hb.cylY(M.dark, 0.1, 0.14, 0.45, ROTOR_POS.x, 1.72, ROTOR_POS.z, 8);                          // rotor mast
  hb.rbox(M.paint, 0.08, 0.86, 3.0, 0.02, -0.83, 0.57, 0.5);                                    // left wall
  hb.rbox(M.paint, 0.08, 0.86, 1.1, 0.02, 0.83, 0.57, 1.45);                                    // right wall behind the open door
  hb.rbox(M.paint, 1.7, 0.86, 0.08, 0.02, 0, 0.57, 2.0);                                        // rear bulkhead
  hb.box(glass, 1.5, 1.17, 0.03, 0, 0.57, -2.15, 0.75, 0, 0);                                 // windscreen
  for (const s of [-1, 1]) {
    hb.box(glass, 0.03, 0.82, 1.4, s * 0.84, 0.57, -1.3);                                     // side panes
    fb.box(M.dark, 0.07, 0.86, 0.07, s * 0.8, 0.57, -2.1);                                      // corner pillars (outside view only)
  }
  hb.rbox(M.dark, 1.4, 0.22, 0.45, 0.04, 0, 0.26, -1.98);                                       // instrument console
  for (let i = 0; i < 4; i++) hb.box(M.lamp, 0.1, 0.02, 0.08, -0.5 + i * 0.33, 0.375, -1.93);
  for (const sx of [SEAT.pilot[0], SEAT.gunner[0]]) {                                            // seats
    const z = sx === SEAT.pilot[0] ? SEAT.pilot[2] : SEAT.gunner[2];
    hb.rbox(M.dark, 0.5, 0.1, 0.55, 0.03, sx, 0.2, z);
    hb.rbox(M.dark, 0.5, 0.5, 0.1, 0.03, sx, 0.45, z + 0.32);
  }
  hb.cylY(M.dark, 0.02, 0.025, 0.35, SEAT.pilot[0], 0.3, -1.6, 6);                              // stick
  hb.rbox(ts, 0.9, 0.012, 1.0, 0.004, 0, 1.045, -0.7);                                           // roof recognition panel
  hb.box(ts, 0.02, 0.2, 1.2, -0.88, 0.5, 0.9);                                                   // team stripe on the cabin
  // tail
  hb.cylZ(M.paint, 0.24, 0.1, 4.2, 0, 0.62, 4.0, 8);                                            // boom
  hb.rbox(M.paint, 0.06, 1.1, 0.9, 0.02, 0, 1.15, 5.65);                                        // fin
  hb.rbox(M.paint, 1.5, 0.05, 0.5, 0.01, 0, 0.7, 5.4);                                          // stabiliser
  hb.box(ts, 0.02, 0.18, 1.0, 0.2, 0.64, 3.9); hb.box(ts, 0.02, 0.18, 1.0, -0.2, 0.64, 3.9);
  // running gear
  for (const s of [-1, 1]) {
    hb.cylZ(M.dark, 0.06, 0.06, 3.2, s * 0.85, -0.98, -0.1, 6);                                 // skid
    hb.cylY(M.dark, 0.04, 0.04, 0.45, s * 0.85, -0.76, -1.0, 5);
    hb.cylY(M.dark, 0.04, 0.04, 0.45, s * 0.85, -0.76, 0.8, 5);
    // stub wing + rocket pod
    hb.rbox(M.paint, 0.9, 0.07, 0.55, 0.02, s * 1.3, 0.05, 0.1);
    hb.cylZ(M.dark, 0.17, 0.17, 1.2, s * 1.55, -0.1, -0.15, 8);
    hb.cylZ(M.char, 0.15, 0.15, 0.02, s * 1.55, -0.1, -0.76, 8);
  }
  // chin cannon
  hb.rbox(M.dark, 0.3, 0.25, 0.5, 0.05, 0, -0.55, -2.1);
  hb.cylZ(M.dark, 0.045, 0.05, 1.2, 0, -0.5, -2.7, 7);
  hb.sphere(M.lamp, 0.07, 0, -0.3, -2.7, 1, 1, 0.7, 8);                                          // nose lamp
  hb.cylY(M.dark, 0.04, 0.05, 0.3, DOOR.pivot[0], 0.1, DOOR.pivot[2], 6);                      // door gun pedestal
  hb.build(root);
  const frame = new THREE.Group();   // windscreen frame: hidden in the cockpit view (it showed up as a black bar next to the pilot's eye)
  fb.build(frame); root.add(frame);

  // ---------------------------------------------------------------- main rotor
  const rotor = new THREE.Group();
  rotor.position.copy(ROTOR_POS);
  const rb = new ModelBuilder();
  rb.cylY(M.dark, 0.18, 0.18, 0.12, 0, 0, 0, 8);
  rb.rbox(M.dark, ROTOR_R * 2, 0.03, 0.28, 0.01, 0, 0.04, 0);
  rb.rbox(M.dark, ROTOR_R * 2, 0.03, 0.28, 0.01, 0, 0.04, 0, 0, Math.PI / 2, 0);
  rb.build(rotor);
  const discMat = new THREE.MeshBasicMaterial({ color: 0xcfd5d0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(ROTOR_R, 24).rotateX(-Math.PI / 2), discMat);
  disc.frustumCulled = false; disc.renderOrder = 2; disc.visible = false;
  rotor.add(disc);
  root.add(rotor);

  const tailRotor = new THREE.Group();
  tailRotor.position.copy(TAIL_POS);
  const tb = new ModelBuilder();
  tb.box(M.dark, 0.03, 1.3, 0.12, 0, 0, 0); tb.box(M.dark, 0.03, 0.12, 1.3, 0, 0, 0);
  tb.build(tailRotor);
  root.add(tailRotor);

  // ---------------------------------------------------------------- door gun (swivels in yaw, then pitch)
  const doorYaw = new THREE.Group();
  doorYaw.position.set(DOOR.pivot[0], DOOR.pivot[1], DOOR.pivot[2]);
  const doorPitch = new THREE.Group();
  const gb = new ModelBuilder();
  gb.rbox(M.dark, 0.14, 0.16, 0.4, 0.03, 0, 0, -0.1);
  gb.cylZ(M.dark, 0.03, 0.035, 0.9, 0, 0, -0.65, 7);
  gb.rbox(M.canvas, 0.12, 0.12, 0.16, 0.02, 0.12, -0.08, 0.02);                                  // ammo box
  gb.build(doorPitch);
  const doorMuzzle = new THREE.Object3D(); doorMuzzle.position.set(0, 0, -DOOR.len); doorPitch.add(doorMuzzle);
  doorYaw.add(doorPitch);
  root.add(doorYaw);

  // ---------------------------------------------------------------- crew silhouettes
  const driver = figure(M, ts, SEAT.pilot);
  const gunner = figure(M, ts, SEAT.gunner);
  root.add(driver, gunner);

  if (!low) root.traverse((o) => { if (o.isMesh && o.material !== glass && o !== disc) o.castShadow = true; });
  return { root, glass, frame, rotor, disc, tailRotor, doorYaw, doorPitch, doorMuzzle, driver, gunner, materials: M, team: ts };
}
