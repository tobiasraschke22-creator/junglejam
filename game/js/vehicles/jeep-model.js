// Procedural military jeep: olive body, open cab, windshield frame, roll bar, spare wheel, team stripe.
// Forward is -Z, origin = hull centre (see jeep.js). Wheels are separate groups (steer + spin).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ModelBuilder, SOFT } from '../weapons/modelkit.js';
import { upgradeVehicleMaterials } from './paint.js';

export const WHEEL_R = 0.38;
export const MOUNTS = [   // wheel mount points (hull-local), front pair first
  [-0.84, -0.05, -1.25], [0.84, -0.05, -1.25], [-0.84, -0.05, 1.2], [0.84, -0.05, 1.2],
];

function noiseTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? 0 : 255},${Math.random() < 0.5 ? 0 : 255},${Math.random() < 0.5 ? 0 : 255},0.06)`; g.fillRect(Math.random() * 64, Math.random() * 64, 2, 1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4);
  return t;
}

let shared = null;
export function materials(env, quality = 'low') {
  if (shared) return shared;
  const std = (o) => new THREE.MeshStandardMaterial({ envMap: env, ...o });
  const tex = noiseTex();
  shared = {
    paint: std({ color: 0x59653a, map: tex, bumpMap: tex, bumpScale: 0.4, metalness: 0.35, roughness: 0.6, envMapIntensity: 0.7 }),
    dark: std({ color: 0x22252a, metalness: 0.7, roughness: 0.5, envMapIntensity: 0.8 }),
    canvas: std({ color: 0x6b6444, map: tex, metalness: 0, roughness: 0.95, envMapIntensity: 0.15 }),
    rubber: std({ color: 0x111213, metalness: 0, roughness: 0.95, envMapIntensity: 0.2 }),
    glass: std({ color: 0x3a5a66, metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.35, envMapIntensity: 1.2, side: THREE.DoubleSide }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xfff2c0 }),
    team: { A: std({ color: 0x3d8fe0, roughness: 0.6, metalness: 0.2 }), B: std({ color: 0xd9452f, roughness: 0.6, metalness: 0.2 }) },
    wheel: std({ color: 0xffffff, vertexColors: true, metalness: 0.15, roughness: 0.85, envMapIntensity: 0.25 }),   // tyre + rim in one mesh (wheelGeometry)
    char: std({ color: 0x151412, roughness: 0.95, metalness: 0.1, envMapIntensity: 0.2 }),
    skin: std({ color: 0xc89b7a, roughness: 0.8 }),
  };
  if (quality !== 'low') upgradeVehicleMaterials(shared);   // clear coat + mud / dust / chips (vehicles/paint.js)
  return shared;
}

const _wheelGeo = {};
/**
 * Tyre (rubber) + rim / hub (dark) merged into ONE geometry with vertex colours (a wheel was 3 draw calls, now 1).
 * Built once per tread type and shared by every wheel of every vehicle (meshes carry userData.shared).
 */
function wheelGeometry(M, treads) {
  const key = treads ? 't' : 'p';
  if (_wheelGeo[key]) return _wheelGeo[key];
  const b = new ModelBuilder();
  b.lathe(M.rubber, [[0.2, -0.14], [0.33, -0.14], [0.375, -0.1], [0.38, -0.05], [0.38, 0.05], [0.375, 0.1], [0.33, 0.14], [0.2, 0.14]], treads ? 18 : 12);
  b.lathe(M.dark, [[0.1, -0.13], [0.2, -0.15], [0.2, 0.15], [0.1, 0.13]], 12);
  b.cylZ(M.dark, 0.05, 0.05, 0.3, 0, 0, 0, 8);                                   // hub
  if (treads) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      b.rbox(M.rubber, 0.09, 0.05, 0.24, 0.012, Math.cos(a) * 0.385, Math.sin(a) * 0.385, 0, 0, 0, a + Math.PI / 2);
    }
  }
  const parts = b.build().children.map((m) => {
    const g = m.geometry.clone(), c = m.material.color, n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    for (const k of ['uv', 'uv1']) if (g.attributes[k]) g.deleteAttribute(k);
    return g;
  });
  const geo = mergeGeometries(parts, false);
  geo.rotateY(Math.PI / 2);             // lathe axis (Z) -> wheel axle (X)
  return (_wheelGeo[key] = geo);
}

/** Seated crew silhouette (torso, head, helmet in team colour, arms, thighs), hidden until somebody sits there. Shared by jeep + transporter. */
export function buildFigure(M, ts) {
  const g = new THREE.Group();
  const db = new ModelBuilder();
  db.rbox(M.canvas, 0.38, 0.5, 0.24, 0.07, 0, 0.55, 0);                         // torso
  db.sphere(M.skin, 0.1, 0, 0.92, -0.02, 1, 1.1, 1, 10);                        // head
  db.sphere(ts, 0.125, 0, 0.97, -0.02, 1, 0.75, 1.05, 10);                      // helmet in team colour
  db.rbox(M.canvas, 0.1, 0.1, 0.5, 0.03, 0.16, 0.5, -0.28, 0.5, 0, 0);          // arms to the wheel
  db.rbox(M.canvas, 0.1, 0.1, 0.5, 0.03, -0.16, 0.5, -0.28, 0.5, 0, 0);
  db.rbox(M.canvas, 0.3, 0.14, 0.5, 0.05, 0, 0.2, -0.2);                         // thighs
  db.build(g);
  g.visible = false;
  return g;
}

export function buildWheel(M, treads) {
  const mesh = new THREE.Mesh(wheelGeometry(M, treads), M.wheel);
  mesh.userData.shared = true; mesh.castShadow = false; mesh.receiveShadow = false;
  const spin = new THREE.Group(); spin.add(mesh);
  const steer = new THREE.Group(); steer.add(spin);
  steer.userData.spin = spin;
  return steer;
}

/** Returns { root, wheels[4], body, driver, hull(Group for burn tint) }. team = 'A' | 'B'. */
export function buildJeep(env, team, quality) {
  const M = materials(env, quality);
  const low = quality === 'low';
  const root = new THREE.Group();
  const body = new THREE.Group();
  const b = new ModelBuilder(low ? {} : SOFT);
  // tub, floor, hood, fenders
  b.rbox(M.paint, 1.7, 0.16, 3.5, 0.04, 0, -0.27, 0);
  b.rbox(M.paint, 1.72, 0.42, 2.1, 0.07, 0, -0.02, 0.62);                     // rear tub / side panels
  b.rbox(M.paint, 1.5, 0.36, 1.25, 0.08, 0, 0.04, -1.1);                      // hood
  b.rbox(M.paint, 1.46, 0.05, 1.1, 0.02, 0, 0.23, -1.12, 0.08, 0, 0);         // hood top slope
  for (const s of [-1, 1]) {
    b.rbox(M.paint, 0.46, 0.08, 1.0, 0.03, s * 0.86, 0.2, -1.25);               // front fenders
    b.rbox(M.paint, 0.34, 0.1, 0.8, 0.03, s * 0.9, 0.22, 1.2);                  // rear arches
    b.rbox(M.dark, 0.06, 0.03, 0.5, 0.01, s * 0.86, 0.15, -0.35);               // running boards
  }
  // grille + lamps + bumpers
  b.rbox(M.dark, 1.2, 0.44, 0.07, 0.02, 0, 0.0, -1.76);
  for (let i = 0; i < 7; i++) b.rbox(M.paint, 0.06, 0.34, 0.03, 0.008, -0.5 + i * 0.167, 0.0, -1.8);
  b.rbox(M.dark, 1.78, 0.16, 0.18, 0.04, 0, -0.26, -1.84);
  b.rbox(M.dark, 1.78, 0.14, 0.14, 0.04, 0, -0.26, 1.82);
  for (const s of [-1, 1]) { b.sphere(M.lamp, 0.1, s * 0.58, 0.14, -1.79, 1, 1, 0.6, 10); b.rbox(M.dark, 0.26, 0.26, 0.05, 0.03, s * 0.58, 0.14, -1.77); }
  // windshield frame (folded-down style: two posts + top bar) + glass
  for (const s of [-1, 1]) b.cylY(M.dark, 0.022, 0.022, 0.62, s * 0.66, 0.55, -0.55, 6, -0.18, 0, 0);
  b.cylX(M.dark, 0.022, 1.36, 0, 0.84, -0.6, 6);
  b.rbox(M.glass, 1.3, 0.5, 0.01, 0.003, 0, 0.56, -0.57, -0.18, 0, 0);
  // seats, steering, dash
  for (const s of [-1, 1]) {
    b.rbox(M.canvas, 0.5, 0.14, 0.5, 0.05, s * 0.4, 0.04, 0.22);
    b.rbox(M.canvas, 0.5, 0.46, 0.1, 0.04, s * 0.4, 0.3, 0.55, 0.12, 0, 0);
  }
  b.rbox(M.dark, 1.3, 0.16, 0.2, 0.04, 0, 0.3, -0.42);                         // dash
  b.torus(M.dark, 0.17, 0.02, -0.4, 0.46, -0.2, 0.5, 0, 0);                    // steering wheel
  b.cylY(M.dark, 0.015, 0.015, 0.3, -0.4, 0.36, -0.28, 6, 0.5, 0, 0);
  b.rbox(M.dark, 0.1, 0.5, 0.1, 0.03, 0.0, -0.05, 0.0);                        // gear tunnel
  // roll bar behind the seats
  for (const s of [-1, 1]) {
    b.cylY(M.dark, 0.03, 0.03, 1.0, s * 0.74, 0.55, 0.98, 8);
    b.cylZ(M.dark, 0.026, 0.026, 0.9, s * 0.74, 1.05, 0.55, 8);
    b.cylY(M.dark, 0.025, 0.025, 0.8, s * 0.74, 0.65, 0.2, 6, 0, 0, 0);
  }
  b.cylX(M.dark, 0.03, 1.48, 0, 1.05, 0.98, 8);
  b.cylX(M.dark, 0.022, 1.48, 0, 0.62, 0.98, 6);
  // rear: spare wheel mount, jerry cans, tailgate, exhaust, towing hook, plate
  b.rbox(M.paint, 0.3, 0.42, 0.16, 0.03, 0.9, 0.2, 1.1);
  b.rbox(M.paint, 0.28, 0.38, 0.14, 0.03, -0.9, 0.18, 0.7);
  b.rbox(M.dark, 0.6, 0.12, 0.02, 0.01, 0, 0.0, 1.86);
  b.cylZ(M.dark, 0.035, 0.035, 0.5, 0.78, -0.3, 1.5, 8);
  b.rbox(M.paint, 1.66, 0.38, 0.06, 0.02, 0, 0.0, 1.82);                       // tailgate
  // team stripes (hood + tub)
  const ts = M.team[team];
  b.rbox(ts, 0.26, 0.012, 1.0, 0.004, 0, 0.262, -1.12, 0.08, 0, 0);
  b.rbox(ts, 0.012, 0.16, 1.2, 0.004, 0.87, 0.06, 0.62);
  b.rbox(ts, 0.012, 0.16, 1.2, 0.004, -0.87, 0.06, 0.62);
  b.build(body);
  for (const m of body.children) m.frustumCulled = true;

  // spare wheel (static) on the tailgate
  const spare = buildWheel(M, false);
  spare.position.set(0, 0.28, 1.93); spare.rotation.y = Math.PI / 2; spare.scale.setScalar(0.92);
  body.add(spare);

  // driver / passenger silhouette (shown when occupied)
  const driver = buildFigure(M, ts);
  driver.position.set(-0.4, 0.1, 0.3);
  body.add(driver);

  root.add(body);
  const wheels = MOUNTS.map((m, i) => {
    const w = buildWheel(M, !low);
    w.position.set(m[0], m[1] - 0.25, m[2]);
    w.userData.front = i < 2;
    w.userData.side = m[0] < 0 ? -1 : 1;
    if (m[0] > 0) w.userData.spin.children[0].rotation.y = Math.PI;             // mirror right-hand tyres' tread direction (geometry is baked at +90 degrees)
    root.add(w);
    return w;
  });
  root.traverse((o) => { if (o.isMesh) o.frustumCulled = true; });             // every part culls on its own (the wheels used to be drawn behind the camera too)
  return { root, body, wheels, driver, materials: M, team: ts };
}

/** Darken everything for the burnt wreck. */
export function charModel(model) {
  const M = model.materials;
  model.root.traverse((o) => {
    if (o.isMesh && o.material !== M.rubber && o.material !== M.glass) o.material = M.char;
  });
}
