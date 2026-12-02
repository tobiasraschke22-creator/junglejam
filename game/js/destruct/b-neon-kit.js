// Neonviertel kit: neon colours, made-up glyph strokes (fantasy script, no real letters / brands), a prop helper with angled beams
// and the registry of glowing parts (S.neon) that the power-cut event and the halo mesh read.
// Glow = pool 'cglow' (one instanced draw call for the whole map); every glowing part is recorded with its base colour.
import * as THREE from 'three';
import { groundRange } from './util.js';

export const NEON_K = 3.0;                                  // glow strength at night (bloom picks it up from Mittel)
export const PALETTE = [
  [1.0, 0.12, 0.62], [0.1, 0.9, 1.0], [1.0, 0.55, 0.08], [0.55, 1.0, 0.2], [1.0, 0.1, 0.14], [0.55, 0.25, 1.0], [0.7, 0.85, 1.0], [1.0, 0.4, 0.7],
];
export const DARK = [[0.05, 0.05, 0.07], [0.09, 0.07, 0.12], [0.07, 0.09, 0.11], [0.12, 0.08, 0.08]];
const _q = new THREE.Quaternion(), _z = new THREE.Vector3(0, 0, 1), _d = new THREE.Vector3();

/** Neon registry of the core S: parts to switch off / flicker, halos for the glow mesh. */
export function neonOf(S) {
  if (S.neon) return S.neon;
  const ne = { parts: [], halos: [], power: 1 };
  /** Dim every glow part to k (0..1); emergency parts (keep) stay at least half on. */
  ne.setPower = (k) => {
    for (const e of ne.parts) { const pl = S.pools[e.part.poolName]; if (pl) pl.setColor(e.part.idx, e.base, e.keep ? Math.max(k, 0.55) : k); }
    ne.power = k;
  };
  return (S.neon = ne);
}

// glyph strokes in a unit cell (x 0..1 left to right, y 0..1 top to bottom): [x0, y0, x1, y1]
const SEG = [[0, 0, 1, 0], [0, 0.5, 1, 0.5], [0, 1, 1, 1], [0, 0, 0, 0.5], [1, 0, 1, 0.5], [0, 0.5, 0, 1], [1, 0.5, 1, 1], [0.5, 0, 0.5, 1], [0, 0, 0, 1], [1, 0, 1, 1]];
export function glyph(R) {
  const n = 2 + Math.floor(R() * 3), set = new Set();
  while (set.size < n) set.add(Math.floor(R() * SEG.length));
  return [...set].map((i) => SEG[i]);
}

/** Prop helper: object on the ground (or at fixed y), part / solid / glow / beam shortcuts. */
export function neonKit(S, p, rnd, type, hx, hz, y = null) {
  const obj = S.obj(type, p, (y ?? groundRange(S.physics, p.x, p.z, hx, hz, p.rot || 0).min) - 0.02);
  const ne = neonOf(S);
  const part = (pool, at, size, hp, mat, base, o = {}) => S.part(obj, { pool, at, size, hp, mat, tint: base, frag: o.frag ?? 0, rot: o.rot, q: o.q, kind: o.kind || '', hide: o.hide });
  const dark = (at, size, hp = 60, base, o = {}) => part('cmetal', at, size, hp, 'metal', base || { r: 0.06, g: 0.06, b: 0.08 }, o);
  /** Glowing box: colour c = [r,g,b] (0..1) times the neon strength; decor (no debris physics) unless o.phys. */
  const glow = (at, size, c, o = {}) => {
    const k = o.k ?? NEON_K, base = { r: c[0] * k, g: c[1] * k, b: c[2] * k };
    const g = part('cglow', at, size, o.hp ?? 24, 'metal', base, { q: o.q, rot: o.rot });
    if (!o.phys) g.phys = false;
    ne.parts.push({ part: g, base, keep: !!o.keep });
    return g;
  };
  const cell = (parts, o) => S.cell(obj, Array.isArray(parts) ? parts : [parts], o);
  const solid = (pool, at, size, hp, mat, base, o = {}) => { const q = part(pool, at, size, hp, mat, base, o); cell(q, { material: o.cellMat || mat }); return q; };
  /** Thin beam from local A to B (arrays [x,y,z]), thickness th. */
  const beam = (pool, a, b, th, mat, base, hp = 20, o = {}) => {
    _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const l = _d.length(); if (l < 0.01) return null;
    _d.normalize(); _q.setFromUnitVectors(_z, _d);
    const g = part(pool, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [th, th, l], hp, mat, base, { q: _q.clone(), frag: o.frag ?? 0 });
    if (pool === 'cglow') { g.phys = false; ne.parts.push({ part: g, base, keep: false }); }
    return g;
  };
  const halo = (lx, ly, lz, c, w, h, nz = 1) => { const wp = obj.toWorld(lx, ly, lz); ne.halos.push({ x: wp.x, y: wp.y, z: wp.z, nx: obj.s * nz, nz: obj.c * nz, c, w, h }); };
  const low = S.ctx.quality?.key === 'low';
  return { low, obj, ne, part, dark, glow, cell, solid, link: S.link, beam, halo };
}

export const rgbArr = (a, k = 1) => ({ r: a[0] * k, g: a[1] * k, b: a[2] * k });
export const pickOf = (R, a) => a[Math.floor(R() * a.length) % a.length];
