// Procedural, tileable ground / stone textures (no image files). All textures are DataTextures
// with the surface "height" stored in alpha (used for bump + height-based layer blending).
import * as THREE from 'three';
import { mulberry32 } from '../core/noise.js';

/** Periodic value-noise lattice sampler. */
function lattice(p, rng) {
  const a = new Float32Array(p * p);
  for (let i = 0; i < a.length; i++) a[i] = rng();
  return a;
}
const sm = (t) => t * t * (3 - 2 * t);

/** Tileable fbm. Returns fn(u,v) for u,v in [0,1) -> [0,1]. basePeriod cells across the tile. */
export function tileFbm(seed, basePeriod = 4, octaves = 5, gain = 0.5, ax = 1, az = 1) {
  const rng = mulberry32(seed);
  const levels = [];
  for (let o = 0; o < octaves; o++) {
    const px = Math.max(1, Math.round(basePeriod * ax * (1 << o))), pz = Math.max(1, Math.round(basePeriod * az * (1 << o)));
    const a = new Float32Array(px * pz);
    for (let i = 0; i < a.length; i++) a[i] = rng();
    levels.push({ px, pz, a });
  }
  let norm = 0, amp = 1;
  for (let o = 0; o < octaves; o++) { norm += amp; amp *= gain; }
  return (u, v) => {
    let s = 0, amp = 1;
    for (const L of levels) {
      const x = u * L.px, z = v * L.pz;
      const ix = Math.floor(x), iz = Math.floor(z);
      const fx = sm(x - ix), fz = sm(z - iz);
      const x0 = ((ix % L.px) + L.px) % L.px, x1 = (x0 + 1) % L.px;
      const z0 = ((iz % L.pz) + L.pz) % L.pz, z1 = (z0 + 1) % L.pz;
      const a = L.a[z0 * L.px + x0], b = L.a[z0 * L.px + x1], c = L.a[z1 * L.px + x0], d = L.a[z1 * L.px + x1];
      s += (a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz) * amp;
      amp *= gain;
    }
    return s / norm;
  };
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hex = (h) => [(h >> 16 & 255), (h >> 8 & 255), (h & 255)];

/** Paint a tile: colour(u,v)->[r,g,b] 0..255. Optional 2D-canvas decoration pass. Alpha = height. */
function makeTile(size, colorFn, decorate) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const c = cv.getContext('2d', { willReadFrequently: true });
  const img = c.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const col = colorFn(x / size, y / size);
      const i = (y * size + x) * 4;
      d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  if (decorate) decorate(c, size);
  const out = c.getImageData(0, 0, size, size);
  const o = out.data;
  for (let i = 0; i < o.length; i += 4) {
    // alpha = luminance based height
    o[i + 3] = Math.min(255, (o[i] * 0.3 + o[i + 1] * 0.5 + o[i + 2] * 0.2) * 1.15);
  }
  return out;
}

