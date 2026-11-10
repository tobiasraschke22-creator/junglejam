// Berlin street clutter, built after all props exist (called from index.js): wheelie bins and orange public bins, bicycles
// leaning on facades, litter, street-name / parking signs on lamp poles, poster columns, cables between lamp poles, extra
// planters with trees, grass tufts in pavement cracks and shrubs (pool 'cgreen' = one draw call).
// Everything goes into EXISTING instanced pools; bins and columns get a collider, the rest is visual only.
// Per-map extras (puddles, cones, snowmen ...) come from b-city-detail.js, which reuses the helpers returned here.
import * as THREE from 'three';
import { mulberry32 } from '../core/noise.js';
import { PROPS, CITY } from '../world/layout.js';
import { buildCityProp } from './b-city-street.js';
import { buildBike } from './b-city-bike.js';

const BIN = [[0.18, 0.2, 0.19], [0.1, 0.32, 0.16], [0.12, 0.2, 0.45], [0.55, 0.5, 0.1]];
const LID = [[0.1, 0.1, 0.11], [0.75, 0.62, 0.1], [0.12, 0.25, 0.1], [0.5, 0.1, 0.1]];
const PAPER = [[0.95, 0.94, 0.88], [0.9, 0.85, 0.6], [0.7, 0.78, 0.9], [0.6, 0.46, 0.3], [0.9, 0.5, 0.5]];
const CAN = [[0.75, 0.76, 0.78], [0.8, 0.12, 0.1], [0.12, 0.35, 0.75], [0.2, 0.55, 0.25]];
const GREEN = [[0.85, 1.0, 0.7], [0.7, 0.95, 0.6], [1.05, 1.0, 0.6], [0.6, 0.85, 0.55], [0.95, 1.05, 0.75]];
const POSTER = [[0.9, 0.2, 0.15], [0.95, 0.85, 0.2], [0.92, 0.92, 0.9], [0.2, 0.45, 0.8], [0.9, 0.45, 0.65]];
const rgb = (a, k = 1) => ({ r: a[0] * k, g: a[1] * k, b: a[2] * k });
const _q = new THREE.Quaternion(), _z = new THREE.Vector3(0, 0, 1), _d = new THREE.Vector3();

// Berlin defaults; other city maps override them through CITY.clutter { squares, columns, corners, cables }
const COLUMNS = [[-37, -60], [37, -64], [-37, 60], [37, 64]], CORNERS = [[-38.5, -96], [38.5, -96], [-38.5, 96], [38.5, 96]];

