// Detail kit for the jungle map variants: extra undergrowth, ground litter, mossy stones, stumps, snags, lily pads and hanging lianas.
// A map lists LAYERS (data only, maps/<id>/detail.js); world/vegetation.js calls applyDetail(env, layers) after its own scatter
// with its placement helpers (env), so everything lands in the SAME merged tile meshes as the normal jungle (0 extra draw calls).
// All pieces are decoration: no colliders, no sight blobs, kept off lanes (min path distance) and off props / flags (clear()).
//
// Layer: { kind, cell, p, mask?(x, z, env) -> 0..1, min?: 'medium', scale?: [lo, hi], pd?, any?, water?, wet?: [hMin, hMax], n?, tree? (min distance to a tree trunk, default 1.2) }
//   kind: fern | bush | broad | flower | tuft | banana | litter | rock | stump | snag | driftwood | pad
//   cell: scatter grid size in m, p: chance per cell (x quality density), any: also grow where FEATURES.noVeg says no,
//   wet: only where the ground height lies in [hMin, hMax] (water kinds), n: pieces per hit (litter / pad clusters)
import * as THREE from 'three';
import * as P from './plants.js';

const TAU = Math.PI * 2;
const WATER_Y = -1.2;
const mix = (rng, [a, b]) => a + (b - a) * rng();

/** Flat leaves lying on the ground (brown, wilted): cards of the canopy cell laid horizontally. */
function litter(b, x, y, z, rng, s) {
  const n = 3 + Math.floor(rng() * 2), t0 = 0.55 + rng() * 0.25;
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU, ox = (rng() - 0.5) * 0.8 * s, oz = (rng() - 0.5) * 0.8 * s, k = 0.8 + rng() * 0.35;
    P.card(b, 'canopy', x + ox, y + 0.04 + i * 0.012, z + oz, [-Math.sin(a), 0, Math.cos(a)], [Math.cos(a), 0, Math.sin(a)],
      0.32 * s, 0.32 * s, [0, 1, 0], [t0 * k * 1.15, t0 * k * 0.8, t0 * k * 0.42], 0, 1);
  }
}

/** Floating lily pads: flat round-ish cards of the broad-leaf cell on the water sheet. */
function pads(b, x, z, rng, n) {
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU, ox = (rng() - 0.5) * 2.2, oz = (rng() - 0.5) * 2.2, s = 0.34 + rng() * 0.3, g = 0.8 + rng() * 0.3;
    P.card(b, 'broad', x + ox, WATER_Y + 0.05 + i * 0.004, z + oz, [-Math.sin(a), 0, Math.cos(a)], [Math.cos(a), 0, Math.sin(a)], s, s, [0, 1, 0], [g * 0.7, g, g * 0.55], 0, 1);
  }
}

/** Ground point where the terrain along a ray (x0, z0) + t * (dx, dz), t in [0, len], reaches height y (terrain rises along the ray). */
function slopeAt(e, [x0, z0, dx, dz, len], y) {
  let lo = 0, hi = len;
  for (let i = 0; i < 10; i++) { const m = (lo + hi) / 2; if (e.hAt(x0 + dx * m, z0 + dz * m) < y) lo = m; else hi = m; }
  return [x0 + dx * hi, z0 + dz * hi];
}

/**
 * Hanging liana strands: pts = [{ x, z, top, bot, ax, n, ray? }]. Plain: one column at (x, z) (ax = along the wall, n = away from it).
 * With ray = [x0, z0, dx, dz, len] (uphill direction) every card sits on the slope at its own height (cliffs, gorge walls, mesa faces).
 */
