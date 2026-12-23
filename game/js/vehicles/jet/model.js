// Procedural fighter jet (low poly, merged per material). Hull-local frame: -Z forward, +X right, +Y up, origin = hull centre.
// Parts: lathe fuselage with nose cone and canopy, swept wings and tailplane (extruded planforms), twin fins, air intakes, nozzle with an
// afterburner cone, retractable gear (own group), four under-wing missiles (hidden one by one when fired), pilot silhouette.
import * as THREE from 'three';
import { VehicleBuilder } from '../vehicle-kit.js';
import { crewFigure } from '../crew.js';
import { materials } from '../jeep-model.js';
import { SEAT, PYLONS } from './consts.js';
import { noSnow } from '../../world/snow-cover.js';

/** Returns { root, body, glass, burner, gear, missiles[4], driver, materials, team }. */
export function buildJet(env, team, quality) {
  const M = materials(env, quality), low = quality === 'low', ts = M.team[team];
  const root = new THREE.Group(), body = new THREE.Group(), hb = new VehicleBuilder(low);
  root.add(body);
  const glass = noSnow(M.glass.clone()); glass.opacity = 0.3; glass.color.set(0x6b7a5a); glass.depthWrite = false;

  // ---------------------------------------------------------------- fuselage: radome, forebody with a flat cockpit sill, box body, spine
  hb.loft(M.dark, [[-8.45, -0.12, -0.08, 0.02], [-8.0, -0.28, 0.08, 0.17], [-7.2, -0.44, 0.26, 0.36]], { caps: false });
  hb.loft(M.air, [[-7.2, -0.44, 0.26, 0.36, 2], [-6.2, -0.58, 0.45, 0.52, 2.1], [-5.1, -0.66, 0.6, 0.64, 2.3], [-4.7, -0.68, 0.6, 0.68, 2.8], [-2.2, -0.74, 0.62, 0.8, 3], [-1.7, -0.75, 1.02, 0.84, 2.3], [0, -0.78, 1.05, 0.98, 2.6], [3.0, -0.76, 0.98, 1.02, 2.8], [5.4, -0.66, 0.78, 0.86, 2.4], [6.9, -0.58, 0.6, 0.62, 2]], { seg: low ? 12 : 20 });
  hb.rod(M.dark, [0, -0.1, -8.4], [0, -0.1, -9.1], 0.02, 5);                                                                             // pitot
  for (const s of [-1, 1]) {
    hb.loft(M.air, [[-2.6, -0.62, 0.42, 0.3, 6, s * 1.18], [-1.4, -0.66, 0.46, 0.38, 5, s * 1.14], [2.6, -0.62, 0.5, 0.42, 4, s * 0.98], [5.6, -0.4, 0.3, 0.2, 3, s * 0.8]], { seg: low ? 8 : 16 });   // intake trunks
    hb.rbox(M.dark, 0.5, 0.9, 0.05, 0.02, s * 1.18, -0.1, -2.6); hb.box(M.air, 0.03, 1.1, 0.7, s * 0.86, -0.1, -2.75);                          // intake mouth, splitter plate
    hb.wing(M.air, [s * 0.75, 0.36, -4.4, -1.2, 0.05], [s * 1.35, 0.3, -1.9, -1.0, 0.05]);                                                  // strake
    hb.wing(M.air, [s * 1.05, -0.08, -1.5, 3.9, 0.3], [s * 5.0, -0.2, 2.3, 3.85, 0.1]); hb.box(ts, 0.1, 0.07, 1.6, s * 5.02, -0.2, 3.05);      // wing, tip rail in team colour
    hb.box(M.dark, 2.0, 0.012, 0.03, s * 2.4, 0.005, 3.2, 0, 0, -s * 0.055); hb.box(ts, 0.9, 0.012, 0.5, s * 3.3, 0.02, 2.35, -0.07, 0, -s * 0.05);   // flap seam, team field on the wing
    hb.wing(M.air, [s * 0.75, 0.05, 5.2, 7.4, 0.16], [s * 3.2, 0.02, 6.7, 7.7, 0.05]);                                                     // tailplane
    hb.wing(M.air, [s * 0.85, 0.45, 3.4, 6.7, 0.18], [s * 1.35, 3.3, 5.9, 7.2, 0.06], true); hb.wing(ts, [s * 1.3, 2.72, 5.44, 7.1, 0.095], [s * 1.36, 3.02, 5.68, 7.15, 0.09], true);   // canted fin with band
    hb.sign(M, s < 0 ? 'tail' : 'keys', 0.12, 0.06, s * 5.08, -0.2, 2.5, 0, s * Math.PI / 2); hb.box(ts, 0.012, 0.18, 1.1, s * 1.405, 0.0, 0.6);
    hb.rbox(M.dark, 0.02, 0.1, 0.8, 0.01, s * 0.66, 0.2, -5.0);                                                                            // cannon trough
  }
  hb.rbox(M.air, 0.4, 0.16, 5.4, 0.05, 0, 1.0, 1.9); hb.rod(M.dark, [0, 1.05, 0.2], [0, 1.35, 0.45], 0.02, 4);                              // spine, aerial
  hb.box(M.dark, 0.6, 0.02, 1.1, 0, 1.0, -0.6);
  // nozzle: petals and dark inside
  hb.lathe(M.dark, [[0.36, 7.0], [0.62, 6.8], [0.66, 7.3], [0.5, 8.1], [0.44, 8.1], [0.36, 7.0]], low ? 10 : 18); hb.cylZ(M.dark, 0.38, 0.38, 0.04, 0, 0, 7.05, 12);
  if (!low) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; hb.box(M.dark, 0.03, 0.03, 0.8, Math.cos(a) * 0.595, Math.sin(a) * 0.595, 7.7, Math.sin(a) * 0.2, -Math.cos(a) * 0.2); }

  // ---------------------------------------------------------------- cockpit: sills, hooded panel with screens, head-up display, ejection seat
  for (const s of [-1, 1]) { hb.rbox(M.dark, 0.16, 0.14, 2.3, 0.02, s * 0.45, 0.64, -3.4); hb.sign(M, 'keys', 0.13, 0.5, s * 0.45, 0.714, -3.75, -Math.PI / 2); hb.rod(M.air, [s * 0.56, 0.64, -4.75], [s * 0.6, 0.66, -2.1], 0.035, 6); }
  hb.profile(M.dark, [[-4.85, 0.5], [-4.7, 0.76], [-4.32, 0.86], [-4.2, 0.85], [-4.24, 0.81], [-4.18, 0.5]], 0.84, 0.01);
  hb.sign(M, 'horizon', 0.2, 0.17, 0, 0.71, -4.2, -0.18); hb.sign(M, 'map', 0.2, 0.17, -0.25, 0.71, -4.2, -0.18); hb.sign(M, 'warn', 0.2, 0.17, 0.25, 0.71, -4.2, -0.18);
  hb.rbox(M.dark, 0.2, 0.06, 0.16, 0.01, 0, 0.87, -4.36);                                                                                 // head-up display: base, posts, pane
  for (const s of [-1, 1]) hb.rod(M.dark, [s * 0.1, 0.88, -4.38], [s * 0.1, 1.06, -4.32], 0.006, 4);
  hb.box(glass, 0.2, 0.18, 0.004, 0, 0.97, -4.35, 0.32);
  hb.rod(M.dark, [0.3, 0.7, -3.75], [0.3, 0.84, -3.78], 0.018, 6); hb.rbox(M.dark, 0.08, 0.09, 0.14, 0.02, -0.44, 0.75, -3.65);               // side stick, throttle
  hb.seat(M, 0, 0.66, -3.1, 0.42, 0.5); hb.rbox(M.dark, 0.3, 0.16, 0.14, 0.03, 0, 1.12, -2.78); hb.box(M.dark, 0.8, 0.02, 1.9, 0, 0.622, -3.3); hb.box(M.dark, 0.9, 0.36, 0.05, 0, 0.78, -2.3);
  hb.loft(glass, [[-5.0, 0.55, 0.6, 0.1, 2], [-4.6, 0.4, 0.96, 0.4, 2.1], [-3.8, 0.3, 1.32, 0.54, 2.1], [-3.0, 0.3, 1.38, 0.56, 2.1], [-2.2, 0.4, 1.2, 0.5, 2.1], [-1.5, 0.7, 1.02, 0.3, 2]], { caps: false });
  const hoop = []; for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; hoop.push([Math.cos(a) * 0.54, 0.7 + Math.sin(a) * 0.68, -2.55]); }
  hb.rods(M.air, hoop, 0.03, 5);
  for (const p of PYLONS) hb.rbox(M.air, 0.09, 0.32, 1.1, 0.02, p[0], p[1] + 0.24, p[2] + 0.1);
  hb.build(body);

  // ---------------------------------------------------------------- afterburner cone (additive, scaled by the afterburner)
  const burnMat = new THREE.MeshBasicMaterial({ color: 0xff9a3a, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const burner = new THREE.Mesh(new THREE.ConeGeometry(0.42, 4.2, 10, 1, true).rotateX(Math.PI / 2), burnMat);
  burner.position.set(0, 0, 10.0); burner.visible = false; burner.frustumCulled = false; burner.renderOrder = 2;
  body.add(burner);

  // ---------------------------------------------------------------- gear: struts with scissor links, doors, wheels
  const gear = new THREE.Group(), gb = new VehicleBuilder(low);
  const leg = (x, z, r, w) => {
    gb.rod(M.dark, [x, -0.4, z], [x, -1.3 + r, z], 0.06, 7); gb.rod(M.dark, [x, -0.5, z + 0.5], [x, -0.95, z + 0.04], 0.03, 5);
    gb.cylX(M.dark, r, w, x + (x ? Math.sign(x) * 0.12 : 0), -1.3 + r, z, low ? 10 : 14); gb.cylX(M.dark, r * 0.5, w + 0.03, x + (x ? Math.sign(x) * 0.12 : 0), -1.3 + r, z, 8);
  };
  leg(0, -4.0, 0.27, 0.18); for (const s of [-1, 1]) { leg(s * 1.5, 1.6, 0.36, 0.26); gb.box(M.dark, 0.03, 0.5, 1.0, s * 1.2, -0.85, 1.6, 0, 0, s * 0.15); gb.box(M.dark, 0.025, 0.36, 0.9, s * 0.3, -0.8, -3.9, 0, 0, s * 0.2); }
  gb.build(gear);
  body.add(gear);

  // ---------------------------------------------------------------- missiles on the pylons (separate meshes: hidden when fired)
  const missiles = PYLONS.map((p) => {
    const mb = new VehicleBuilder(low), g = new THREE.Group();
    mb.lathe(M.air, [[0.0, -1.75], [0.05, -1.65], [0.09, -1.35], [0.09, 1.4], [0.0, 1.42]], 8);
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, c = Math.cos(a), sn = Math.sin(a); for (const [z, h, l] of [[1.2, 0.2, 0.34], [-0.7, 0.14, 0.22]]) mb.box(M.air, h, 0.012, l, c * (0.08 + h / 2), sn * (0.08 + h / 2), z, 0, 0, a); }
    mb.build(g);
    g.position.set(p[0], p[1], p[2]);
    body.add(g);
    return g;
  });

  const driver = crewFigure(M, team, 'stick', low);
  driver.position.set(SEAT.pilot[0], SEAT.pilot[1] - 0.52, SEAT.pilot[2] + 0.06);
  body.add(driver);
  if (!low) body.traverse((o) => { if (o.isMesh && o.material !== glass && o !== burner) o.castShadow = true; });
  return { root, body, glass, burner, gear, missiles, driver, materials: M, team: ts };
}
