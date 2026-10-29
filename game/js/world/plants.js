// Procedural plant generators. Each writes geometry into a MeshBuilder (world space).
// Leaves are alpha-tested cards textured from the leaf atlas; trunks use the bark cell.
import { cellUV } from './leafatlas.js';

const UVC = {};
const uvOf = (n) => (UVC[n] ??= cellUV(n));
const TAU = Math.PI * 2;

/** Arching frond / leaf: `segs` segments from the base along yaw, rising by pitch0 and drooping. */
export function frond(b, name, bx, by, bz, yaw, len, wid, pitch0, droop, segs, tint, sway, ao = 0.55) {
  const [u0, v0, u1, v1] = uvOf(name);
  const dx = Math.cos(yaw), dz = Math.sin(yaw), rx = -dz, rz = dx;
  let px = bx, py = by, pz = bz, prevL = -1, prevR = -1;
  for (let k = 0; k <= segs; k++) {
    const t = k / segs;
    const pitch = pitch0 - droop * t;
    const tx = Math.cos(pitch) * dx, ty = Math.sin(pitch), tz = Math.cos(pitch) * dz;
    let nx = -rz * ty, ny = rz * tx - rx * tz, nz = rx * ty;
    const il = 1 / Math.hypot(nx, ny, nz); nx *= il; ny *= il; nz *= il;
    const shade = ao + (1 - ao) * Math.min(1, t * 1.6);
    const hw = wid * 0.5, lift = wid * 0.07;
    const s = sway * t * t;
    const L = b.v(px - rx * hw, py + lift, pz - rz * hw, nx, ny, nz, u0, v0 + t * (v1 - v0), tint[0] * shade, tint[1] * shade, tint[2] * shade, s);
    const R = b.v(px + rx * hw, py + lift, pz + rz * hw, nx, ny, nz, u1, v0 + t * (v1 - v0), tint[0] * shade, tint[1] * shade, tint[2] * shade, s);
    if (k > 0) b.quad(prevL, prevR, R, L);
    prevL = L; prevR = R;
    const pm = pitch0 - droop * (t + 0.5 / segs), st = len / segs;
    px += Math.cos(pm) * dx * st; py += Math.sin(pm) * st; pz += Math.cos(pm) * dz * st;
  }
}

/** Flat card centred at c with right axis a and up axis u (unit vectors), half sizes hw/hh. */
export function card(b, name, cx, cy, cz, a, u, hw, hh, n, tint, sway, aoBottom = 1) {
  const [u0, v0, u1, v1] = uvOf(name);
  const c = [[-1, -1, u0, v0, aoBottom], [1, -1, u1, v0, aoBottom], [1, 1, u1, v1, 1], [-1, 1, u0, v1, 1]];
  const ids = c.map(([sa, su, uu, vv, ao]) => b.v(
    cx + a[0] * hw * sa + u[0] * hh * su, cy + a[1] * hw * sa + u[1] * hh * su, cz + a[2] * hw * sa + u[2] * hh * su,
    n[0], n[1], n[2], uu, vv, tint[0] * ao, tint[1] * ao, tint[2] * ao, sway * (su > 0 ? 1 : 0.35)));
  b.quad(ids[0], ids[1], ids[2], ids[3]);
}

function randUnit(rng) {
  const z = rng() * 2 - 1, a = rng() * TAU, r = Math.sqrt(1 - z * z);
  return [r * Math.cos(a), z, r * Math.sin(a)];
}

/** Trunk piece (bark builder: tiling bark texture, ~1.6 m per repeat). Returns the top centre. */
export function trunk(bb, x, y, z, h, rFn, leanX, leanZ, sides, segLen, tint) {
  const segs = Math.max(1, Math.round(h / segLen));
  const c = (t) => [x + leanX * t * t, y + h * t, z + leanZ * t * t];
  const urep = Math.max(1, Math.round((Math.PI * 2 * rFn(h * 0.15)) / 1.6));
  for (let s = 0; s < segs; s++) {
    const rows = [];
    for (let j = 0; j < 2; j++) {
      const t = (s + j) / segs, [cx, cy, cz] = c(t), r = rFn(t * h);
      const row = [];
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * TAU, sn = Math.sin(a), cs = Math.cos(a);
        const ao = 0.62 + 0.38 * Math.min(1, t * 5);
        row.push(bb.v(cx + cs * r, cy, cz + sn * r, cs, 0.1, sn, (i / sides) * urep, (cy - y) / 1.6, tint[0] * ao, tint[1] * ao, tint[2] * ao, 0));
      }
      rows.push(row);
    }
    for (let i = 0; i < sides; i++) bb.quad(rows[0][i], rows[1][i], rows[1][i + 1], rows[0][i + 1]);
  }
  return c(1);
}

