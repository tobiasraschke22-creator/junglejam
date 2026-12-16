// Berlin ground: tiling detail textures (asphalt, cobbles, footway slabs, dirt) + two painted control maps
// (surface weights, road markings) covering the whole 240 m map. All procedural canvases.
import * as THREE from 'three';
import { fbm, clamp01, mix, hash2 } from '../destruct/noise.js';
import { CITY } from './layout.js';
import { MAP } from '../config.js';

function tile(size, fn, aniso) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d'), img = g.createImageData(size, size), d = img.data, px = [0, 0, 0];
  let i = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { fn(x / size, y / size, px); d[i++] = px[0]; d[i++] = px[1]; d[i++] = px[2]; d[i++] = 255; }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  return t;
}

export function buildCityTiles(size, aniso) {
  const asphalt = tile(size, (u, v, o) => {
    const n = fbm(u, v, 6, 6, 4, 3), f = fbm(u, v, 64, 64, 2, 8), sp = hash2(Math.floor(u * size), Math.floor(v * size), 4);
    const patch = fbm(u, v, 3, 3, 3, 61), tyre = Math.max(0, fbm(u, v, 2, 14, 3, 67) - 0.56);        // repair patches, tyre polish
    let t = 0.3 + (n - 0.5) * 0.18 + (f - 0.5) * 0.14;
    if (sp > 0.955) t += 0.2 * (sp - 0.955) * 22;                                                       // pale aggregate
    else if (sp < 0.05) t -= 0.07;                                                                      // dark tar pits
    if (patch > 0.62) t *= 0.78;                                                                        // darker patches
    t -= tyre * 0.19;
    // Worn joint and tar seams in the periodic asphalt tile.
    const joint = Math.abs(patch - 0.62);
    if (joint < 0.012) t *= 0.64 + 0.36 * joint/0.012;
    if (Math.abs(n - 0.48) < 0.008 && patch < 0.44) t *= 0.66;
    const crack = Math.abs(fbm(u, v, 5, 5, 3, 51) - 0.5);
    if (crack < 0.011) t *= 0.5;
    t = clamp01(t) * 255; o[0] = t * 0.97; o[1] = t * 0.99; o[2] = t * 1.02;
  }, aniso);
  const cobble = tile(size, (u, v, o) => {
    const N = 9, row = Math.floor(v * N), off = row % 2 ? 0.5 : 0;
    const su = (u * N + off) % 1, sv = (v * N) % 1;
    const id = hash2(Math.floor(u * N + off) % N, row, 9), id2 = hash2(Math.floor(u * N + off) % N, row, 12);
    const dx = Math.abs(su - 0.5) * 2, dz = Math.abs(sv - 0.5) * 2;
    const edge = Math.max(dx, dz) ** 3.0;                     // rounded stone, dark joints
    const n = fbm(u, v, 24, 24, 3, 11), g = fbm(u, v, 96, 96, 1, 15);
    const dome = 1 - 0.22 * (dx * dx + dz * dz) * 0.5;       // slightly domed stone tops
    let k = (0.7 + id * 0.3 + (n - 0.5) * 0.22 + (g - 0.5) * 0.12) * dome * (1 - 0.72 * smooth(0.8, 1.0, edge));
    k = clamp01(k * 0.64);
    const joint = smooth(0.84, 1.0, edge);                    // joint filler: dirt/sand, slightly warmer + damp
    o[0] = k * 255 * (1 + (id2 - 0.5) * 0.1) + joint * 6; o[1] = k * 250; o[2] = k * 242 * (1 - (id2 - 0.5) * 0.1);
  }, aniso);
  const paver = tile(size, (u, v, o) => {
    const su = (u * 2) % 1, sv = (v * 4) % 1, row = Math.floor(v * 4), id = hash2(Math.floor(u * 2), row, 17);
    const joint = su < 0.02 || sv < 0.04 ? 0.55 : 1;
    const n = fbm(u, v, 12, 12, 3, 23), f = fbm(u, v, 80, 80, 2, 29), stain = Math.max(0, fbm(u, v, 3, 3, 3, 37) - 0.6);
    const k = clamp01((0.64 + id * 0.12 + (n - 0.5) * 0.16 + (f - 0.5) * 0.14 - stain * 0.3) * joint);
    o[0] = k * 203; o[1] = k * 204; o[2] = k * 202;
  }, aniso);
  const dirt = tile(size, (u, v, o) => {
    const n = fbm(u, v, 7, 7, 4, 41), f = fbm(u, v, 48, 48, 2, 43);
    const g = clamp01(0.5 + (n - 0.5) * 0.9);
    o[0] = mix(78, 62, g) * (0.8 + f * 0.4); o[1] = mix(64, 82, g) * (0.8 + f * 0.4); o[2] = mix(44, 40, g) * (0.8 + f * 0.4);
  }, aniso);
  return { asphalt, cobble, paver, dirt };
}
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