export function addCityClutter(S, rnd0) {
  const C = CITY.clutter || {}, SQUARES = CITY.SQUARES, STREET_PROPS = PROPS.filter((p) => p.type !== 'apt');
  const R = mulberry32(90210), low = S.ctx.quality?.key === 'low', P = S.physics, aptObjs = S.objs.filter((o) => o.type === 'apt');
  const hAt = (x, z) => P.heightAt(x, z);
  const here = (type, x, z, rot = 0) => S.obj(type, { x, z, rot }, hAt(x, z));
  const part = (o, pool, mat, at, size, tn, extra = {}) => {
    const p = S.part(o, { pool, at, size, hp: extra.hp ?? 40, mat, tint: tn, frag: 0, kind: extra.kind || 'clutter', q: extra.q, rot: extra.rot });
    if (!extra.solid) p.phys = false;
    return p;
  };
  const green = (x, z, w, h, tn) => { if (C.green === false) return; const o = here('green', x, z, R() * 6.28); part(o, 'cgreen', 'leaf', [0, 0.02, 0], [w, h, w], rgb(tn), { hp: 1e9 }); };

  // ---- bins, bikes, litter, grass along the facades (between the doors)
  for (const o of aptObjs) {
    const { w, d } = o.p, { fc, bc } = o.info;
    for (const [cs, s] of [[fc, 1], [bc, -1]]) {
      const xs = [-w / 2 + 1.2, ...cs.map((c) => c), w / 2 - 1.2].sort((a, b) => a - b);
      for (let i = 0; i < xs.length - 1; i++) {
        const gap = xs[i + 1] - xs[i];
        if (gap < 2.4) continue;
        const mx = xs[i] + gap * (0.35 + R() * 0.3), r = R(), zl = s * (d / 2 + 0.45);
        const wp = o.toWorld(mx, 0, zl), rot = o.yaw + (s > 0 ? 0 : Math.PI);
        if (r < 0.2) bin(wp.x, wp.z, rot);
        else if (r < 0.27 && !low) { const bo = here('bike', wp.x, wp.z, rot); buildBike(S, bo, R, 0.2 + R() * 0.08); }
        else if (r < 0.37 && !low) litter(wp.x, wp.z, 1.2);
        for (let g = 0; g < 2; g++) if (R() < 0.7) {                     // grass / weeds in the crack at the wall foot
          const gx = xs[i] + R() * gap, gp = o.toWorld(gx, 0, s * (d / 2 + 0.1));
          green(gp.x, gp.z, 0.35 + R() * 0.4, 0.22 + R() * 0.3, GREEN[Math.floor(R() * 5)]);
        }
      }
    }
  }
  function bin(x, z, rot) {
    const o = here('bin', x, z, rot), k = Math.floor(R() * 4);
    const body = part(o, 'cmetal', 'metal', [0, 0.45, 0], [0.55, 0.9, 0.6], rgb(BIN[k]), { hp: 90, solid: true });
    part(o, 'cmetal', 'metal', [0, 0.93, 0], [0.58, 0.07, 0.64], rgb(LID[k]), { hp: 90 });
    S.cell(o, [body], { material: 'metal' });
    litter(x, z, 1.0, 3);
  }
  function litter(x, z, rad, n = 2 + Math.floor(R() * 3)) {
    if (low) return;
    for (let i = 0; i < n; i++) {
      const a = R() * 6.28, rr = R() * rad, lx = x + Math.cos(a) * rr, lz = z + Math.sin(a) * rr, o = here('litter', lx, lz, R() * 6.28);
      if (R() < 0.7) part(o, 'cplaster', 'plaster', [0, 0.012, 0], [0.12 + R() * 0.2, 0.012, 0.1 + R() * 0.12], rgb(PAPER[Math.floor(R() * 5)], 0.9));
      else part(o, 'cmetal', 'metal', [0, 0.04, 0], [0.065, 0.12, 0.065], rgb(CAN[Math.floor(R() * 4)]), { rot: [R() < 0.5 ? 1.5708 : 0, 0, 0] });
    }
  }
  for (const sq of SQUARES.slice(0, C.squares ?? 4)) {                               // scattered litter + weeds in the cobbles of the big squares
    for (let i = 0; i < 14; i++) litter(sq.x0 + 2 + R() * (sq.x1 - sq.x0 - 4), sq.z0 + 2 + R() * (sq.z1 - sq.z0 - 4), 0.6, 1 + Math.floor(R() * 2));
    for (let i = 0; i < 22; i++) green(sq.x0 + 1 + R() * (sq.x1 - sq.x0 - 2), sq.z0 + 1 + R() * (sq.z1 - sq.z0 - 2), 0.3 + R() * 0.3, 0.18 + R() * 0.2, GREEN[Math.floor(R() * 5)]);
  }

  if (C.tufts) {                                                      // lawn maps: grass tufts scattered over the lawn (not on the paths)
    const L = (CITY.lawn || [])[0];
    for (let i = 0, n = low ? Math.floor(C.tufts / 2) : C.tufts; L && i < n; i++) {
      const x = L.x0 + R() * (L.x1 - L.x0), z = L.z0 + R() * (L.z1 - L.z0);
      if (SQUARES.some((q) => x > q.x0 - 0.6 && x < q.x1 + 0.6 && z > q.z0 - 0.6 && z < q.z1 + 0.6)) continue;
      green(x, z, 0.5 + R() * 0.6, 0.3 + R() * 0.45, GREEN[Math.floor(R() * 5)]);
    }
  }

  // ---- lamp poles: signs, orange public bins, cables
  const lamps = STREET_PROPS.filter((p) => p.type === 'lamp');
  lamps.forEach((p) => {
    const o = here('lampsign', p.x, p.z, p.rot), r = R();
    if (r < 0.28) { part(o, 'cmetal', 'metal', [0, 3.1, 0.095], [0.62, 0.2, 0.02], rgb([0.08, 0.22, 0.6])); part(o, 'cmetal', 'metal', [0, 3.1, 0.105], [0.54, 0.12, 0.01], rgb([0.92, 0.92, 0.95])); }
    else if (r < 0.46) part(o, 'drum', 'metal', [0, 2.5, 0.095], [0.42, 0.015, 0.42], rgb([0.05, 0.16, 0.55]), { rot: [Math.PI / 2, 0, 0] });
    else if (r < 0.62) { const b = here('pbin', p.x + Math.cos(p.rot + 1.57) * 0.45, p.z - Math.sin(p.rot + 1.57) * 0.45, p.rot); S.cell(b, [part(b, 'cmetal', 'metal', [0, 0.38, 0], [0.4, 0.76, 0.4], rgb([0.95, 0.38, 0.05]), { hp: 90, solid: true })], { material: 'metal' }); litter(p.x, p.z, 1.3, 2); }
  });
  const head = (p) => ({ x: p.x + 0.2 * Math.cos(p.rot), y: hAt(p.x, p.z) + 5.3, z: p.z - 0.2 * Math.sin(p.rot) });
  const cable = (a, b) => {
    const A = head(a), B = head(b), len = Math.hypot(B.x - A.x, B.z - A.z);
    if (len < 3 || len > 21) return;
    const mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, mid = { x: mx, y: (A.y + B.y) / 2 - Math.min(0.6, len * 0.035), z: mz };
    const o = S.obj('cable', { x: mx, z: mz, rot: 0 }, 0);
    for (const [s, e] of [[A, mid], [mid, B]]) {
      _d.set(e.x - s.x, e.y - s.y, e.z - s.z); const l = _d.length(); _d.normalize(); _q.setFromUnitVectors(_z, _d);
      part(o, 'cmetal', 'metal', [(s.x + e.x) / 2 - mx, (s.y + e.y) / 2, (s.z + e.z) / 2 - mz], [0.022, 0.022, l], rgb([0.04, 0.04, 0.045]), { q: _q.clone(), hp: 10 });
    }
  };
  if (C.cables !== false) for (const a of lamps) for (const b of lamps) {
    if (a === b) continue;
    const dx = Math.abs(a.x - b.x), dz = b.z - a.z;
    if (dx < 0.5 && dz > 17 && dz < 19) cable(a, b);                    // along the avenues / streets
    else if (dz > 0 && Math.abs(Math.abs(a.x - b.x) - 11) < 0.5 && dz < 10 && a.x * b.x > 0 && Math.abs(a.x) < 60) cable(a, b);   // across the avenue
  }

  // ---- poster columns on the squares (collider on the base)
  for (const [x, z] of (C.columns ?? COLUMNS)) {
    const o = here('column', x, z, 0), base = part(o, 'drum', 'stone', [0, 1.5, 0], [1.2, 3.0, 1.2], rgb([0.16, 0.3, 0.24]), { hp: 300, solid: true });
    part(o, 'drum', 'stone', [0, 1.8, 0], [1.26, 1.5, 1.26], rgb(POSTER[Math.floor(R() * 5)]));
    part(o, 'drum', 'stone', [0, 3.1, 0], [1.4, 0.22, 1.4], rgb([0.12, 0.2, 0.17]));
    S.cell(o, [base], { cyl: { x, z, y0: o.y, y1: o.y + 3.0, r: 0.6 }, material: 'stone' });
  }

  // ---- extra planters with trees at the corners of the front squares, shrubs + weeds around all planters
  for (const [x, z] of (C.corners ?? CORNERS)) buildCityProp(S, { type: 'planter', x, z, rot: x }, rnd0 || R);
  for (const p of STREET_PROPS.filter((q) => q.type === 'planter').concat((C.corners ?? CORNERS).map(([x, z]) => ({ x, z })))) {
    for (let i = 0; i < 3; i++) { const a = R() * 6.28; green(p.x + Math.cos(a) * 1.0, p.z + Math.sin(a) * 1.0, 0.7 + R() * 0.6, 0.5 + R() * 0.5, GREEN[Math.floor(R() * 5)]); }
  }
  return { here, part, green, litter, R };   // helpers for b-city-detail.js
}
