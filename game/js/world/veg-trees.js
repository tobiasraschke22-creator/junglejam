// Card trees of the streamed vegetation (Havelheide): a real trunk with bark plus a crown of leaf / needle cards, all from ONE atlas per kind, so every
// kind stays one draw call. Models: 'pine-card' (Kiefer), 'birch-card', 'oak-card', 'spruce-card' (junge Fichte), 'bush-card'.
// Three levels: 0 = close (many small cards, casts shadows), 1 = middle distance (few big cards), far = picture of level 0 (veg-far-bake.js).
// Vertex colour = light inside the crown (dark core, bright top), normals point away from the crown centre: soft round shading without flat cards.
import * as THREE from 'three';
import { mulberry32 } from '../core/noise.js';

const BARK_U = 0.22;                                                        // atlas: left strip = bark (full height), right = two sprays (upper / lower half)
const SPRAY = [[0.235, 0.505, 0.995, 0.995], [0.235, 0.005, 0.995, 0.495]];   // u0, v0, u1, v1

// ---------- atlas ----------
const pickOf = (rnd, a) => a[(rnd() * a.length) | 0];
function bark(g, rnd, W, H, birch) {
  const w = W * BARK_U;
  g.fillStyle = birch ? '#d9d5ca' : '#6f5a49'; g.fillRect(0, 0, w, H);
  if (birch) {
    for (let i = 0; i < 520; i++) { g.fillStyle = pickOf(rnd, ['#c4beb044', '#efece488', '#a49d8e44']); g.fillRect(rnd() * w, rnd() * H, 20 + rnd() * 90, 2 + rnd() * 5); }
    for (let i = 0; i < 330; i++) { const y = rnd() * H, x = rnd() * w; g.fillStyle = pickOf(rnd, ['#2b2622', '#3b342d', '#57503f']); g.beginPath(); g.ellipse(x, y, 3 + rnd() * rnd() * 30, 0.7 + rnd() * 2.2 * (y / H + 0.3), 0, 0, 6.2832); g.fill(); }
    const gr = g.createLinearGradient(0, H * 0.86, 0, H); gr.addColorStop(0, '#2b262200'); gr.addColorStop(1, '#2b2622dd'); g.fillStyle = gr; g.fillRect(0, 0, w, H);
    return;
  }
  g.lineCap = 'round';
  for (let i = 0; i < 5200; i++) {                                          // long rough plates (fine strokes) with dark cracks; upper stem more orange (Kiefer)
    const y = rnd() * H, x = rnd() * w, l = 8 + rnd() * 34;
    g.strokeStyle = pickOf(rnd, y < H * 0.45 ? ['#8d6547', '#a3795a', '#7b5a44', '#6b5142', '#b08a69'] : ['#5f4f43', '#7d6a5a', '#6b584a', '#8c7865', '#53443a']) + 'aa'; g.lineWidth = 1 + rnd() * 3.4;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + rnd() * 6 - 3, y + l * 0.5, x + rnd() * 6 - 3, y + l); g.stroke();
  }
  for (let i = 0; i < 1100; i++) {
    const y = rnd() * H, x = rnd() * w, l = 10 + rnd() * 46;
    g.strokeStyle = '#261c15' + pickOf(rnd, ['88', '66', '44']); g.lineWidth = 0.8 + rnd() * 1.9;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + rnd() * 10 - 5, y + l * 0.5, x + rnd() * 8 - 4, y + l); g.stroke();
  }
}
/** Rounded clump of small leaves on twigs, dark ones first, bright ones on top. */
function leaves(g, rnd, cx, cy, rx, ry, cols, n, size) {
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const a = rnd() * 6.2832, r = 0.55 + rnd() * 0.4;
    g.strokeStyle = '#4b3b29'; g.lineWidth = 2 + rnd() * 3; g.beginPath(); g.moveTo(cx, cy);
    g.quadraticCurveTo(cx + Math.cos(a) * rx * r * 0.5, cy + Math.sin(a) * ry * r * 0.3, cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r); g.stroke();
  }
  const knots = Array.from({ length: 17 }, () => { const a = rnd() * 6.2832, r = Math.sqrt(rnd()) * 0.8; return [Math.cos(a) * r, Math.sin(a) * r, 0.16 + rnd() * 0.16]; });
  for (let i = 0; i < n; i++) {
    const t = i / n, k = knots[(rnd() * knots.length) | 0], a = rnd() * 6.2832, r = Math.sqrt(rnd()) * k[2] * 1.15;
    const x = cx + (k[0] + Math.cos(a) * r) * rx, y = cy + (k[1] + Math.sin(a) * r) * ry;
    const c = cols[Math.min(cols.length - 1, Math.floor((t * 0.75 + rnd() * 0.35) * cols.length))];
    g.save(); g.translate(x, y); g.rotate(rnd() * 6.2832); g.fillStyle = c;
    g.beginPath(); g.moveTo(-size, 0); g.quadraticCurveTo(0, -size * 0.75, size, 0); g.quadraticCurveTo(0, size * 0.75, -size, 0); g.fill(); g.restore();
  }
}
/** Pine spray: forked twigs, every twig end carries a brush of needles. */
function needles(g, rnd, cx, cy, rx, ry, cols) {
  g.lineCap = 'round';
  for (let i = 0; i < 74; i++) {
    const a = rnd() * 6.2832, r = Math.sqrt(rnd()) * 0.84, x = cx + Math.cos(a) * r * rx, y = cy + Math.sin(a) * r * ry * 0.85;
    g.strokeStyle = '#5a4530'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx + (x - cx) * 0.35, cy + (y - cy) * 0.35 + 8); g.lineTo(x, y); g.stroke();
    const dir = Math.atan2(y - cy - ry * 0.5, x - cx), L = 24 + rnd() * 20;
    for (let k = 0; k < 46; k++) {
      const b = dir + (rnd() - 0.5) * 3.6, l = L * (0.55 + rnd() * 0.5), up = Math.sin(b) < 0 ? 0.35 : 0;
      g.strokeStyle = cols[Math.min(cols.length - 1, Math.floor((rnd() * 0.7 + up) * cols.length))]; g.lineWidth = 1.5 + rnd() * 1.6;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); g.stroke();
    }
  }
}
/** Spruce bough seen from above: spine from left to right, combed side twigs hanging a little. */
function bough(g, rnd, x0, y0, w, h, cols) {
  g.lineCap = 'round'; g.strokeStyle = '#4f3c29'; g.lineWidth = 7; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + w * 0.95, y0); g.stroke();
  for (let i = 0; i < 46; i++) {
    const t = i / 46, x = x0 + w * (0.03 + t * 0.94), len = h * 0.5 * Math.min(1, 0.55 + t * 1.6) * (1.02 - t * 0.92) * (0.75 + rnd() * 0.3);
    for (const s of [-1, 1]) {
      const ex = x + len * 0.55, ey = y0 + s * len;
      g.strokeStyle = '#4a3f2a'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, y0); g.lineTo(ex, ey); g.stroke();
      for (let k = 0; k < 30; k++) {
        const u = rnd(), px = x + (ex - x) * u, py = y0 + (ey - y0) * u, a = Math.atan2(ey - y0, ex - x) + (rnd() < 0.5 ? -1 : 1) * (0.4 + rnd() * 0.7), l = 7 + rnd() * 12;
        g.strokeStyle = pickOf(rnd, cols); g.lineWidth = 2 + rnd() * 1.8; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); g.stroke();
      }
    }
  }
}
const LOOK = {
  pine: { paint: (g, r, ...b) => needles(g, r, ...b, ['#26391f', '#34502b', '#456636', '#5b7d45', '#7d9a5c']), bleed: [66, 95, 52] },
  birch: { birch: true, paint: (g, r, ...b) => leaves(g, r, ...b, ['#3f5a20', '#587a2b', '#76983a', '#94b34a', '#b6cc66'], 1500, 9), bleed: [112, 146, 56] },
  oak: { paint: (g, r, ...b) => leaves(g, r, ...b, ['#22381a', '#335022', '#476b2c', '#5f8639', '#83a34d'], 1350, 12), bleed: [66, 100, 42] },
  spruce: { paint: (g, r, cx, cy, rx, ry) => bough(g, r, cx - rx, cy, rx * 2, ry * 2, ['#1f3a26', '#2c4d30', '#3b623b', '#527a48', '#6f9558']), bleed: [52, 86, 52] },
  bush: { paint: (g, r, ...b) => leaves(g, r, ...b, ['#2f4420', '#486227', '#627f33', '#82993f', '#a8b259'], 1150, 13), bleed: [94, 122, 50] },
};
/** RGBA texture from the canvas: empty texels take the leaf colour (no dark seams), full mip chain (no flicker in the distance). */
export function bleedTexture(data, w, h, bleed, flip = true) {
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, o = ((flip ? h - 1 - y : y) * w + x) * 4, a = data[i + 3];
    for (let k = 0; k < 3; k++) out[o + k] = a < 128 ? bleed[k] : data[i + k];
    out[o + 3] = a;
  }
  const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
