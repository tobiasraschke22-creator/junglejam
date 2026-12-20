// Lite soldier geometry for the mid-range bots of the 3-km battles (Bauplan 19 E13): the same templates as body-geo.js,
// thinned out by vertex clustering (grid cells + part id), so the same shader / instance attributes work unchanged.
// Used by ai/instancing.js for every near-detail bot behind the nearest few (Low/Medium only): ~1/3 of the triangles.
import * as THREE from 'three';

/** Cell size (m) per part: the torso carries the most gear, limbs are already simple. */
export const LITE_CELL = { pelvis: 0.05, torso: 0.045, upper: 0.04, fore: 0.04, thigh: 0.045, shin: 0.045, boot: 0.04 };

/**
 * Vertex clustering: vertices of one cell with the same aPart / aHead / aMask are merged (position and normal averaged, the other
 * attributes come from the first vertex). Triangles that collapse are dropped. Returns a new BufferGeometry, the source stays untouched.
 */
export function thin(src, cell) {
  const P = src.attributes.position, N = src.attributes.normal, n = P.count;
  const idx = src.index ? src.index.array : null, tri = (idx ? idx.length : n) / 3;
  const part = src.attributes.aPart, head = src.attributes.aHead, mask = src.attributes.aMask;
  const rep = new Int32Array(n).fill(-1), slot = new Map(), first = [], sum = [], cnt = [];
  for (let v = 0; v < n; v++) {
    const key = Math.floor(P.getX(v) / cell) + ',' + Math.floor(P.getY(v) / cell) + ',' + Math.floor(P.getZ(v) / cell) + ',' + (part ? part.getX(v) : 0) + ',' + (head ? Math.round(head.getX(v) * 100) : 0) + ',' + (mask ? mask.getX(v) : 0);
    let s = slot.get(key);
    if (s === undefined) { s = first.length; slot.set(key, s); first.push(v); sum.push(0, 0, 0, 0, 0, 0); cnt.push(0); }
    rep[v] = s; cnt[s]++;
    const o = s * 6;
    sum[o] += P.getX(v); sum[o + 1] += P.getY(v); sum[o + 2] += P.getZ(v);
    if (N) { sum[o + 3] += N.getX(v); sum[o + 4] += N.getY(v); sum[o + 5] += N.getZ(v); }
  }
  const out = [], seen = new Set();
  for (let t = 0; t < tri; t++) {
    const a = rep[idx ? idx[t * 3] : t * 3], b = rep[idx ? idx[t * 3 + 1] : t * 3 + 1], c = rep[idx ? idx[t * 3 + 2] : t * 3 + 2];
    if (a === b || b === c || a === c) continue;
    const lo = Math.min(a, b, c), hi = Math.max(a, b, c), k = lo + ',' + (a + b + c - lo - hi) + ',' + hi;   // same three vertices = same (collapsed) triangle
    if (seen.has(k)) continue;
    seen.add(k); out.push(a, b, c);
  }
  const g = new THREE.BufferGeometry(), m = first.length;
  for (const name of Object.keys(src.attributes)) {
    const A = src.attributes[name], arr = new Float32Array(m * A.itemSize);
    for (let s = 0; s < m; s++) for (let k = 0; k < A.itemSize; k++) arr[s * A.itemSize + k] = A.array[first[s] * A.itemSize + k];
    g.setAttribute(name, new THREE.BufferAttribute(arr, A.itemSize));
  }
  const pos = g.attributes.position.array, nor = g.attributes.normal ? g.attributes.normal.array : null;
  for (let s = 0; s < m; s++) {
    const o = s * 6, c = cnt[s];
    pos[s * 3] = sum[o] / c; pos[s * 3 + 1] = sum[o + 1] / c; pos[s * 3 + 2] = sum[o + 2] / c;
    if (nor) { const x = sum[o + 3], y = sum[o + 4], z = sum[o + 5], l = Math.hypot(x, y, z) || 1; nor[s * 3] = x / l; nor[s * 3 + 1] = y / l; nor[s * 3 + 2] = z / l; }
  }
  g.setIndex(new THREE.BufferAttribute(m > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1));
  g.computeBoundingSphere();
  return g;
}

/** Lite templates for the rigid parts (same keys as getTemplates()). */
export function liteTemplates(T) {
  const L = {};
  for (const k of Object.keys(LITE_CELL)) L[k] = thin(T[k], LITE_CELL[k]);
  return L;
}
