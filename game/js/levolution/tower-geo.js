// Fernsehturm geometry: concrete shaft sections, foundation stump, sphere, antenna. Everything carries vertex colours
// (one material), so the intact tower is merged into a single draw call. Heights are relative to the ground (y = 0).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TOWER as T } from './consts.js';

const KEY = [[-4.8, 4.9], [0, 4.7], [15, 3.5], [40, 2.4], [61.5, 1.55]];
const BANDS = [24, 36, 48, 57];

/** Outer radius of the tower at height y above the ground (shaft, collar). */
export function radiusAt(y) {
  if (y >= 61.5) return 1.55 + Math.min(1, (y - 61.5) / 1.5) * 1.85;
  let r = KEY[KEY.length - 1][1];
  if (y <= KEY[0][0]) r = KEY[0][1];
  else for (let i = 0; i < KEY.length - 1; i++) {
    const [y0, r0] = KEY[i], [y1, r1] = KEY[i + 1];
    if (y <= y1) { r = r0 + ((y - y0) / (y1 - y0)) * (r1 - r0); break; }
  }
  for (const b of BANDS) if (Math.abs(y - b) < 0.5) return r + 0.28;
  return r;
}

function profile(y0, y1) {
  const ys = new Set([y0, y1]);
  for (let y = Math.ceil(y0 / 2) * 2; y < y1; y += 2) ys.add(y);
  for (const b of BANDS) for (const d of [-0.52, -0.5, 0.5, 0.52]) if (b + d > y0 && b + d < y1) ys.add(b + d);
  if (y0 < 61.5 && y1 > 61.5) ys.add(61.5);
  const out = [...ys].sort((a, b) => a - b);
  return out.map((y) => [y, radiusAt(y)]);
}