/** Giant rainforest tree. Returns { r (collision radius), top: y of crown }. */
export function bigTree(b, bb, x, y, z, rng, detail = 1) {
  const H = 22 + rng() * 14;
  const r0 = 0.85 + rng() * 0.5;
  const lean = rng() * H * 0.05, la = rng() * TAU;
  const tone = 0.85 + rng() * 0.3;
  const tint = [tone, tone * (0.95 + rng() * 0.08), tone * 0.95];
  const rFn = (hh) => r0 * (1 - 0.42 * (hh / H)) * (1 + 0.4 * Math.max(0, 1 - hh / 2.4));
  const top = trunk(bb, x, y - 0.3, z, H + 0.3, rFn, Math.cos(la) * lean, Math.sin(la) * lean, detail > 0.6 ? 8 : 6, 5.5, tint);

  // buttress roots (bark texture, positional UVs)
  const nf = detail > 0.6 ? 6 : 4, a0 = rng() * TAU;
  for (let f = 0; f < nf; f++) {
    const a = a0 + (f / nf) * TAU + (rng() - 0.5) * 0.5, d = [Math.cos(a), Math.sin(a)], l = [-d[1], d[0]];
    const out = r0 * 1.15 + 1.3 + rng() * 1.3, ht = 3 + rng() * 2.2, w = 0.45 + rng() * 0.3;
    const T = bb.v(x + d[0] * r0 * 0.9, y + ht, z + d[1] * r0 * 0.9, 0, 1, 0, 0.5, ht / 1.6, 0.9, 0.9, 0.9);
    const O = bb.v(x + d[0] * out, y - 0.15, z + d[1] * out, d[0], 0.4, d[1], 0.5, 0, 0.55, 0.55, 0.55);
    const A = bb.v(x + d[0] * r0 * 1.05 + l[0] * w, y - 0.15, z + d[1] * r0 * 1.05 + l[1] * w, l[0], 0.3, l[1], 0, 0.6, 0.6, 0.6, 0.6);
    const B = bb.v(x + d[0] * r0 * 1.05 - l[0] * w, y - 0.15, z + d[1] * r0 * 1.05 - l[1] * w, -l[0], 0.3, -l[1], 1.2, 0.6, 0.6, 0.6, 0.6);
    bb.tri(T, A, O); bb.tri(T, O, B);
  }

  // crown
  const nc = Math.round((12 + rng() * 5) * (0.55 + detail * 0.6));
  const g = 0.8 + rng() * 0.25;
  for (let i = 0; i < nc; i++) {
    const a = rng() * TAU, rr = Math.sqrt(rng()) * 7.5;
    const px = top[0] + Math.cos(a) * rr, pz = top[2] + Math.sin(a) * rr, py = top[1] - 7 + rng() * 8 - rr * 0.22;
    const th = rng() * TAU, tilt = (rng() - 0.35) * 0.9, ct = Math.cos(tilt);
    const ax = [Math.cos(th), 0, Math.sin(th)], up = [-Math.sin(th) * ct, Math.sin(tilt), Math.cos(th) * ct];
    const size = 3.2 + rng() * 2.8;
    const n = [px - top[0], py - top[1] + 4, pz - top[2]];
    const nl = 1 / Math.hypot(n[0], n[1], n[2]);
    const sh = g * (0.85 + rng() * 0.3);
    card(b, 'canopy', px, py, pz, ax, up, size, size, [n[0] * nl, n[1] * nl, n[2] * nl], [sh * 0.95, sh, sh * 0.85], 0.5, 0.9);
  }
  // mid-level leaf clusters along the upper trunk (seen from the ground as the canopy layer)
  const nm = detail < 0.6 ? 0 : Math.round(5 * detail);
  for (let i = 0; i < nm; i++) {
    const a = rng() * TAU, rr = 2 + rng() * 3.5, hy = H * (0.5 + rng() * 0.35);
    const px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr, th = rng() * TAU, sz = 2 + rng() * 1.6;
    const n = [Math.cos(a), 0.5, Math.sin(a)], nl2 = 1 / Math.hypot(...n);
    card(b, 'canopy', px, y + hy, pz, [Math.cos(th), 0, Math.sin(th)], [-Math.sin(th) * 0.9, 0.42, Math.cos(th) * 0.9], sz, sz, [n[0] * nl2, n[1] * nl2, n[2] * nl2], [g * 0.9, g * 0.95, g * 0.8], 0.4, 0.8);
  }
  // hanging lianas
  const nl = rng() < 0.8 ? 1 + Math.floor(rng() * 3 * detail * detail) : 0;
  for (let i = 0; i < nl; i++) {
    const a = rng() * TAU, rr = 1.2 + rng() * 2.4;
    hang(b, top[0] + Math.cos(a) * rr, top[2] + Math.sin(a) * rr, y + 1 + rng() * 5, top[1] - 4 - rng() * 5, rng);
  }
  return { r: r0 * 1.05, top: top[1], H };
}

