// The U-Bahn station below Alexanderplatz: tile walls, floor, roof, pillars, ceiling lamps. Built once, hidden until the
// square tears open. The whole interior is ONE mesh with baked lighting (vertex colours, unlit material); the roof's
// walkable top is a second mesh that reuses the city terrain shader, so it looks exactly like the square above it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TUNNEL as U } from './consts.js';

const STUBS = [U.west, U.east];
const CEIL = -0.47;                       // underside of the roof
const FL = U.floorY;

function tileTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#e9e9e4'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#9d9d96';
  g.fillRect(0, 0, 64, 2); g.fillRect(0, 32, 64, 2); g.fillRect(0, 0, 2, 64); g.fillRect(32, 0, 2, 64);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; g.fillRect(Math.random() * 64, Math.random() * 64, 2, 2); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Baked brightness: dim ambient + pools under the ceiling lamps + daylight falling in at the open breach. */
const lamps = [];
for (const [xa, xb] of STUBS) for (let x = xa + 3; x < xb - 1; x += 6) lamps.push(x);
function light(x, y, z) {
  let l = 0.2;
  for (const lx of lamps) { const d2 = (x - lx) ** 2 + (z - U.zc) ** 2 * 0.5 + (y - CEIL) ** 2 * 0.25; l += 1.0 / (1 + d2 / 16); }
  const day = x < U.west[1] + 6 ? Math.exp(-Math.abs(x - U.west[1]) / 4.5) : Math.exp(-Math.abs(x - U.east[0]) / 4.5);
  return Math.min(1.15, l + day * 0.85);
}

function box(x0, x1, y0, y1, z0, z1, rgb, { lit = true, seg = 1.5 } = {}) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  const g = new THREE.BoxGeometry(w, h, d, Math.max(1, Math.round(w / seg)), Math.max(1, Math.round(h / seg)), Math.max(1, Math.round(d / seg)));
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    if (ax > 0.5) uv.setXY(i, z, y); else if (ay > 0.5) uv.setXY(i, x, z); else uv.setXY(i, x, y);
    const L = lit ? light(x, y, z) : 1;
    col[i * 3] = rgb[0] * L; col[i * 3 + 1] = rgb[1] * L; col[i * 3 + 2] = rgb[2] * L;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

function pillar(x, z, rgb) {
  const g = new THREE.CylinderGeometry(0.4, 0.4, CEIL - FL, 10, 1, true);
  g.translate(x, (CEIL + FL) / 2, z);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const L = light(p.getX(i), p.getY(i), p.getZ(i));
    col[i * 3] = rgb[0] * L; col[i * 3 + 1] = rgb[1] * L; col[i * 3 + 2] = rgb[2] * L;
    uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

export const pillarSpots = () => {
  const out = [];
  for (const [xa, xb] of STUBS) for (let x = xa + 3; x < xb - 1; x += 6) { out.push([x, U.zc - 2.6]); out.push([x, U.zc + 2.6]); }
  return out;
};

/**
 * origHeight(x, z) = terrain height BEFORE the carve (used for the roof top patch). Returns { interior, roofTop, topY }.
 */
export function buildTunnelMesh(ctx, terrainMat, origHeight) {
  const zc = U.zc, parts = [];
  for (const [xa, xb] of STUBS) {
    const zw = U.half + 0.02, zr = U.half + 0.8;
    parts.push(box(xa, xb, CEIL, CEIL + U.roofT, zc - zr, zc + zr, [0.5, 0.5, 0.48]));                  // roof (underside visible)
    parts.push(box(xa, xb, FL - 0.35, FL + 0.02, zc - zw, zc + zw, [0.62, 0.62, 0.6]));                   // floor slab on top of the terrain
    for (const s of [-1, 1]) {
      const za = s < 0 ? zc - zw - 0.5 : zc + zw, zb = s < 0 ? zc - zw : zc + zw + 0.5;
      parts.push(box(xa, xb, FL - 0.3, -2.3, za, zb, [0.9, 0.92, 0.9]));                                  // white tiles
      parts.push(box(xa, xb, -2.3, CEIL, za, zb, [0.22, 0.38, 0.6]));                                      // blue band
    }
    const endX = xa === U.west[0] ? xa : xb;
    parts.push(box(endX === xa ? xa - 0.4 : xb, endX === xa ? xa : xb + 0.4, FL - 0.3, CEIL, zc - zr, zc + zr, [0.55, 0.55, 0.52]));
    // track bed, rails, safety lines (flat strips just above the floor slab)
    parts.push(box(xa, xb, FL + 0.02, FL + 0.035, zc - 1.4, zc + 1.4, [0.25, 0.25, 0.26], { seg: 3 }));
    for (const s of [-1, 1]) {
      parts.push(box(xa, xb, FL + 0.035, FL + 0.06, zc + s * 0.72 - 0.04, zc + s * 0.72 + 0.04, [0.6, 0.6, 0.62], { seg: 3 }));
      parts.push(box(xa, xb, FL + 0.02, FL + 0.04, zc + s * 1.85 - 0.08, zc + s * 1.85 + 0.08, [0.95, 0.78, 0.1], { seg: 3, lit: false }));
    }
    for (let x = xa + 3; x < xb - 1; x += 6) parts.push(box(x - 1.1, x + 1.1, CEIL - 0.1, CEIL, zc - 0.25, zc + 0.25, [2.4, 2.2, 1.8], { lit: false, seg: 3 }));   // lamps
  }
  for (const [x, z] of pillarSpots()) parts.push(pillar(x, z, [0.78, 0.78, 0.75]));
  const merged = mergeGeometries(parts.map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return g; }));
  const interior = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ vertexColors: true, map: tileTexture() }));
  interior.visible = false; interior.name = 'levo-station';

  // roof top: a height patch that follows the ORIGINAL ground, drawn with the city ground shader
  let topY = -1e9;
  const pos = [], nor = [], idx = [], sc = [];
  for (const [xa, xb] of STUBS) {
    const pw = U.half + 2.2, ex = 2, z0 = zc - pw, nz = 10;           // reaches past the walls / the outer end: hides the terrain slopes there
    const xs = xa === U.west[0] ? xa - ex : xa, nx = xb - xs + (xa === U.west[0] ? 0 : ex);
    const base = pos.length / 3;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = xs + i, z = z0 + (j * 2 * pw) / nz, h = origHeight(x, z);
      topY = Math.max(topY, h);
      pos.push(x, h + 0.02, z); nor.push(0, 1, 0); sc.push(0);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = base + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  pg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  pg.setAttribute('aScorch', new THREE.Float32BufferAttribute(sc, 1));
  pg.setIndex(idx);
  const roofTop = new THREE.Mesh(pg, terrainMat);
  roofTop.visible = false; roofTop.receiveShadow = true; roofTop.name = 'levo-roof';
  return { interior, roofTop, topY };
}