function dataTex(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Control maps (px x px over the 240 m map): ctrl = (asphalt, cobble, paver) weights, mark = (white paint, yellow paint, dirt). */
export function paintCityMaps(px, aniso = 4) {
  const { ROADS, SQUARES, LIMIT, lawn = [], dirt = [], marks } = CITY;
  const SZ = MAP.size, half = SZ / 2, k = px / SZ;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = px; return c; };
  const cc = mk(), mc = mk(), g = cc.getContext('2d'), m = mc.getContext('2d');
  const R = (ctx, col, x0, x1, z0, z1) => { ctx.fillStyle = col; ctx.fillRect((x0 + half) * k, (z0 + half) * k, (x1 - x0) * k, (z1 - z0) * k); };
  R(g, '#0000ff', -half, half, -half, half);                      // footway slabs everywhere ...
  for (const s of SQUARES) R(g, '#00ff00', s.x0, s.x1, s.z0, s.z1);   // ... cobbles on squares and yards
  for (const r of ROADS) R(g, '#ff0000', r.x0, r.x1, r.z0, r.z1);    // ... asphalt on the roadways
  R(m, '#000000', -half, half, -half, half);
  for (const r of lawn) R(m, '#0000ff', r.x0, r.x1, r.z0, r.z1);     // lawn = tinted earth channel, squares (paths) cut it again
  if (lawn.length) for (const s of SQUARES) R(m, '#000000', s.x0, s.x1, s.z0, s.z1);
  for (const r of dirt) R(m, '#0000ff', r.x0, r.x1, r.z0, r.z1);     // building site / canal bed: earth
  // rim outside the playable area: earth
  R(m, '#0000ff', -half, -LIMIT - 1, -half, half); R(m, '#0000ff', LIMIT + 1, half, -half, half);
  R(m, '#0000ff', -half, half, -half, -LIMIT - 1); R(m, '#0000ff', -half, half, LIMIT + 1, half);
  const W = '#ff0000', Y = '#00ff00', cross = (z) => Math.abs(Math.abs(z) - 30) < 8;
  if (marks === 'dash') {                                            // variants: centre dashes only, clipped to the road
    for (const r of ROADS) {
      const alongZ = r.ax ? r.ax === 'z' : r.z1 - r.z0 > r.x1 - r.x0;
      if (alongZ) { const cx = (r.x0 + r.x1) / 2; for (let z = Math.ceil(r.z0 / 6) * 6; z + 3 < Math.min(r.z1, LIMIT); z += 6) R(m, W, cx - 0.08, cx + 0.08, z, z + 3); }
      else { const cz = (r.z0 + r.z1) / 2; for (let x = Math.ceil(r.x0 / 6) * 6; x + 3 < Math.min(r.x1, LIMIT); x += 6) R(m, W, x, x + 3, cz - 0.08, cz + 0.08); }
    }
  }
  if (marks === 'berlin') {
  // lane markings
  for (const r of ROADS) {
    if (r.ax === 'z') {
      const cx = (r.x0 + r.x1) / 2;
      for (let z = -120; z < 120; z += 6) if (!cross(z) && !cross(z + 3)) R(m, W, cx - 0.08, cx + 0.08, z, z + 3);
      for (const e of [r.x0 + 0.6, r.x1 - 0.6]) for (const [a, b] of [[-124, -38], [-22, 22], [38, 124]]) R(m, W, e - 0.06, e + 0.06, a, b);
    } else {
      const cz = (r.z0 + r.z1) / 2;
      for (let x = -48; x < 48; x += 6) R(m, W, x, x + 3, cz - 0.08, cz + 0.08);
      for (const e of [r.z0 + 0.6, r.z1 - 0.6]) R(m, W, -50, 50, e - 0.06, e + 0.06);
    }
  }
  // zebra crossings on every arm of the four big junctions
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const jx = sx * 60, jz = sz * 30;
    for (let i = 0; i < 8; i++) {
      const o = -3.5 + i;
      R(m, W, jx + o - 0.25, jx + o + 0.25, jz - 7.4, jz - 4.6); R(m, W, jx + o - 0.25, jx + o + 0.25, jz + 4.6, jz + 7.4);   // across the avenue
      if (sx > 0) R(m, W, jx - 7.4, jx - 4.6, jz + o - 0.25, jz + o + 0.25);                                                  // across the cross street (inner side)
      else R(m, W, jx + 4.6, jx + 7.4, jz + o - 0.25, jz + o + 0.25);
    }
    R(m, Y, jx - 4, jx + 4, jz - 0.5, jz - 0.38);
  }
  }
  const mkT = (c) => { const t = dataTex(c); t.anisotropy = aniso; return t; };
  return { ctrl: mkT(cc), mark: mkT(mc) };
}