/** Hanging liana strand from yTop down to yBottom. */
export function hang(b, x, z, yBottom, yTop, rng) {
  const seg = 2.2, n = Math.max(1, Math.round((yTop - yBottom) / seg)), s = (yTop - yBottom) / n;
  const a = rng() * TAU, ax = Math.cos(a), az = Math.sin(a);
  const sh = 0.8 + rng() * 0.3;
  for (let i = 0; i < n; i++) {
    const yb = yBottom + i * s + s * 0.5;
    card(b, 'liana', x, yb, z, [ax, 0, az], [0, 1, 0], 0.75, s * 0.5, [0, 0.6, 0.8], [sh, sh, sh * 0.9], 0.18 * (i / n + 0.3), 0.9);
  }
}

export function palm(b, bb, x, y, z, rng, detail = 1) {
  const H = 6.5 + rng() * 5, la = rng() * TAU, lean = 0.6 + rng() * 2.2;
  const tone = 0.95 + rng() * 0.25;
  const top = trunk(bb, x, y - 0.2, z, H, (hh) => 0.24 - 0.09 * (hh / H), Math.cos(la) * lean, Math.sin(la) * lean, 5, 3, [tone * 1.1, tone * 1.05, tone * 0.9]);
  const n = Math.round((9 + rng() * 3) * (0.6 + detail * 0.5));
  const g = 0.85 + rng() * 0.25;
  for (let i = 0; i < n; i++) {
    const yaw = (i / n) * TAU + rng() * 0.5;
    frond(b, 'palm', top[0], top[1], top[2], yaw, 3.3 + rng() * 1.5, 2.4 + rng() * 0.6, 0.55 + rng() * 0.6, 1.6 + rng() * 0.7, detail < 0.6 ? 2 : 4, [g * 0.95, g, g * 0.85], 0.35, 0.8);
  }
  return { r: 0.3, top: top[1] };
}

export function banana(b, bb, x, y, z, rng, detail = 1) {
  const H = 1.4 + rng() * 1.2;
  const top = trunk(bb, x, y - 0.1, z, H, (hh) => 0.17 - 0.05 * (hh / H), (rng() - 0.5) * 0.3, (rng() - 0.5) * 0.3, 5, 2.5, [0.8, 1.0, 0.55]);
  const n = 6 + Math.floor(rng() * 3);
  const g = 0.85 + rng() * 0.25;
  for (let i = 0; i < n; i++) {
    const len = 2.1 + rng() * 1.1;
    frond(b, 'banana', top[0], top[1], top[2], (i / n) * TAU + rng() * 0.6, len, len * 0.5, 0.75 + rng() * 0.5, 1.5 + rng() * 0.6, detail < 0.6 ? 2 : 3, [g, g, g * 0.85], 0.25, 0.75);
  }
  return { x: top[0], z: top[2], r: 1.9, h: 2.4 + H * 0.5 };
}

export function fern(b, x, y, z, rng, scale = 1, detail = 1) {
  const n = detail < 0.6 ? 5 + Math.floor(rng() * 2) : 7 + Math.floor(rng() * 4);
  const segs = detail < 0.6 ? 1 : 2;
  const g = 0.8 + rng() * 0.35;
  for (let i = 0; i < n; i++) {
    const len = (0.85 + rng() * 0.75) * scale;
    frond(b, 'fern', x, y, z, (i / n) * TAU + rng() * 0.6, len, len * 0.85, 0.75 + rng() * 0.55, 1.3 + rng() * 0.7, segs, [g, g, g * 0.9], 0.07, 0.6);
  }
  return { r: 1.1 * scale, h: 0.9 * scale };
}

