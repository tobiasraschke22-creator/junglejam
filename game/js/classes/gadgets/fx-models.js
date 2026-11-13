// Simple gadget models (CLAUDE.md 17, E3), built from the existing ModelBuilder blocks: ONE material per model = one draw call.
// Every model is built once and cloned (clones share geometry + material, nothing to dispose).
import * as THREE from 'three';
import { ModelBuilder } from '../../weapons/modelkit.js';

const mats = {};
const mat = (c) => mats[c] || (mats[c] = new THREE.MeshLambertMaterial({ color: c }));
const cache = {};
const once = (key, make) => cache[key] || (cache[key] = make());
const mb = (c) => ({ b: new ModelBuilder(), m: mat(c) });
const done = (o) => o.b.build(new THREE.Group());

/** Small thrown canister in a colour. */
export function thrown(color) {
  return once('thrown' + color, () => { const o = mb(color); o.b.cylY(o.m, 0.055, 0.055, 0.17, 0, 0, 0, 10); o.b.cylY(o.m, 0.03, 0.04, 0.05, 0, 0.11, 0, 8); return done(o); }).clone();
}

/** Sentry turret: static foot (origin on the ground) and a head that turns (origin = pivot, barrel points to -Z). */
export function turretFoot() {
  return once('tfoot', () => {
    const o = mb(0x4a5237);
    o.b.cylY(o.m, 0.2, 0.36, 0.18, 0, 0.09, 0); o.b.box(o.m, 0.14, 0.45, 0.14, 0, 0.4, 0);
    o.b.box(o.m, 0.08, 0.5, 0.08, 0.3, 0.2, 0.1, 0, 0, 0.5); o.b.box(o.m, 0.08, 0.5, 0.08, -0.3, 0.2, 0.1, 0, 0, -0.5);
    return done(o);
  }).clone();
}
export function turretHead() {
  return once('thead', () => {
    const o = mb(0x2f3526);
    o.b.box(o.m, 0.34, 0.24, 0.46, 0, 0, 0); o.b.cylZ(o.m, 0.035, 0.045, 0.62, 0, 0.02, -0.5, 8); o.b.box(o.m, 0.2, 0.1, 0.12, 0, 0.15, 0.05);
    return done(o);
  }).clone();
}

export function drone() {
  return once('drone', () => {
    const o = mb(0x23272b);
    o.b.box(o.m, 0.3, 0.09, 0.3, 0, 0, 0); o.b.box(o.m, 0.62, 0.025, 0.04, 0, 0.02, 0, 0, 0.785); o.b.box(o.m, 0.62, 0.025, 0.04, 0, 0.02, 0, 0, -0.785);
    for (const [x, z] of [[0.22, 0.22], [-0.22, 0.22], [0.22, -0.22], [-0.22, -0.22]]) o.b.cylY(o.m, 0.12, 0.12, 0.012, x, 0.06, z, 10);
    return done(o);
  }).clone();
}

export function sensor() {
  return once('sensor', () => { const o = mb(0x40503a); o.b.cylY(o.m, 0.11, 0.15, 0.1, 0, 0.05, 0, 10); o.b.cylY(o.m, 0.012, 0.012, 0.45, 0.05, 0.3, 0, 6); o.b.sphere(o.m, 0.04, 0.05, 0.54, 0, 1, 1, 1, 8); return done(o); }).clone();
}

export function beacon() {
  return once('beacon', () => {
    const o = mb(0x3b5a78);
    o.b.box(o.m, 0.42, 0.28, 0.3, 0, 0.14, 0); o.b.cylY(o.m, 0.02, 0.035, 1.9, 0, 1.2, 0, 6); o.b.box(o.m, 0.5, 0.03, 0.03, 0, 1.75, 0); o.b.box(o.m, 0.34, 0.03, 0.03, 0, 1.5, 0);
    return done(o);
  }).clone();
}

export function demo() {
  return once('demo', () => { const o = mb(0x6a3f2a); o.b.box(o.m, 0.36, 0.12, 0.26, 0, 0.06, 0); o.b.box(o.m, 0.12, 0.06, 0.12, 0.08, 0.15, 0); o.b.box(o.m, 0.03, 0.2, 0.03, -0.1, 0.22, 0); return done(o); }).clone();
}

/** Trip wire across the local X axis: two posts and a thin wire (length in m). */
export function wire(len) {
  return once('wire' + len, () => {
    const o = mb(0x5b5f4a), h = len / 2;
    o.b.cylY(o.m, 0.03, 0.04, 0.5, -h, 0.25, 0, 6); o.b.cylY(o.m, 0.03, 0.04, 0.5, h, 0.25, 0, 6); o.b.box(o.m, len, 0.012, 0.012, 0, 0.32, 0);
    return done(o);
  }).clone();
}

/** Shield pane: translucent, one mesh (the only gadget with a transparent material). */
let paneMat = null;
export function pane(w, h) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), paneMat || (paneMat = new THREE.MeshBasicMaterial({ color: 0x6fc8ff, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide })));
  m.renderOrder = 3;
  return m;
}