export function atlas(look, low) {
  const L = LOOK[look], N = 1024, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true }), rnd = mulberry32(4711 + look.length * 97);
  bark(g, rnd, N, N, L.birch);
  for (const cy of [N * 0.25, N * 0.75]) { g.save(); g.beginPath(); g.rect(N * 0.235, cy - N * 0.245, N * 0.76, N * 0.49); g.clip(); L.paint(g, rnd, N * 0.615, cy, N * 0.36, N * 0.225); g.restore(); }
  let src = c, n = N;
  if (low) { src = document.createElement('canvas'); n = src.width = src.height = 512; src.getContext('2d').drawImage(c, 0, 0, n, n); }
  return bleedTexture(src.getContext('2d').getImageData(0, 0, n, n).data, n, n, L.bleed);
}

// ---------- geometry ----------
class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; }
  vert(p, n, c, u, v) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(c, c, c); this.u.push(u, v); return this.p.length / 3 - 1; }
  /** Tapered, slightly bent stem from a to b. */
  stem(a, b, r0, r1, sides, segs, v0 = 0, v1 = 1, flare = 1) {
    const d = b.clone().sub(a), x = new THREE.Vector3(1, 0, 0), z = new THREE.Vector3(); if (Math.abs(d.x) > d.length() * 0.9) x.set(0, 0, 1);
    z.crossVectors(x, d).normalize(); x.crossVectors(d, z).normalize();
    const start = this.p.length / 3;
    for (let j = 0; j <= segs; j++) for (let i = 0; i <= sides; i++) {
      const t = j / segs, a2 = (i / sides) * 6.2832, r = (r0 + (r1 - r0) * t) * (j ? 1 : flare), n = x.clone().multiplyScalar(Math.cos(a2)).addScaledVector(z, Math.sin(a2));
      const p = a.clone().addScaledVector(d, t).addScaledVector(n, r); p.x += Math.sin(t * 3.1) * d.length() * 0.012;
      this.vert(p, n, 0.72 + 0.28 * t, 0.004 + (BARK_U - 0.012) * (i / sides), v0 + (v1 - v0) * t);
    }
    for (let j = 0; j < segs; j++) for (let i = 0; i < sides; i++) { const o = start + j * (sides + 1) + i, q = o + sides + 1; this.i.push(o, q, o + 1, o + 1, q, q + 1); }
  }
  /** Card with centre p, axes x (half width) and y (half height); colour and normal come from the crown (centre c, radii r). */
  card(p, x, y, c, r, spray, flip, dark = 0.42) {
    const [u0, v0, u1, v1] = SPRAY[spray], ids = [];
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const q = p.clone().addScaledVector(x, sx).addScaledVector(y, sy), n = q.clone().sub(c); n.set(n.x / r.x, n.y / r.y, n.z / r.z);
      const out = Math.min(1, n.length()), top = THREE.MathUtils.clamp(n.y * 0.5 + 0.5, 0, 1);
      n.normalize(); n.y += 0.45; n.normalize();
      ids.push(this.vert(q, n, dark + (1.12 - dark) * (0.45 * out * out + 0.55 * top), (sx * flip < 0) ? u0 : u1, sy < 0 ? v0 : v1));
    }
    this.i.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
  }
  /** Crown clump: n cards spread over an ellipsoid (centre c, radii r), card size s; crown = [centre, radii] of the whole tree for the shading. */
  clump(rnd, c, r, n, s, crown, flat = 0) {
    for (let i = 0; i < n; i++) {
      const h = 1 - 2 * ((i + 0.5) / n), a = i * 2.39996 + rnd() * 0.5, q = Math.sqrt(1 - h * h), k = 0.5 + rnd() * 0.22;
      const dir = new THREE.Vector3(Math.cos(a) * q, h, Math.sin(a) * q), p = new THREE.Vector3(c.x + dir.x * r.x * k, c.y + dir.y * r.y * k, c.z + dir.z * r.z * k);
      const nrm = dir.clone().add(new THREE.Vector3(rnd() - 0.5, (rnd() - 0.5) + flat * 1.6, rnd() - 0.5).multiplyScalar(1.1)).normalize();
      const x = new THREE.Vector3(-nrm.z, 0, nrm.x); if (x.lengthSq() < 0.01) x.set(1, 0, 0); x.normalize();
      const y = new THREE.Vector3().crossVectors(nrm, x).normalize(); if (y.y < 0) y.negate();
      const roll = (rnd() - 0.5) * 0.9, X = x.clone().multiplyScalar(Math.cos(roll)).addScaledVector(y, Math.sin(roll)), Y = y.clone().multiplyScalar(Math.cos(roll)).addScaledVector(x, -Math.sin(roll));
      const sz = s * (0.85 + rnd() * 0.35);
      this.card(p, X.multiplyScalar(sz), Y.multiplyScalar(sz * 0.66), crown[0], crown[1], rnd() < 0.5 ? 0 : 1, rnd() < 0.5 ? 1 : -1);
    }
  }
  done() {
    const g = new THREE.BufferGeometry(), f = (a, k) => new THREE.Float32BufferAttribute(a, k);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('uv', f(this.u, 2)); g.setIndex(this.i);
    return g;
  }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** clumps = [x, y, z, rx, ry, cards close, cards mid, size close, size mid] */
