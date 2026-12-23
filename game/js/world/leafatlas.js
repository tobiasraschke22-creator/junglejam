// Procedural vegetation atlas (4x4 cells) drawn with the 2D canvas API: bark, fern, palm frond,
// canopy leaves, banana leaf, bush, liana, grass tuft, rock, broad leaf, flowers.
// RGB is filled with a leaf-like background under the alpha mask so mip-mapping does not
// produce dark halos around cut-out leaves.
import * as THREE from 'three';
import { DRAW } from './leaf-draw.js';
import { mulberry32 } from '../core/noise.js';

export const CELL = { bark: 0, fern: 1, palm: 2, canopy: 3, banana: 4, bush: 5, liana: 6, grass: 7, rock: 8, broad: 9, flower: 10, spray: 11 };
const BG = {
  bark: '#5b4a39', fern: '#35601f', palm: '#34601f', canopy: '#3a5a24', banana: '#4d8328', bush: '#3a5a24',
  liana: '#2b4a1c', grass: '#607c35', rock: '#7a7468', broad: '#2f5f22', flower: '#35601f', spray: '#6a8534',
};

/** UV rectangle of a cell (inset to avoid bleeding): returns [u0, v0, u1, v1], v up. */
export function cellUV(name) {
  const i = CELL[name], col = i % 4, row = Math.floor(i / 4);
  const e = 0.004;
  return [col / 4 + e, 1 - (row + 1) / 4 + e, (col + 1) / 4 - e, 1 - row / 4 - e];
}

export function buildLeafAtlas(size, aniso) {
  const A = size, S = A / 4;
  const alphaCv = document.createElement('canvas'); alphaCv.width = alphaCv.height = A;
  const colCv = document.createElement('canvas'); colCv.width = colCv.height = A;
  const ac = alphaCv.getContext('2d', { willReadFrequently: true });
  const cc = colCv.getContext('2d', { willReadFrequently: true });
  for (const [name, i] of Object.entries(CELL)) {
    const col = i % 4, row = Math.floor(i / 4);
    const rng = mulberry32(100 + i * 7);
    ac.save(); ac.translate(col * S, row * S);
    ac.beginPath(); ac.rect(0, 0, S, S); ac.clip();
    DRAW[name](ac, S, rng);
    ac.restore();
    // colour canvas: background fill, then the (transparent) drawing on top
    cc.fillStyle = BG[name]; cc.fillRect(col * S, row * S, S, S);
  }
  cc.drawImage(alphaCv, 0, 0);
  const a = ac.getImageData(0, 0, A, A).data;
  const rgb = cc.getImageData(0, 0, A, A).data;
  const out = new Uint8Array(A * A * 4);
  for (let y = 0; y < A; y++) { // flip rows: canvas top -> v = 1
    const src = y * A * 4, dst = (A - 1 - y) * A * 4;
    for (let x = 0; x < A; x++) {
      const s = src + x * 4, d = dst + x * 4;
      out[d] = rgb[s]; out[d + 1] = rgb[s + 1]; out[d + 2] = rgb[s + 2];
      out[d + 3] = a[s + 3];
    }
  }
  // opaque cells: force alpha 255
  for (const name of ['bark', 'rock']) {
    const i = CELL[name], col = i % 4, row = Math.floor(i / 4);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) out[(((3 - row) * S + y) * A + col * S + x) * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(out, A, A, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true; tex.anisotropy = aniso; tex.needsUpdate = true;
  return tex;
}

/** Tiling bark texture (RepeatWrapping) for trunks and logs. */
export function buildBarkTexture(size, aniso) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const c = cv.getContext('2d');
  c.scale(size / 256, size / 256);
  DRAW.bark(c, 256, mulberry32(4711));
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}
