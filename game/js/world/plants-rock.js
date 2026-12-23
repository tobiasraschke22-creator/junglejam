// Vegetation builders, part 2: faceted boulders and fallen logs (re-exported by plants.js).
import { cellUV } from './leafatlas.js';

const UVC = {};
const uvOf = (n) => (UVC[n] ??= cellUV(n));
const TAU = Math.PI * 2;

/** Faceted boulder. Returns { sx, sy, sz } half sizes (before rotation) for a collider. */
const _ico = new Map();
export function rock(b, THREE, x, y, z, rng, size, mossy = 0.5) {
  const sx = size * (0.9 + rng() * 0.5), sy = size * (0.55 + rng() * 0.35), sz = size * (0.9 + rng() * 0.5);
  const yaw = rng() * TAU, cs = Math.cos(yaw), sn = Math.sin(yaw);
  const dkey = size >= 1.1 ? 1 : 0;
  let geo = _ico.get(dkey);
  if (!geo) { geo = new THREE.IcosahedronGeometry(1, dkey); _ico.set(dkey, geo); }
  const p = geo.attributes.position;
  const disp = new Map();
  const key = (i) => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
  const [u0, v0, u1, v1] = uvOf('rock');
  const seed = Math.floor(rng() * 1e9);
  const rd = (k) => { let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i) + seed) | 0; h = Math.imul(h ^ (h >>> 15), 2246822507); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
  const world = [];
  for (let i = 0; i < p.count; i++) {
    const k = key(i);
    if (!disp.has(k)) disp.set(k, 0.78 + rd(k) * 0.4);
    const d = disp.get(k);
    const lx = p.getX(i) * sx * d, ly = p.getY(i) * sy * d, lz = p.getZ(i) * sz * d;
    world.push([x + lx * cs + lz * sn, y + ly + sy * 0.35, z - lx * sn + lz * cs]);
  }
  for (let t = 0; t < p.count; t += 3) {
    const A = world[t], B = world[t + 1], C = world[t + 2];
    let nx = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]);
    let ny = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]);
    let nz = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
    const il = 1 / Math.hypot(nx, ny, nz); nx *= il; ny *= il; nz *= il;
    const m = Math.max(0, ny - 0.35) * mossy;
    const col = [0.92 - m * 0.3, 0.92 - m * 0.04, 0.88 - m * 0.38];
    const ids = [A, B, C].map((q) => {
      const uu = (Math.abs(nx) > Math.abs(nz) ? q[2] : q[0]) * 0.22, vv = (Math.abs(ny) > 0.7 ? (Math.abs(nx) > Math.abs(nz) ? q[0] : q[2]) : q[1]) * 0.22;
      const rx = (q[0] - x) / sx, ry = (q[1] - y - sy * 0.35) / sy, rz = (q[2] - z) / sz, rl = 2.2 / (Math.hypot(rx, ry, rz) || 1);   // soft edges: facet normal bent towards the round one
      const mx = nx + rx * rl, my = ny + ry * rl, mz = nz + rz * rl, ml = 1 / (Math.hypot(mx, my, mz) || 1);
      return b.v(q[0], q[1], q[2], mx * ml, my * ml, mz * ml, u0 + (((uu % 1) + 1) % 1) * (u1 - u0), v0 + (((vv % 1) + 1) % 1) * (v1 - v0), col[0], col[1], col[2], 0);
    });
    b.tri(ids[0], ids[1], ids[2]);
  }
  return { hx: sx * 0.72, hy: sy * 0.7, hz: sz * 0.72, yaw, cy: y + sy * 0.35 };
}

/** Fallen log between two ground points (bark builder, tiling UVs). */
export function log(bb, x0, y0, z0, x1, y1, z1, r, sides = 6) {
  const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
  const dx = (x1 - x0) / L, dy = (y1 - y0) / L, dz = (z1 - z0) / L;
  let ax = -dz, az = dx; const al = 1 / (Math.hypot(ax, az) || 1); ax *= al; az *= al;
  const bx = dy * az, by = dz * ax - dx * az, bz = -dy * ax;
  const rings = Math.max(1, Math.round(L / 2));
  const urep = Math.max(1, Math.round((Math.PI * 2 * r) / 1.6));
  const rowIds = [];
  for (let k = 0; k <= rings; k++) {
    const t = k / rings, cx = x0 + (x1 - x0) * t, cy = y0 + (y1 - y0) * t + r * 0.55, cz = z0 + (z1 - z0) * t;
    const row = [];
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * TAU, c = Math.cos(a), s = Math.sin(a);
      const nx = ax * c + bx * s, ny = by * s, nz = az * c + bz * s;
      row.push(bb.v(cx + nx * r, cy + ny * r, cz + nz * r, nx, ny, nz, (i / sides) * urep, (t * L) / 1.6, 0.85, 0.8, 0.7, 0));
    }
    rowIds.push(row);
  }
  for (let k = 0; k < rings; k++) for (let i = 0; i < sides; i++) bb.quad(rowIds[k][i], rowIds[k + 1][i], rowIds[k + 1][i + 1], rowIds[k][i + 1]);
  for (const [row, s] of [[rowIds[0], -1], [rowIds[rings], 1]]) { // end caps
    const cc = bb.v(s < 0 ? x0 : x1, (s < 0 ? y0 : y1) + r * 0.55, s < 0 ? z0 : z1, dx * s, dy * s, dz * s, 0.5, 0.5, 0.6, 0.5, 0.4, 0);
    for (let i = 0; i < sides; i++) bb.tri(cc, row[i], row[i + 1]);
  }
}