function tree({ h, r0, r1, clumps, crown, seed, flat = 0, lean = 0 }, lod) {
  const b = new Builder(), rnd = mulberry32(seed), cr = [V(...crown[0]), V(...crown[1])];
  b.stem(V(0, -0.3, 0), V(lean, h, 0), r0, r1, lod ? 4 : 7, lod ? 1 : 3, 0, 1, lod ? 1 : 1.35);
  for (const [x, y, z, rx, ry, n0, n1, s0, s1] of clumps) {
    const c = V(x, y, z);
    if (!lod && Math.hypot(x, z) > 0.5) b.stem(V(0, y - ry * 0.4 - Math.hypot(x, z) * 0.5, 0), c, r1 * 0.8, r1 * 0.3, 4, 1, 0.3, 0.6);   // limb into the clump
    b.clump(rnd, c, V(rx, ry, rx), lod ? n1 : n0, lod ? s1 : s0, cr, flat);
  }
  return b.done();
}
const PINE = { h: 12.6, r0: 0.27, r1: 0.1, seed: 11, flat: 0.75, lean: 0.25, crown: [[0, 10.6, 0], [3.6, 3.6, 3.6]],
  clumps: [[0.2, 13, 0, 1.7, 0.9, 7, 3, 1.35, 2.0], [1.5, 11.6, 0.5, 1.7, 0.8, 7, 3, 1.35, 2.0], [-1.4, 11, -0.9, 1.8, 0.8, 7, 3, 1.4, 2.1], [-0.3, 10.2, 1.7, 1.7, 0.7, 6, 2, 1.35, 2.0], [1.3, 9.2, -1.5, 1.6, 0.65, 6, 2, 1.3, 1.9], [-1.7, 8.4, 0.8, 1.3, 0.55, 4, 1, 1.15, 1.8]] };