function toTexture(imageData, size, aniso, srgb = true) {
  const t = new THREE.DataTexture(new Uint8Array(imageData.data.buffer.slice(0)), size, size, THREE.RGBAFormat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

/** Draw `fn` at the 3x3 wrapped positions so decorations tile seamlessly. */
function wrapped(c, size, x, y, r, fn) {
  for (const ox of [-size, 0, size]) {
    if (x + ox < -r || x + ox > size + r) continue;
    for (const oy of [-size, 0, size]) {
      if (y + oy < -r || y + oy > size + r) continue;
      fn(x + ox, y + oy);
    }
  }
}

function leaf(c, x, y, len, wid, rot, fill, vein) {
  c.save();
  c.translate(x, y); c.rotate(rot);
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(-len / 2, 0);
  c.quadraticCurveTo(0, -wid, len / 2, 0);
  c.quadraticCurveTo(0, wid, -len / 2, 0);
  c.fill();
  if (vein) { c.strokeStyle = vein; c.lineWidth = Math.max(0.6, wid * 0.12); c.beginPath(); c.moveTo(-len / 2, 0); c.lineTo(len / 2, 0); c.stroke(); }
  c.restore();
}

export function buildGroundTextures(size, aniso) {
  const S = size;
  const k = S / 256;
  const T = {};

  // ---- grass (jungle floor grass + moss) -------------------------------------------------
  {
    const f1 = tileFbm(11, 3, 5), f2 = tileFbm(12, 14, 3), f3 = tileFbm(13, 26, 2);
    const dk = hex(0x2b4318), md = hex(0x4d6f26), lt = hex(0x82a23c), dry = hex(0x7b7a3a);
    const img = makeTile(S, (u, v) => {
      const n = f1(u, v), st = f2(u, v) * 0.6 + f3(u, v) * 0.4;
      let c = mix3(dk, md, clamp01(n * 1.3 - 0.1));
      c = mix3(c, lt, clamp01((st - 0.45) * 2.2));
      c = mix3(c, dry, clamp01((f1(u * 2 % 1, v * 2 % 1) - 0.62) * 3) * 0.5);
      const g = 0.85 + st * 0.3;
      return [c[0] * g, c[1] * g, c[2] * g];
    }, (c) => {
      const rng = mulberry32(5);
      for (let i = 0; i < 260 * k * k; i++) {
        const x = rng() * S, y = rng() * S, a = rng() * 6.28;
        const col = rng() < 0.5 ? 'rgba(30,50,14,0.5)' : 'rgba(150,175,70,0.45)';
        wrapped(c, S, x, y, 8 * k, (px, py) => { c.strokeStyle = col; c.lineWidth = 1 * k; c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a) * 7 * k, py + Math.sin(a) * 7 * k - 2 * k); c.stroke(); });
      }
    });
    T.grass = toTexture(img, S, aniso);
  }

  // ---- soil with leaf litter -------------------------------------------------------------
  {
    const f1 = tileFbm(21, 4, 5), f2 = tileFbm(22, 16, 3);
    const dk = hex(0x241a10), md = hex(0x4a3623), lt = hex(0x6b4f33);
    const img = makeTile(S, (u, v) => {
      const n = f1(u, v), m = f2(u, v);
      let c = mix3(dk, md, clamp01(n * 1.4 - 0.1));
      c = mix3(c, lt, clamp01((m - 0.5) * 2.0) * 0.6);
      return c;
    }, (c) => {
      const rng = mulberry32(9);
      const cols = ['#7a5326', '#8c6a2e', '#5b3d1a', '#6d6a2c', '#9a7a3a', '#3c2a14', '#4f6a24'];
      for (let i = 0; i < 520 * k * k; i++) {
        const x = rng() * S, y = rng() * S, len = (5 + rng() * 9) * k, wid = len * (0.25 + rng() * 0.15), rot = rng() * 6.28;
        const col = cols[Math.floor(rng() * cols.length)];
        c.globalAlpha = 0.55 + rng() * 0.4;
        wrapped(c, S, x, y, len, (px, py) => leaf(c, px, py, len, wid, rot, col, 'rgba(30,20,10,0.5)'));
      }
      c.globalAlpha = 1;
      for (let i = 0; i < 90 * k * k; i++) { // twigs
        const x = rng() * S, y = rng() * S, a = rng() * 6.28, l = (6 + rng() * 14) * k;
        wrapped(c, S, x, y, l, (px, py) => { c.strokeStyle = 'rgba(40,28,16,0.8)'; c.lineWidth = 1.2 * k; c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); c.stroke(); });
      }
    });
    T.soil = toTexture(img, S, aniso);
  }

  // ---- mud (wet, cracked) ----------------------------------------------------------------
  {
    const f1 = tileFbm(31, 3, 5), f2 = tileFbm(32, 10, 4);
    const dk = hex(0x2a2016), md = hex(0x4a3a28), lt = hex(0x6a5a42);
    const img = makeTile(S, (u, v) => {
      const n = f1(u, v), r = Math.abs(f2(u, v) - 0.5) * 2; // ridged -> cracks where r small
      let c = mix3(dk, md, clamp01(n * 1.5));
      c = mix3(c, lt, clamp01((n - 0.55) * 2.5) * 0.7);
      const crack = clamp01((0.05 - r) * 18);
      return mix3(c, [20, 14, 8], crack * 0.5);
    }, (c) => {
      const rng = mulberry32(13);
      for (let i = 0; i < 120 * k * k; i++) { // pebbles / puddle glints
        const x = rng() * S, y = rng() * S, r = (1 + rng() * 2.5) * k;
        wrapped(c, S, x, y, r, (px, py) => { c.fillStyle = rng() < 0.5 ? 'rgba(120,110,95,0.7)' : 'rgba(30,24,16,0.6)'; c.beginPath(); c.arc(px, py, r, 0, 6.28); c.fill(); });
      }
    });
    T.mud = toTexture(img, S, aniso);
  }

  // ---- rock (layered, cracked) -----------------------------------------------------------
  {
    const f1 = tileFbm(41, 3, 6), f2 = tileFbm(42, 6, 5, 0.55), f3 = tileFbm(43, 9, 4);
    const dk = hex(0x2c2926), md = hex(0x4d4942), lt = hex(0x6f695c), moss = hex(0x4a5e2c);
    const img = makeTile(S, (u, v) => {
      const n = f1(u, v), st = f2(u, v), r = Math.abs(f3(u, v) - 0.5) * 2;
      let c = mix3(dk, md, clamp01(n * 1.5 - 0.1));
      c = mix3(c, lt, clamp01((st - 0.5) * 2.4) * 0.8);
      c = mix3(c, moss, clamp01((n - 0.66) * 3.5) * 0.55);
      const crack = clamp01((0.045 - r) * 22);
      return mix3(c, [22, 20, 18], crack * 0.8);
    });
    T.rock = toTexture(img, S, aniso);
  }

  // ---- worn dirt (lanes, bases) ----------------------------------------------------------
  {
    const f1 = tileFbm(51, 4, 5), f2 = tileFbm(52, 18, 3);
    const dk = hex(0x6a4c30), md = hex(0x927052), lt = hex(0xb59a76);
    const img = makeTile(S, (u, v) => {
      const n = f1(u, v), m = f2(u, v);
      let c = mix3(dk, md, clamp01(n * 1.5 - 0.1));
      c = mix3(c, lt, clamp01((m - 0.55) * 2.5) * 0.7);
      return c;
    }, (c) => {
      const rng = mulberry32(17);
      for (let i = 0; i < 260 * k * k; i++) { // pebbles
        const x = rng() * S, y = rng() * S, r = (0.8 + rng() * 2.2) * k;
        wrapped(c, S, x, y, r, (px, py) => {
          c.fillStyle = rng() < 0.5 ? 'rgba(190,170,140,0.75)' : 'rgba(70,52,36,0.65)';
          c.beginPath(); c.ellipse(px, py, r, r * 0.75, rng() * 3, 0, 6.28); c.fill();
        });
      }
      for (let i = 0; i < 60 * k * k; i++) { // sparse leaf bits on the trail
        const x = rng() * S, y = rng() * S, len = (4 + rng() * 5) * k;
        wrapped(c, S, x, y, len, (px, py) => leaf(c, px, py, len, len * 0.3, rng() * 6.28, 'rgba(110,86,40,0.8)', null));
      }
    });
    T.dirt = toTexture(img, S, aniso);
  }

  // ---- macro colour variation (large scale, single channel in R) -------------------------
  {
    const f = tileFbm(61, 3, 4), g = tileFbm(62, 7, 3);
    const img = makeTile(Math.min(S, 256), (u, v) => {
      const n = clamp01(f(u, v) * 0.7 + g(u, v) * 0.5 - 0.1) * 255;
      return [n, n, n];
    });
    T.macro = toTexture(img, Math.min(S, 256), aniso, false);
  }
  return T;
}