export function curtain(e, pts, density = 1) {
  for (const p of pts) {
    if (e.rng() > density) continue;
    const b = e.U(p.x, p.z), seg = 2.2, n = Math.max(1, Math.round((p.top - p.bot) / seg)), s = (p.top - p.bot) / n, g = 0.78 + e.rng() * 0.3;
    const ax = p.ray ? [-p.ray[3], p.ray[2]] : p.ax, nn = p.ray ? [-p.ray[2], -p.ray[3]] : p.n;
    for (let i = 0; i < n; i++) {
      const yb = p.bot + i * s + s / 2;
      const [x, z] = p.ray ? slopeAt(e, p.ray, yb) : [p.x, p.z];
      P.card(b, 'liana', x + nn[0] * 0.14, yb, z + nn[1] * 0.14, [ax[0], 0, ax[1]], [0, 1, 0], 0.7 + e.rng() * 0.25, s / 2, [nn[0], 0.35, nn[1]], [g, g, g * 0.9], 0.1 + 0.1 * (i / n), 0.85);
      if (e.rng() < 0.6) {                                                  // ivy patch beside the strand (reads from afar)
        const o = (e.rng() - 0.5) * 1.6, k = 0.8 + e.rng() * 0.3;
        P.card(b, 'bush', x + ax[0] * o + nn[0] * 0.22, yb, z + ax[1] * o + nn[1] * 0.22, [ax[0], 0, ax[1]], [0, 1, 0], 0.9 + e.rng() * 0.5, s * 0.5, [nn[0], 0.3, nn[1]], [k * 0.9, k, k * 0.8], 0.1, 0.8);
      }
    }
  }
}

/** Shared forest-floor preset (litter, small mossy stones, stumps, extra ferns) scaled by k; mask optional. Maps add their own layers. */
export const floorLayers = (k = 1, mask = null) => [
  { kind: 'litter', cell: 3.6, p: 0.55 * k, n: 2, mask, pd: 1.6 },
  { kind: 'rock', cell: 9, p: 0.32 * k, mask, pd: 2.6 },
  { kind: 'stump', cell: 24, p: 0.4 * k, mask, pd: 3, tree: 2 },
  { kind: 'fern', cell: 3.4, p: 0.3 * k, mask, pd: 2 },
];