const BIRCH = { h: 11, r0: 0.17, r1: 0.05, seed: 23, lean: 0.3, crown: [[0, 7.4, 0], [2.5, 4, 2.5]],
  clumps: [[0.2, 10.4, 0, 1, 1.2, 7, 3, 1.05, 1.6], [0.9, 8.6, 0.5, 1.4, 1.4, 9, 3, 1.15, 1.8], [-0.9, 8, -0.5, 1.4, 1.4, 9, 3, 1.15, 1.8], [0.4, 6.4, -1, 1.5, 1.4, 9, 3, 1.15, 1.8], [-0.6, 5.6, 1, 1.4, 1.3, 8, 2, 1.1, 1.8]] };
const OAK = { h: 6.8, r0: 0.42, r1: 0.18, seed: 37, crown: [[0, 6.3, 0], [4.3, 3.6, 4.3]],
  clumps: [[0, 8.4, 0, 2.2, 1.5, 11, 4, 1.6, 2.5], [2.3, 6.9, 0.7, 2, 1.5, 11, 4, 1.6, 2.5], [-2.1, 7, -0.9, 2, 1.5, 11, 4, 1.6, 2.5], [0.3, 6, 2.3, 1.9, 1.4, 9, 3, 1.55, 2.5], [-0.2, 5.8, -2.4, 1.9, 1.4, 9, 3, 1.55, 2.5], [2, 4.8, -1.3, 1.4, 1, 6, 2, 1.3, 2.1], [-2.2, 4.7, 1.4, 1.4, 1, 6, 2, 1.3, 2.1]] };