export function bush(b, x, y, z, rng, scale = 1) {
  const n = 7 + Math.floor(rng() * 3);
  const g = 0.75 + rng() * 0.35;
  const cy = y + 0.75 * scale;
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU, r = rng() * 0.55 * scale;
    const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, py = y + (0.2 + rng() * 1.0) * scale;
    const ax = randUnit(rng); const ay = randUnit(rng);
    const dotp = ax[0] * ay[0] + ax[1] * ay[1] + ax[2] * ay[2];
    const up = [ay[0] - ax[0] * dotp, ay[1] - ax[1] * dotp, ay[2] - ax[2] * dotp];
    const ul = 1 / Math.hypot(...up); up[0] *= ul; up[1] *= ul; up[2] *= ul;
    const n3 = [px - x, py - cy + 0.4, pz - z];
    const nl = 1 / Math.hypot(...n3);
    const s = (0.65 + rng() * 0.5) * scale;
    card(b, 'bush', px, py, pz, ax, up, s, s, [n3[0] * nl, n3[1] * nl, n3[2] * nl], [g, g, g * 0.9], 0.12, 0.65);
  }
  return { r: 1.1 * scale, h: 1.5 * scale };
}

/** Cheap bush: three crossed cards (used on the low preset to keep the jungle dense). */
export function bushLite(b, x, y, z, rng, scale = 1) {
  const g = 0.75 + rng() * 0.35, s = (0.8 + rng() * 0.4) * scale, a0 = rng() * Math.PI;
  for (let i = 0; i < 2; i++) {
    const a = a0 + i * 1.57;
    card(b, 'bush', x, y + s * 0.75, z, [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], s * 1.05, s * 0.8, [0, 1, 0], [g, g, g * 0.9], 0.1, 0.6);
  }
  card(b, 'bush', x, y + s * 1.0, z, [Math.cos(a0), 0, Math.sin(a0)], [-Math.sin(a0), 0, Math.cos(a0)], s * 0.95, s * 0.95, [0, 1, 0], [g, g, g * 0.9], 0.1, 0.9);
}

export function broadleaf(b, x, y, z, rng) {
  const n = 3 + Math.floor(rng() * 3);
  const g = 0.85 + rng() * 0.25;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rng(), tilt = 0.45 + rng() * 0.4, s = 0.55 + rng() * 0.35;
    const ox = Math.cos(a) * 0.25, oz = Math.sin(a) * 0.25;
    const up = [Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt)];
    card(b, 'broad', x + ox + up[0] * s * 1.1, y + up[1] * s * 1.1, z + oz + up[2] * s * 1.1, [-Math.sin(a), 0, Math.cos(a)], up, s * 0.9, s * 1.1, [up[0] * 0.5, 0.85, up[2] * 0.5], [g, g, g], 0.1, 0.6);
  }
}

export function flowerPlant(b, x, y, z, rng) {
  const s = 0.7 + rng() * 0.4;
  for (let i = 0; i < 2; i++) {
    const a = rng() * Math.PI + i * 1.57;
    card(b, 'flower', x, y + s * 0.55, z, [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], s * 0.55, s * 0.6, [0, 1, 0], [1, 1, 1], 0.12, 0.75);
  }
}

export function tuft(b, x, y, z, rng, scale = 1) {
  const g = 0.8 + rng() * 0.4, s = (0.5 + rng() * 0.35) * scale, a0 = rng() * Math.PI;
  for (let i = 0; i < 2; i++) {
    const a = a0 + i * 1.3;
    card(b, 'grass', x, y + s * 0.42, z, [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], s * 0.62, s * 0.5, [0, 1, 0], [g, g, g * 0.8], 0.14, 0.7);
  }
}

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
    const col = [0.9 - m * 0.35, 0.9 + m * 0.05, 0.85 - m * 0.4];
    const ids = [A, B, C].map((q) => {
      const uu = (Math.abs(nx) > Math.abs(nz) ? q[2] : q[0]) * 0.22, vv = (Math.abs(ny) > 0.7 ? (Math.abs(nx) > Math.abs(nz) ? q[0] : q[2]) : q[1]) * 0.22;
      return b.v(q[0], q[1], q[2], nx, ny, nz, u0 + (((uu % 1) + 1) % 1) * (u1 - u0), v0 + (((vv % 1) + 1) % 1) * (v1 - v0), col[0], col[1], col[2], 0);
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
