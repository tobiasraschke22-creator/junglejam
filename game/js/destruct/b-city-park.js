// Park props (map berlin-park): hedge rows, park trees, bandstand, playground (sand pit, slide, swings, seesaw, roundabout).
import * as THREE from 'three';
import { kit } from './b-city-kit.js';

const HEDGE = [[0.55, 0.85, 0.45], [0.6, 0.9, 0.5], [0.5, 0.8, 0.42]];
const WOOD = [0.78, 0.62, 0.42], STEEL = [0.55, 0.58, 0.6];
const qx = (a) => new THREE.Quaternion().setFromEuler(new THREE.Euler(a, 0, 0));
const qz = (a) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, a));

/** Hedge: p.len along local x, p.h high; one rounded part per ~2.2 m (rolls, hit by bullets, burns down). */
function hedge(S, p, rnd) {
  const len = p.len || 6, h = p.h || 1.3, th = p.th || 1.1, m = Math.max(1, Math.round(len / 2.2)), sl = len / m;
  const { solid } = kit(S, p, rnd, 'hedge', len / 2, th / 2);
  for (let i = 0; i < m; i++) solid('cleaf', [-len / 2 + (i + 0.5) * sl, h / 2, 0], [sl * 1.08, h, th], 80, 'leaf', HEDGE[i % 3], { frag: 0, jit: 0.1 });
}

function ptree(S, p, rnd) {
  const th = 3 + rnd() * 2.2, { part, solid, link } = kit(S, p, rnd, 'ptree', 0.4, 0.4);
  const trunk = solid('trunk', [0, th / 2, 0], [0.5, th, 0.5], 240, 'wood', [0.75, 0.68, 0.6], { frag: 2, kind: 'trunk' });
  const r = 3.4 + rnd() * 1.6;
  const crown = part('cleaf', [0, th + r * 0.3, 0], [r, r * 0.85, r], 60, 'leaf', [0.85 + rnd() * 0.25, 1, 0.8], { frag: 0, kind: 'crown' });
  link(crown, [trunk], 1);
  const c2 = part('cleaf', [r * 0.35, th + r * 0.05, r * 0.25], [r * 0.7, r * 0.6, r * 0.7], 50, 'leaf', [0.8 + rnd() * 0.25, 1, 0.78], { frag: 0, kind: 'crown' });
  link(c2, [trunk], 1);
}

/** Bandstand: two concentric steps, round stage, 6 posts, copper roof with a finial. */
function bandstand(S, p, rnd) {
  const { obj, part, cell, link } = kit(S, p, rnd, 'bandstand', 6.2, 6.2);
  const ring = (r, y0, y1, hp, base) => { const q = part('drum', [0, (y0 + y1) / 2, 0], [r * 2, y1 - y0, r * 2], hp, 'stone', base, { frag: 3 }); cell(q, { cyl: { x: p.x, z: p.z, y0: obj.y + y0, y1: obj.y + y1, r }, material: 'stone' }); return q; };
  const s1 = ring(6.2, 0, 0.35, 900, [0.7, 0.68, 0.64]), s2 = ring(5.0, 0.35, 0.72, 800, [0.78, 0.74, 0.68]);
  link(s2, [s1], 1);
  const posts = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3, q = part('cmetal', [Math.cos(a) * 4.5, 2.2, -Math.sin(a) * 4.5], [0.22, 3.0, 0.22], 160, 'metal', [0.9, 0.92, 0.9], { frag: 0 });
    cell(q, { material: 'metal' }); link(q, [s2], 1); posts.push(q);
  }
  const roof = part('drum', [0, 3.85, 0], [11.4, 0.3, 11.4], 380, 'metal', [0.25, 0.6, 0.5], { frag: 1 });
  link(roof, posts, 3); cell(roof, { material: 'metal' });
  const top = part('drum', [0, 4.3, 0], [3.2, 0.7, 3.2], 160, 'metal', [0.28, 0.62, 0.52], { frag: 1 });
  link(top, [roof], 1);
  link(part('cmetal', [0, 4.95, 0], [0.12, 0.7, 0.12], 40, 'metal', [0.8, 0.7, 0.3], { frag: 0 }), [top], 1);
}