const BUSH = { h: 0.7, r0: 0.05, r1: 0.02, seed: 53, crown: [[0, 0.6, 0], [1.1, 0.95, 1.1]], clumps: [[0, 0.75, 0, 0.75, 0.6, 9, 4, 0.62, 0.95], [0.55, 0.45, 0.3, 0.55, 0.42, 6, 2, 0.52, 0.8], [-0.45, 0.42, -0.4, 0.55, 0.42, 6, 2, 0.52, 0.8]] };
function spruce(lod) {
  const b = new Builder(), rnd = mulberry32(71), H = 15.5, tiers = lod ? 5 : 11, c = V(0, H * 0.4, 0), r = V(3.3, H * 0.62, 3.3);
  b.stem(V(0, -0.3, 0), V(0, H, 0), 0.24, 0.03, lod ? 4 : 6, 1);
  for (let j = 0; j < tiers; j++) {
    const t = j / (tiers - 1), y = 1.2 + t * (H - 2.1), len = 3.3 * (1 - t * 0.9), n = lod ? 3 : t > 0.7 ? 4 : 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832 + j * 1.13 + rnd() * 0.4, drop = 0.32 + 0.2 * rnd() - t * 0.15, X = V(Math.cos(a), -drop, Math.sin(a)).multiplyScalar(len * 0.52), roll = (rnd() - 0.5) * 0.7;
      const Y = V(-Math.sin(a), roll, Math.cos(a)).normalize().multiplyScalar(len * (lod ? 0.6 : 0.42));
      b.card(V(0, y, 0).add(X), X, Y, c, r, i & 1, 1, 0.38);
    }
  }
  if (!lod) for (let i = 0; i < 2; i++) { const a = i * 1.57; b.card(V(0, H - 0.5, 0), V(0, 1.0, 0), V(Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4), c, r, i, 1, 0.5); }
  return b.done();
}
export const CARD_TREES = {
  'pine-card': { look: 'pine', geo: (l) => tree(PINE, l) }, 'birch-card': { look: 'birch', geo: (l) => tree(BIRCH, l) }, 'oak-card': { look: 'oak', geo: (l) => tree(OAK, l) },
  'spruce-card': { look: 'spruce', geo: spruce }, 'bush-card': { look: 'bush', geo: (l) => tree(BUSH, l) },
};

/** Lambert material of a card plant: both sides lit alike, alpha kept up in the distance (mip chain would thin the crown), wind from Mittel on. */
export function cardMaterial(map, { clock = null, alphaTest = 0.4, glow = 0x0c120a } = {}) {
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest, side: THREE.DoubleSide, emissive: glow });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 px = vMapUv * vec2(textureSize(map, 0)); float lod = max(0.0, 0.5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px)))));
        diffuseColor.a *= 1.0 + lod * 0.28; }`);
    if (!clock) return;
    s.uniforms.uWind = clock;
    s.vertexShader = 'uniform float uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 root = instanceMatrix[3].xyz; float ph = dot(root.xz, vec2(0.073, 0.112)), up = position.y * position.y * 0.0011;
        transformed.x += up * (sin(uWind * 0.8 - ph) + 0.4 * sin(uWind * 2.1 + root.z)); transformed.z += up * 0.6 * sin(uWind * 0.9 + ph);
        transformed += 0.035 * step(0.3, uv.x) * sin(uWind * 2.6 + position.yzx * 2.3 + ph); }`);
  };
  m.customProgramCacheKey = () => 'cardtree' + (clock ? 1 : 0);
  return m;
}
