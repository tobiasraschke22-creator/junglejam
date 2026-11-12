// Frontlinie Nord fences (E4): pasture fences beside the farmland roads (runs of 45 m with gaps and wooden field gates), square yard
// fences around the farmsteads (gate gap in every side) and white garden fences in front of the town houses. Visual only (ExtraKit
// boxes / thin posts, no colliders, merged into the existing wood mesh = 0 extra draw calls). Data is computed once on first use.
import { mulberry32 } from '../../core/noise.js';
import { farmMask, townMask } from './zones.js';
import { BUILDINGS } from './buildings.js';
import { ROADS, hAt, loc, isFree, resample, hash2 } from './detail-geo.js';

const WOOD = [[1.0, 0.82, 0.6], [0.85, 0.72, 0.55], [0.72, 0.64, 0.54]], WHITE = [2.9, 2.8, 2.6];
const yawOf = (dx, dz) => Math.atan2(-dz, dx);                                        // ExtraKit box yaw for a world direction

let cache = null;
/** { runs: [{ pts: [[x, z], ...], tint, h }], gates: [{ x, z, dx, dz, open, tint }] } */
function plan() {
  if (cache) return cache;
  const runs = [], gates = [];
  const pasture = (line, ri) => {
    const pts = resample(line, 3);
    for (const side of [-1, 1]) {
      let run = null, was = false;
      pts.forEach((p) => {
        const x = p.x - p.tz * side * 5.4, z = p.z + p.tx * side * 5.4, blk = Math.floor(p.s / 45);
        const on = hash2(ri * 2 + (side > 0 ? 1 : 0), blk) < 0.48, ok = on && farmMask(x, z) > 0.8 && isFree(x, z, { road: 4.4, bm: 2.5, flag: 20, slope: 1.4 });
        if (ok) { (run ||= { pts: [], tint: WOOD[(ri + blk) % 3], h: 1.2 }).pts.push([x, z]); }
        else if (run) {
          if (run.pts.length >= 4) { runs.push(run); if (!on && was && hash2(ri, blk) < 0.5) { const q = run.pts[run.pts.length - 1]; gates.push({ x: q[0], z: q[1], dx: p.tx, dz: p.tz, open: side * 1.2, tint: run.tint }); } }
          run = null;
        }
        was = ok;
      });
      if (run && run.pts.length >= 4) runs.push(run);
    }
  };
  ROADS.forEach(pasture);

  // farmstead yards: bounding box of the cluster + 8 m, gate gap (8 m) in the middle of each side
  const farm = BUILDINGS.filter((b) => townMask(b.x, b.z) < 0.2), used = new Set();
  for (const b of farm) {
    if (used.has(b)) continue;
    const grp = farm.filter((o) => !used.has(o) && Math.hypot(o.x - b.x, o.z - b.z) < 38);
    grp.forEach((o) => used.add(o));
    if (grp.length < 2) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const o of grp) for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const [wx, wz] = loc(o, a * o.w / 2, c * o.d / 2);
      x0 = Math.min(x0, wx); x1 = Math.max(x1, wx); z0 = Math.min(z0, wz); z1 = Math.max(z1, wz);
    }
    x0 -= 8; x1 += 8; z0 -= 8; z1 += 8;
    const sides = [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]];
    sides.forEach(([ax, az, bx, bz], si) => {
      const len = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(len / 3)), dx = (bx - ax) / len, dz = (bz - az) / len;
      let run = null;
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, gap = Math.abs(t - 0.5) * len < 4;
        if (!gap && isFree(x, z, { road: 3.2, bm: 1.0, flag: 14, slope: 1.6 })) { (run ||= { pts: [], tint: WOOD[si % 3], h: 1.15 }).pts.push([x, z]); }
        else { if (run && run.pts.length >= 2) runs.push(run); run = null; }
      }
      if (run && run.pts.length >= 2) runs.push(run);
      const gx = (ax + bx) / 2 - dx * 4, gz = (az + bz) / 2 - dz * 4;
      if (isFree(gx, gz, { road: 2.5, bm: 1.0, flag: 14, slope: 1.6 })) gates.push({ x: gx, z: gz, dx, dz, open: si % 2 ? 1.25 : -1.25, tint: WOOD[si % 3] });
    });
  }

  // town gardens: low white fence along the street side of each town house, 2.2 m gap at the front path
  const rnd = mulberry32(4417);
  for (const b of BUILDINGS) {
    if (b.type !== 'townhouse' || rnd() < 0.15) continue;
    for (const s of [-1, 1]) {
      const pts = [];
      for (let lx = 1.1; lx <= b.w / 2 + 0.7; lx += 2) {
        const [x, z] = loc(b, s * lx, b.d / 2 + 2.4);
        if (isFree(x, z, { road: 2.2, bm: 0.8, flag: 11, slope: 1.2 })) pts.push([x, z]);
      }
      if (pts.length >= 2) runs.push({ pts, tint: WHITE, h: 0.8, low: true });
    }
  }
  cache = { runs, gates };
  return cache;
}

function post(k, x, z, h, tint, w = 0.075) {
  const y = hAt(x, z);
  k.cyl('wood', x, y - 0.25, z, y + h, w, { sides: 4, noCol: true, tint, urep: 1, vrep: 1 });
}

function run(k, r, low) {
  const P = r.pts;
  for (let i = 0; i < P.length; i++) post(k, P[i][0], P[i][1], r.h, r.tint);
  for (let i = 0; i + 1 < P.length; i++) {
    const [ax, az] = P[i], [bx, bz] = P[i + 1], dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), y = (hAt(ax, az) + hAt(bx, bz)) / 2;
    const levels = r.low || low ? [r.h * 0.62] : [r.h * 0.4, r.h * 0.82];
    for (const f of levels) k.box('wood', (ax + bx) / 2, y + f, (az + bz) / 2, len / 2, r.low ? 0.1 : 0.06, 0.025, yawOf(dx, dz), { tint: r.tint, noCol: true, uvScale: 1.3 });
  }
}

/** Wooden field gate: two tall posts 3.2 m apart, leaf (2 boards + 3 slats) hinged at the first post and swung open by `open` radians. */
function gate(k, g) {
  const ex = g.x + g.dx * 3.2, ez = g.z + g.dz * 3.2;
  post(k, g.x, g.z, 1.6, g.tint, 0.1); post(k, ex, ez, 1.6, g.tint, 0.1);
  const a = Math.atan2(g.dz, g.dx) + g.open, ldx = Math.cos(a), ldz = Math.sin(a), y = hAt(g.x, g.z);
  for (const f of [0.45, 1.05]) k.box('wood', g.x + ldx * 1.5, y + f, g.z + ldz * 1.5, 1.5, 0.07, 0.03, yawOf(ldx, ldz), { tint: g.tint, noCol: true, uvScale: 1.3 });
  for (const t of [0.15, 1.5, 2.85]) k.box('wood', g.x + ldx * t, y + 0.75, g.z + ldz * t, 0.04, 0.45, 0.03, yawOf(ldx, ldz), { tint: g.tint, noCol: true, uvScale: 1.3 });
}

/** Builds all fences into the ExtraKit k. low = single board per section (Niedrig). */
export function buildFences(k, low) {
  const p = plan();
  for (const r of p.runs) run(k, r, low);
  for (const g of p.gates) { gate(k, g); k.keep(g.x, g.z, 2); }
  return p.runs.length;
}