/** Stone block texture (temple): mortar lines + weathering. Alpha = height. */
export function buildStoneTexture(size, aniso) {
  const S = size, k = S / 256;
  const f1 = tileFbm(71, 5, 5), f2 = tileFbm(72, 14, 3), f3 = tileFbm(73, 3, 4);
  const dk = hex(0x8a8274), md = hex(0xb3ab98), lt = hex(0xd6cfba), moss = hex(0x5d7436);
  const rows = 4, cols = 3;
  const img = makeTile(S, (u, v) => {
    const row = Math.floor(v * rows), vv = v * rows - row;
    const off = row % 2 ? 0.5 : 0;
    const uu = ((u * cols + off) % 1 + 1) % 1;
    const blockId = (Math.floor(u * cols + off) + row * 7) % 5;
    const mortar = Math.min(vv, 1 - vv, uu * 0.9, (1 - uu) * 0.9);
    const m = clamp01(mortar * 18);
    const n = f1(u, v), w = f2(u, v), big = f3(u, v);
    let c = mix3(dk, md, clamp01(n * 1.3));
    c = mix3(c, lt, clamp01((w - 0.5) * 2) * 0.5);
    const shade = 0.88 + blockId * 0.05;
    c = [c[0] * shade, c[1] * shade, c[2] * shade];
    c = mix3(c, moss, clamp01((big - 0.58) * 3) * 0.5 * (0.5 + n));
    return mix3([40, 36, 30], c, m);
  }, (c) => {
    const rng = mulberry32(19);
    for (let i = 0; i < 70 * k * k; i++) { // pits & chips
      const x = rng() * S, y = rng() * S, r = (0.5 + rng() * 1.1) * k;
      wrapped(c, S, x, y, r, (px, py) => { c.fillStyle = 'rgba(40,34,26,0.35)'; c.beginPath(); c.arc(px, py, r, 0, 6.28); c.fill(); });
    }
  });
  return toTexture(img, S, aniso);
}