/** Lathe around +y. pts = [[y, r], ...] ascending. color(y, r, j) -> [r,g,b]. Returns non-indexed geometry. */
function lathe(pts, { seg = 14, color, capTop = false, capBottom = false, jag = 0 } = {}) {
  const pos = [], nor = [], uv = [], col = [], idx = [];
  const n = pts.length;
  const rnd = (() => { let s = 12345; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const jy = [], jr = [];
  for (let j = 0; j < seg; j++) { jy.push((rnd() - 0.3) * jag); jr.push(1 - rnd() * jag * 0.18); }
  for (let i = 0; i < n; i++) {
    const [y, r] = pts[i];
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(n - 1, i + 1)];
    const dy = p1[0] - p0[0], dr = p1[1] - p0[1], l = Math.hypot(dy, dr) || 1;
    const top = jag && i === n - 1;
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), jj = j % seg;
      const rr = top ? r * jr[jj] : r;
      pos.push(rr * c, y + (top ? jy[jj] : 0), rr * s);
      nor.push((dy / l) * c, -dr / l, (dy / l) * s);
      uv.push(j / seg, y / 30);
      col.push(...color(y, r, jj));
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * (seg + 1) + j, b = a + 1, c = a + seg + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const cap = (i, up) => {
    const [y, r] = pts[i], base = pos.length / 3, ctr = [0, y + (up && jag ? -jag * 0.25 : 0), 0];
    pos.push(...ctr); nor.push(0, up ? 1 : -1, 0); uv.push(0.5, 0.5); col.push(...color(y, r, 0));
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2, jj = j % seg, rr = up && jag ? r * jr[jj] : r;
      pos.push(Math.cos(a) * rr, y + (up && jag ? jy[jj] : 0), Math.sin(a) * rr); nor.push(0, up ? 1 : -1, 0); uv.push(0.5, 0.5); col.push(...color(y, r, jj));
    }
    for (let j = 0; j < seg; j++) { if (up) idx.push(base, base + j + 2, base + j + 1); else idx.push(base, base + j + 1, base + j + 2); }
  };
  if (capTop) cap(n - 1, true);
  if (capBottom) cap(0, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g.toNonIndexed();
}

const concrete = (y, r, j) => {
  const fl = j % 2 ? 0.96 : 1.03, grime = 0.8 + 0.2 * Math.min(1, Math.max(0, y / 40));
  let band = 1;
  for (const b of BANDS) if (Math.abs(y - b) < 0.55) band = 0.72;
  const k = fl * grime * band;
  return [0.72 * k, 0.71 * k, 0.68 * k];
};
const stone = () => [0.5, 0.49, 0.46];

function sphereGeo() {
  const g = new THREE.SphereGeometry(T.sphereR, 28, 18).toNonIndexed();
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let t = 0; t < p.count; t += 3) {
    let cy = 0, cx = 0, cz = 0;
    for (let k = 0; k < 3; k++) { cy += p.getY(t + k); cx += p.getX(t + k); cz += p.getZ(t + k); }
    const lat = cy / 3 / T.sphereR, col8 = Math.floor(((Math.atan2(cz, cx) + Math.PI) / (Math.PI * 2)) * 28);
    let c;
    if (Math.abs(lat) < 0.06) c = [0.42, 0.42, 0.43];                                            // flange
    else if (Math.abs(lat) < 0.3) c = col8 % 2 ? [0.1, 0.14, 0.2] : [0.14, 0.19, 0.27];             // dark window band
    else c = lat > 0 ? [0.82, 0.84, 0.87] : [0.56, 0.58, 0.61];                                   // silver panels
    const m = 0.97 + (col8 % 2) * 0.05;
    for (let k = 0; k < 3; k++) { col[(t + k) * 3] = c[0] * m; col[(t + k) * 3 + 1] = c[1] * m; col[(t + k) * 3 + 2] = c[2] * m; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** All pieces. Section / sphere / mast geometries are centred on their own middle (they become rigid bodies). */
export function buildTowerGeometry() {
  const L = T.segLen, segs = [];
  for (let k = 0; k < 3; k++) {
    const y0 = T.stumpH + k * L, y1 = y0 + L;       // 15..31..47..63 (63 = top of the collar)
    const g = lathe(profile(y0, y1), { seg: 14, color: concrete, capTop: true, capBottom: true });
    g.userData = { y0, len: L, r: (radiusAt(y0) + radiusAt(y1)) / 2 };
    segs.push(g);
  }
  const stumpFull = lathe(profile(-4.8, T.stumpH), { seg: 14, color: concrete, capTop: true, jag: 1.6 });
  const stumpAbove = lathe(profile(0, T.stumpH), { seg: 14, color: concrete });
  const plinth = lathe([[0, 6.3], [0.35, 6.0], [0.4, 5.2], [0.6, 5.0]], { seg: 24, color: stone, capTop: true });
  const sphere = sphereGeo();
  const mastLen = T.mastTop - T.mastY0;
  const mast = lathe([[0, 1.0], [mastLen * 0.4, 0.6], [mastLen, 0.12]], {
    seg: 8, capBottom: true, color: (y) => (Math.floor(y / 3.8) % 2 ? [0.9, 0.9, 0.9] : [0.85, 0.12, 0.1]),
  });
  // intact tower = one merged geometry in ground-relative coordinates
  const sph = sphere.clone().translate(0, T.sphereY, 0), ma = mast.clone().translate(0, T.mastY0, 0);
  const intact = mergeGeometries([stumpAbove, plinth, ...segs, sph, ma].map(strip));
  // the movable pieces are centred on their own middle (they become rigid bodies)
  const centred = segs.map((g) => { const c = g.clone().translate(0, -(g.userData.y0 + L / 2), 0); c.userData = g.userData; return c; });
  mast.translate(0, -mastLen / 2, 0);
  return { intact, stump: strip(stumpFull), plinth: strip(plinth), segs: centred.map(strip), sphere: strip(sphere), mast: strip(mast), mastLen };
}

function strip(g) {
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
  g.computeBoundingSphere();
  return g;
}

export function createTowerMaterial() {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.1 });
}
