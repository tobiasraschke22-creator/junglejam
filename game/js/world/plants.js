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
export function card(b, name, cx, cy, cz, a, u, hw, hh, n, tint, sway, aoBottom = 1, dome = 0) {
  const [u0, v0, u1, v1] = uvOf(name);
  const c = [[-1, -1, u0, v0, aoBottom], [1, -1, u1, v0, aoBottom], [1, 1, u1, v1, 1], [-1, 1, u0, v1, 1]];
  const ids = c.map(([sa, su, uu, vv, ao]) => b.v(
    cx + a[0] * hw * sa + u[0] * hh * su, cy + a[1] * hw * sa + u[1] * hh * su, cz + a[2] * hw * sa + u[2] * hh * su,
    n[0], n[1], n[2], uu, vv, tint[0] * ao, tint[1] * ao, tint[2] * ao, sway * (su > 0 ? 1 : 0.35)));
  if (dome > 0) {
    // Fold around a sunlit apex. Keep UVs and vertex order continuous at all four seams.
    const tip = b.v(cx,cy+dome,cz,0,1,0,(u0+u1)/2,(v0+v1)/2,
      tint[0]*1.15,tint[1]*1.1,tint[2],sway*0.68);
    for(let i=0;i<4;i++) b.tri(ids[i],ids[(i+1)%4],tip);
  } else b.quad(ids[0], ids[1], ids[2], ids[3]);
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
  // Three stylised growth habits, selected without consuming placement RNG.
  // Rain tree, kapok and narrow dipterocarp. Preserve trunk height and collision radius.
  const hash = Math.sin(x*12.98+z*78.23)*43758.54;
  const species = Math.floor((hash-Math.floor(hash))*3);
  const spread = [9.5,7.6,5.6][species];
  const depth = [4.1,8.5,11.8][species];
  const H = 22 + rng() * 14;
  const r0 = 0.85 + rng() * 0.5;
  const lean = rng() * H * 0.05, la = rng() * TAU;
  const tone = 0.85 + rng() * 0.3;
  const tint = [tone * [1.12,0.93,0.84][species], tone * (0.95 + rng() * 0.08), tone * [0.86,1.04,0.90][species]];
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
    const a = rng() * TAU, rr = Math.sqrt(rng()) * spread;
    const px = top[0] + Math.cos(a) * rr, pz = top[2] + Math.sin(a) * rr, py = top[1] + 1 - rng() * depth - rr * (species === 0 ? 0.16 : 0.43);
    const th = rng() * TAU, tilt = (rng() - 0.42) * 1.28, ct = Math.cos(tilt);
    const ax = [Math.cos(th), 0, Math.sin(th)], up = [-Math.sin(th) * ct, Math.sin(tilt), Math.cos(th) * ct];
    const size = (3.2 + rng() * 2.8) * [1.09,1,0.88][species];
    const n = [px - top[0], py - top[1] + 4, pz - top[2]];
    const nl = 1 / Math.max(0.001,Math.hypot(n[0], n[1], n[2]));
    const sh = g * (0.80 + rng() * 0.28) * (1 + 0.032 * (py - top[1] + 4));
    card(b, 'canopy', px, py, pz, ax, up, size, size, [n[0] * nl, n[1] * nl, n[2] * nl], [sh * [1.13,0.86,0.77][species], sh, sh * [0.65,0.95,1.11][species]], 0.5, 0.84, detail < 0.6 ? 0 : size * ([0.23,0.39,0.53][species] + 0.08 * Math.cos(a)));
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

export { rock, log } from './plants-rock.js';