const BUILD = {
  fern: (e, x, y, z, L) => { const b = e.U(x, z); return add(e, 'fern', x, y, z, 0.9, b, () => P.fern(b, x, y, z, e.rng, mix(e.rng, L.scale || [0.8, 1.4]), e.detail)); },
  bush: (e, x, y, z, L) => { const b = e.U(x, z), s = mix(e.rng, L.scale || [0.8, 1.4]); return add(e, 'bush', x, y, z, s, b, () => (e.q.key === 'low' ? P.bushLite : P.bush)(b, x, y, z, e.rng, s)); },
  broad: (e, x, y, z) => { const b = e.U(x, z); return add(e, 'broad', x, y, z, 0.8, b, () => P.broadleaf(b, x, y, z, e.rng)); },
  flower: (e, x, y, z) => { const b = e.U(x, z); return add(e, 'flower', x, y, z, 0.6, b, () => P.flowerPlant(b, x, y, z, e.rng)); },
  tuft: (e, x, y, z, L) => { const b = e.U(x, z); return add(e, 'tuft', x, y, z, 0.5, b, () => P.tuft(b, x, y, z, e.rng, mix(e.rng, L.scale || [0.9, 1.4]))); },
  banana: (e, x, y, z) => { const b = e.B(e.low, x, z); return add(e, 'banana', x, y, z, 1.6, b, () => P.banana(b, e.BB(x, z), x, y, z, e.rng, e.detail)); },
  litter: (e, x, y, z, L) => {
    const b = e.U(x, z);
    for (let i = 0; i < (L.n || 1); i++) { const px = x + (e.rng() - 0.5) * 2.4, pz = z + (e.rng() - 0.5) * 2.4; litter(b, px, e.hAt(px, pz), pz, e.rng, mix(e.rng, L.scale || [0.9, 1.4])); }
  },
  rock: (e, x, y, z, L) => { P.rock(e.B(e.low, x, z), THREE, x, y, z, e.rng, mix(e.rng, L.scale || [0.25, 0.7]), L.moss ?? 0.9); },
  stump: (e, x, y, z, L) => {
    const r = mix(e.rng, L.scale || [0.28, 0.5]), h = 0.35 + e.rng() * 0.7;
    P.log(e.BB(x, z), x, y - 0.12, z, x + 0.02, y + h, z, r, 7);
    if (e.rng() < 0.7) P.log(e.BB(x, z), x + r * 0.8, y - 0.05, z, x + r * 1.9, y + 0.03, z + r * 0.5, r * 0.28, 5);   // surface root
  },
  snag: (e, x, y, z, L) => {                       // dead trunk with two bare branches (decoration, thin)
    const r = mix(e.rng, L.scale || [0.16, 0.26]), h = 1.8 + e.rng() * 2.2, bb = e.BB(x, z), lean = (e.rng() - 0.5) * 0.9;
    P.log(bb, x, y - 0.3, z, x + lean, y + h, z + lean * 0.4, r, 6);
    for (let k = 0; k < 2; k++) {
      const a = e.rng() * TAU, hy = y + h * (0.5 + 0.3 * k), len = 0.9 + e.rng() * 0.9;
      P.log(bb, x + lean * (hy - y) / h, hy - 0.2, z + lean * 0.4 * (hy - y) / h, x + Math.cos(a) * len + lean * (hy - y) / h, hy + len * 0.6, z + Math.sin(a) * len, r * 0.35, 5);
    }
  },
  driftwood: (e, x, y, z, L) => {                  // log floating at the water line
    const len = 2.5 + e.rng() * 3, a = e.rng() * Math.PI, r = mix(e.rng, L.scale || [0.16, 0.3]), wy = WATER_Y - r * 0.55;
    P.log(e.BB(x, z), x - Math.cos(a) * len / 2, wy, z - Math.sin(a) * len / 2, x + Math.cos(a) * len / 2, wy, z + Math.sin(a) * len / 2, r, 6);
  },
  pad: (e, x, y, z, L) => pads(e.U(x, z), x, z, e.rng, L.n || 4),
};

/** Build a plant piece, remember it so explosions can still flatten it (no sight blob, it is decoration). */
function add(e, type, x, y, z, r, b, build) {
  const { parts } = e.track([b], build);
  e.plants.push({ type, x, y, z, r, parts, alive: true });
}

/** Run all layers. env: see world/vegetation.js (the object passed to the detail hook). */
export function applyDetail(e, layers, curtains) {
  const dens = e.q.key === 'low' ? 0.42 : e.q.key === 'medium' ? 0.7 : 1;   // triangle budget: veg tris of a map +40..60 % at most
  const hits = {};
  for (const L of layers) {
    if (L.min === 'medium' && e.q.key === 'low') continue;
    const build = BUILD[L.kind];
    if (!build) continue;
    const base = L.base ?? 6, opts = { pd: L.pd ?? 2.2, base, temple: L.temple ?? 8, ruins: 6, prop: L.prop ?? 2.6, ny: L.ny ?? 0.72, water: L.water ?? 0.25, any: !!L.any, solid: 0.9 };
    e.scatter(L.cell / Math.sqrt(dens), (x, z) => {
      if (e.rng() > L.p * (L.mask ? L.mask(x, z, e) : 1)) return;
      if (e.pdAt(x, z) < opts.pd || !e.clear(x, z, opts)) return;
      if (e.nearTree(x, z, L.tree ?? 1.2)) return;
      const y = e.hAt(x, z);
      if (L.wet && (y < L.wet[0] || y > L.wet[1])) return;
      build(e, x, y, z, L);
      hits[L.kind] = (hits[L.kind] || 0) + 1;
    });
  }
  console.log('[detail] ' + JSON.stringify(hits));
  if (curtains) curtain(e, curtains(e), e.q.key === 'low' ? 0.6 : 1);
}
