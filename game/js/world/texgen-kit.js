// Texture generator kit: tileable fbm noise, tile painting (canvas -> DataTexture with height in alpha), small helpers.
import * as THREE from 'three';
import { mulberry32 } from '../core/noise.js';

export const sm = (t) => t * t * (3 - 2 * t);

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

export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const hex = (h) => [(h >> 16 & 255), (h >> 8 & 255), (h & 255)];

/** Paint a tile: colour(u,v)->[r,g,b] 0..255. Optional 2D-canvas decoration pass. Alpha = height. */
export function makeTile(size, colorFn, decorate) {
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

export function toTexture(imageData, size, aniso, srgb = true) {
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
export function wrapped(c, size, x, y, r, fn) {
  for (const ox of [-size, 0, size]) {
    if (x + ox < -r || x + ox > size + r) continue;
    for (const oy of [-size, 0, size]) {
      if (y + oy < -r || y + oy > size + r) continue;
      fn(x + ox, y + oy);
    }
  }
}

export function leaf(c, x, y, len, wid, rot, fill, vein) {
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