/** Tileable water normal map (RGB = normal, linear). */
export function buildWaterNormals(size, aniso) {
  const f = tileFbm(81, 6, 5, 0.55), g = tileFbm(82, 14, 3, 0.5);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = f(x / size, y / size) + g(x / size, y / size) * 0.4;
  const data = new Uint8Array(size * size * 4);
  const k = 5.0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const l = h[y * size + (x + size - 1) % size], r = h[y * size + (x + 1) % size];
      const u = h[((y + size - 1) % size) * size + x], d = h[((y + 1) % size) * size + x];
      let nx = (l - r) * k, ny = (u - d) * k, nz = 1;
      const il = 1 / Math.hypot(nx, ny, nz);
      const i = (y * size + x) * 4;
      data[i] = (nx * il * 0.5 + 0.5) * 255; data[i + 1] = (ny * il * 0.5 + 0.5) * 255; data[i + 2] = (nz * il * 0.5 + 0.5) * 255;
      data[i + 3] = clamp01(h[y * size + x] * 0.7) * 255;
    }
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
}

/** Weathered wood (grain runs along U). Alpha = height. */
export function buildWoodTexture(size, aniso) {
  const S = size, k = S / 256;
  const f1 = tileFbm(91, 3, 4, 0.5, 0.34, 3), f2 = tileFbm(92, 2, 3, 0.55, 0.5, 40), f3 = tileFbm(93, 6, 3, 0.5, 0.5, 6);
  const dk = hex(0x4b3a29), md = hex(0x7d6a52), lt = hex(0xa89577), grey = hex(0x8d8a80);
  const img = makeTile(S, (u, v) => {
    const n = f1(u, v), g = f2(u, v), w = f3(u, v);
    let c = mix3(dk, md, clamp01(n * 1.2 + g * 0.5 - 0.15));
    c = mix3(c, lt, clamp01((g - 0.55) * 2.2) * 0.6);
    c = mix3(c, grey, clamp01((w - 0.5) * 2) * 0.35); // sun-bleached weathering
    return c;
  }, (c) => {
    const rng = mulberry32(31);
    for (let i = 0; i < 3; i++) { // knots
      const x = rng() * S, y = rng() * S, r = (3 + rng() * 4) * k;
      wrapped(c, S, x, y, r * 2, (px, py) => {
        c.strokeStyle = 'rgba(35,25,16,0.55)'; c.lineWidth = 1.2 * k;
        for (let j = 1; j < 4; j++) { c.beginPath(); c.ellipse(px, py, r * j * 0.7, r * j * 0.4, 0, 0, 6.28); c.stroke(); }
        c.fillStyle = 'rgba(30,20,12,0.6)'; c.beginPath(); c.ellipse(px, py, r * 0.5, r * 0.3, 0, 0, 6.28); c.fill();
      });
    }
  });
  return toTexture(img, S, aniso);
}