function playground(S, p, rnd) {
  const { part, solid, link } = kit(S, p, rnd, 'playground', 7, 7);
  // sand pit with a wooden border
  part('cplaster', [-3.5, 0.05, 3.5], [3.6, 0.1, 3.6], 1e9, 'plaster', [1.05, 0.92, 0.65], { frag: 0 });
  for (const [x, z, w, d] of [[-3.5, 5.4, 4, 0.2], [-3.5, 1.6, 4, 0.2], [-5.4, 3.5, 0.2, 3.6], [-1.6, 3.5, 0.2, 3.6]]) solid('wood', [x, 0.15, z], [w, 0.3, d], 70, 'wood', WOOD, { frag: 1 });
  // slide: platform on four posts, ramp, ladder rungs
  const posts = [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].map(([x, z]) => solid('wood', [3 + x, 0.85, -3 + z], [0.12, 1.7, 0.12], 90, 'wood', [0.7, 0.5, 0.3]));
  const deck = solid('wood', [3, 1.72, -3], [1.3, 0.1, 1.3], 80, 'wood', WOOD, { frag: 2 });
  link(deck, posts, 2);
  link(solid('cmetal', [3, 0.86, -4.9], [0.7, 0.06, 2.9], 70, 'metal', [0.85, 0.2, 0.2], { q: qx(-0.6), frag: 0 }), [deck], 1);
  for (let i = 0; i < 5; i++) part('wood', [3, 0.3 + i * 0.32, -2.3], [0.7, 0.05, 0.08], 30, 'wood', WOOD, { frag: 0 });
  // swing set: two A-frames, top bar, two swings
  const legs = [];
  for (const sx of [-1.8, 1.8]) for (const dz of [-1, 1]) legs.push(solid('cmetal', [sx, 1.15, 3 + dz * 0.45], [0.08, 2.4, 0.08], 100, 'metal', STEEL, { q: qx(-dz * 0.37), frag: 0 }));
  const bar = part('cmetal', [0, 2.3, 3], [4.0, 0.09, 0.09], 100, 'metal', STEEL, { frag: 0 });
  link(bar, legs, 2);
  for (const sx of [-0.7, 0.7]) {
    const ch = part('cmetal', [sx, 1.4, 3], [0.025, 1.8, 0.025], 20, 'metal', [0.4, 0.4, 0.42], { frag: 0 }), seat = part('wood', [sx, 0.5, 3], [0.45, 0.05, 0.2], 25, 'wood', [0.2, 0.4, 0.8], { frag: 1 });
    link(ch, [bar], 1); link(seat, [ch], 1);
  }
  // seesaw + roundabout
  const pivot = solid('cmetal', [-3.6, 0.2, -3.2], [0.3, 0.4, 0.3], 120, 'metal', STEEL, { frag: 0 });
  link(solid('wood', [-3.6, 0.5, -3.2], [3.2, 0.1, 0.3], 70, 'wood', [0.9, 0.7, 0.2], { q: qz(0.14), frag: 1 }), [pivot], 1);
  const rd = part('drum', [0, 0.28, 0], [2.0, 0.1, 2.0], 140, 'metal', [0.2, 0.5, 0.8], { frag: 1 });
  S.cell(rd.obj, [rd], { cyl: { x: rd.obj.x, z: rd.obj.z, y0: rd.obj.y + 0.2, y1: rd.obj.y + 0.34, r: 1.0 }, material: 'metal' });
  part('cmetal', [0, 0.6, 0], [0.07, 0.65, 0.07], 40, 'metal', STEEL, { frag: 0 });
}

export const PARK_PROPS = { hedge, ptree, bandstand, playground };
