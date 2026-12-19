// Procedural fighter jet (low poly, merged per material). Hull-local frame: -Z forward, +X right, +Y up, origin = hull centre.
// Parts: lathe fuselage with nose cone and canopy, swept wings and tailplane (extruded planforms), twin fins, air intakes, nozzle with an
// afterburner cone, retractable gear (own group), four under-wing missiles (hidden one by one when fired), pilot silhouette.
import * as THREE from 'three';
import { ModelBuilder, SOFT } from '../../weapons/modelkit.js';
import { materials } from '../jeep-model.js';
import { SEAT, PYLONS } from './consts.js';

/** Flat plate from a planform [[x, z], ...] (x across, z along, -z = nose), thickness t, centred on height y. mirror = left wing. */
function plate(b, mat, pts, t, y, mirror) {
  const p = pts.map(([x, z]) => [mirror ? -x : x, z]);
  const sh = new THREE.Shape();
  p.forEach(([x, z], i) => (i ? sh.lineTo(x, z) : sh.moveTo(x, z)));
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false });
  g.rotateX(Math.PI / 2);                 // shape y -> world z, extrusion -> -y
  g.translate(0, y + t / 2, 0);
  b._add(g, mat, 0, 0, 0, 0, 0, 0);
}

function figure(M, ts, pos) {
  const g = new THREE.Group(), b = new ModelBuilder();
  b.rbox(M.canvas, 0.4, 0.45, 0.28, 0.07, 0, 0.1, 0);
  b.sphere(M.skin, 0.1, 0, 0.42, 0, 1, 1.1, 1, 10);
  b.sphere(ts, 0.125, 0, 0.46, 0, 1, 0.75, 1.05, 10);
  b.build(g);
  g.position.set(pos[0], pos[1] - 0.2, pos[2]);
  g.visible = false;
  return g;
}

/** Returns { root, body, glass, burner, gear, missiles[4], driver, materials, team }. */
export function buildJet(env, team, quality) {
  const M = materials(env, quality), low = quality === 'low';
  const ts = M.team[team];
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const hb = new ModelBuilder(low ? {} : SOFT);
  const glass = M.glass.clone(); glass.opacity = 0.32; glass.depthWrite = false;

  // ---------------------------------------------------------------- fuselage (nose at -Z)
  hb.lathe(M.paint, [[0.02, -8.4], [0.3, -7.9], [0.56, -6.8], [0.82, -5.2], [0.96, -3.4], [1.06, -1.2], [1.06, 2.0], [0.96, 4.2], [0.72, 6.0], [0.58, 6.8], [0.52, 7.3]], low ? 10 : 14);
  hb.sphere(glass, 1, 0, 0.82, -3.0, 0.52, 0.44, 1.6, 10);                                       // canopy bubble
  hb.rbox(M.dark, 0.7, 0.16, 2.2, 0.04, 0, 0.9, -2.9);                                           // instrument shroud under the glass
  hb.rbox(M.dark, 0.6, 0.78, 2.5, 0.08, -1.2, -0.12, -1.0);                                      // air intakes
  hb.rbox(M.dark, 0.6, 0.78, 2.5, 0.08, 1.2, -0.12, -1.0);
  hb.rbox(M.paint, 0.5, 0.18, 4.2, 0.05, 0, 1.0, 3.3);                                           // spine
  hb.cylZ(M.dark, 0.6, 0.5, 1.1, 0, 0, 7.5, 12);                                                 // nozzle
  hb.box(ts, 0.02, 0.2, 2.2, 1.07, 0.1, 2.0); hb.box(ts, 0.02, 0.2, 2.2, -1.07, 0.1, 2.0);       // team stripe
  // wings, tailplane, fins
  const wing = [[0.9, -1.4], [5.0, 2.4], [5.0, 3.9], [0.9, 3.8]];
  const tail = [[0.8, 5.0], [3.3, 6.5], [3.3, 7.6], [0.8, 7.4]];
  for (const m of [false, true]) { plate(hb, M.paint, wing, 0.16, -0.2, m); plate(hb, M.paint, tail, 0.12, 0.05, m); }
  for (const s of [-1, 1]) {
    hb.profile(M.paint, [[3.2, 0.7], [6.3, 0.7], [7.3, 3.4], [5.9, 3.4]], 0.14, 0.03, s * 0.95, 0, 0);   // fin (side profile extruded across x)
    hb.box(ts, 0.16, 0.9, 1.0, s * 0.95, 2.6, 6.2);                                                  // fin stripe
    hb.box(ts, 0.14, 0.14, 1.6, s * 5.0, -0.2, 3.1);                                                 // wing tip
  }
  // pylons
  for (const p of PYLONS) hb.box(M.dark, 0.12, 0.3, 0.9, p[0], p[1] + 0.35, p[2]);
  hb.build(body);

  // ---------------------------------------------------------------- afterburner cone (additive, scaled by the afterburner)
  const burnMat = new THREE.MeshBasicMaterial({ color: 0xff9a3a, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const burner = new THREE.Mesh(new THREE.ConeGeometry(0.5, 4.2, 10, 1, true).rotateX(Math.PI / 2), burnMat);
  burner.position.set(0, 0, 10.0); burner.visible = false; burner.frustumCulled = false; burner.renderOrder = 2;
  body.add(burner);

  // ---------------------------------------------------------------- gear (extended on the ground and in the landing configuration)
  const gear = new THREE.Group(), gb = new ModelBuilder();
  gb.cylY(M.dark, 0.06, 0.06, 1.2, 0, -0.55, -4.0, 6);
  gb.cylX(M.dark, 0.32, 0.22, 0, -1.0, -4.0, 10);
  for (const s of [-1, 1]) {
    gb.cylY(M.dark, 0.08, 0.08, 1.1, s * 1.7, -0.55, 1.6, 6);
    gb.cylX(M.dark, 0.4, 0.3, s * 1.7, -0.95, 1.6, 10);
  }
  gb.build(gear);
  body.add(gear);

  // ---------------------------------------------------------------- missiles on the pylons (separate meshes: hidden when fired)
  const missiles = PYLONS.map((p) => {
    const mb = new ModelBuilder(), g = new THREE.Group();
    mb.cylZ(M.canvas, 0.1, 0.1, 3.0, 0, 0, 0, 8);
    mb.cylZ(M.canvas, 0.0, 0.1, 0.5, 0, 0, -1.75, 8);   // one material: one draw call per missile
    mb.build(g);
    g.position.set(p[0], p[1], p[2]);
    body.add(g);
    return g;
  });

  const driver = figure(M, ts, SEAT.pilot);
  body.add(driver);
  if (!low) body.traverse((o) => { if (o.isMesh && o.material !== glass && o !== burner) o.castShadow = true; });
  return { root, body, glass, burner, gear, missiles, driver, materials: M, team: ts };
}
