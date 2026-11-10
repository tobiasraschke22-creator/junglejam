// Dschungel Dorf structures: fire pit with flickering flames, log benches and four market stalls around the clearing.
import * as THREE from 'three';
import { ExtraKit } from '../../world/extras-kit.js';
import { buildClutter } from './clutter.js';

const CANOPY = [[1.25, 0.45, 0.35], [0.4, 0.95, 0.5], [1.15, 0.9, 0.35], [0.4, 0.6, 1.1]];

function stall(k, x, z, yaw, tint) {
  const y = k.h(x, z), c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  const post = (lx, lz, h) => { const [px, pz] = at(lx, lz); k.cyl('wood', px, y - 0.2, pz, y + h, 0.07, { sides: 6 }); };
  post(-1.5, -1, 2.3); post(1.5, -1, 2.3); post(-1.5, 1, 2.9); post(1.5, 1, 2.9);
  const [cx, cz] = at(0, 0.75);
  k.box('wood', cx, y + 0.5, cz, 1.45, 0.5, 0.35, yaw, { tint: [0.9, 0.78, 0.62] });                // counter (waist-high cover)
  const [rx, rz] = at(0, 0);
  k.box('wood', rx, y + 2.7, rz, 1.8, 0.05, 1.3, yaw, { tint, noCol: true });                          // canopy (visual only)
  for (let i = 0; i < 4; i++) {                                                                        // goods on the counter
    const [gx, gz] = at(-1.0 + i * 0.66, 0.75);
    k.box('wood', gx, y + 1.12, gz, 0.2, 0.12, 0.2, yaw + i, { tint: [0.9 + (i % 2) * 0.3, 0.55 + i * 0.12, 0.35], noCol: true });
  }
  k.keep(x, z, 3);
}

function firePit(k, x, z) {
  const y = k.h(x, z);
  for (let i = 0; i < 10; i++) {                                                // stone ring
    const a = (i / 10) * Math.PI * 2;
    k.box('stone', x + Math.cos(a) * 1.5, y + 0.15, z + Math.sin(a) * 1.5, 0.3, 0.2, 0.26, -a, { tint: [0.75, 0.74, 0.7] });
  }
  for (let i = 0; i < 4; i++) {                                                 // log benches
    const a = (i / 4) * Math.PI * 2 + 0.4, bx = x + Math.cos(a) * 3.2, bz = z + Math.sin(a) * 3.2;
    k.box('wood', bx, y + 0.22, bz, 1.0, 0.2, 0.22, -a + Math.PI / 2, { tint: [0.8, 0.7, 0.6] });
  }
  for (let i = 0; i < 3; i++) k.box('wood', x, y + 0.2 + i * 0.05, z, 0.8, 0.07, 0.09, i * 1.05, { tint: [0.3, 0.22, 0.17], noCol: true }); // logs in the fire
  const mat = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const flames = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.42 - i * 0.08, 1.5 + i * 0.35, 7), mat);
    m.position.set(x + (i - 1) * 0.18, y + 0.9 + i * 0.12, z + (i % 2) * 0.15);
    flames.push(m); k.add(m);
  }
  let t = 0;
  k.updaters.push((dt) => {
    t += dt;
    flames.forEach((m, i) => {
      const f = 0.85 + 0.25 * Math.sin(t * (9 + i * 3) + i * 2) + 0.1 * Math.sin(t * 23 + i);
      m.scale.set(1 + 0.12 * Math.sin(t * 11 + i), f, 1 + 0.12 * Math.cos(t * 13 + i)); m.rotation.y = t * (1 + i * 0.4);
    });
    mat.opacity = 0.75 + 0.15 * Math.sin(t * 17);
  });
  k.keep(x, z, 4);
}

export function buildExtras(ctx, mats) {
  const k = new ExtraKit(ctx, mats);
  firePit(k, 0, 0);
  [[-10, -9, 0.3], [10, -9, -0.3], [-10, 9, Math.PI - 0.3], [10, 9, Math.PI + 0.3]].forEach(([x, z, yaw], i) => stall(k, x, z, yaw, CANOPY[i]));
  buildClutter(k);
  return k.finish();
}
