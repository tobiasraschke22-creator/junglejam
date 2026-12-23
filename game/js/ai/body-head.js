// Head of the bot soldier: ONE sculpted face mesh (rings around the skull, columns denser at the front) plus shells cut from the same surface
// (hair, balaclava, glasses), helmet, soft hat and headset. Front = -z, y = 0 is the ear line, the head sits at HEAD_Y in spine space.
// Everything turns with the head (head: true) and is switched per bot in the vertex shader (body-vary.js, PART ids).
import * as THREE from 'three';
import { part, loft, rbox, strap, ell, PART as K } from './body-prim.js';

export const HEAD_Y = 0.615;
const WHITE = 0xffffff, HAIR = 0x3a2c20, WRAP = 0x4a4f3c, DARK = 0x1c1f20;
// y, half width, front depth, back depth
const PROFILE = [[-0.121, 0.004, 0.052, -0.03], [-0.114, 0.037, 0.078, 0.002], [-0.098, 0.053, 0.087, 0.03], [-0.072, 0.0635, 0.088, 0.056], [-0.045, 0.069, 0.0885, 0.075], [-0.015, 0.0735, 0.09, 0.091],
  [0.015, 0.0775, 0.09, 0.1], [0.045, 0.0795, 0.0925, 0.102], [0.075, 0.0765, 0.086, 0.097], [0.1, 0.06, 0.063, 0.077], [0.115, 0.035, 0.034, 0.05], [0.1215, 0.004, 0.002, 0.012]];
const g2 = (x, y, sx, sy) => Math.exp(-(x * x) / (2 * sx * sx) - (y * y) / (2 * sy * sy));
const mirror = (x, at) => Math.abs(x) - at;

function base(y) {
  let i = 0; while (i < PROFILE.length - 2 && y > PROFILE[i + 1][0]) i++;
  const a = PROFILE[i], b = PROFILE[i + 1], t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map((k) => a[k] + (b[k] - a[k]) * t);
}
/** Forward / outward relief of the face at (x, y), metres. */
function relief(x, y) {
  return 0.011 * g2(x, y - 0.008, 0.0075, 0.017) + 0.019 * g2(x, y + 0.015, 0.0095, 0.008) + 0.006 * g2(mirror(x, 0.0115), y + 0.02, 0.005, 0.005)   // nose: bridge, tip, wings
    - 0.0125 * g2(mirror(x, 0.032), y - 0.021, 0.0135, 0.0095) + 0.0065 * g2(mirror(x, 0.027), y - 0.041, 0.02, 0.007)                             // eye sockets, brow
    + 0.006 * g2(mirror(x, 0.047), y + 0.004, 0.013, 0.011) - 0.004 * g2(mirror(x, 0.044), y + 0.045, 0.012, 0.018)                                // cheek bone, hollow cheek
    + 0.0055 * g2(x, y + 0.044, 0.016, 0.004) + 0.0065 * g2(x, y + 0.0535, 0.014, 0.0045) - 0.0035 * g2(x, y + 0.063, 0.014, 0.004)                 // lips, groove below
    + 0.0075 * g2(x, y + 0.084, 0.016, 0.012);                                                                                                     // chin
}
/** Point of the head surface at azimuth f (0 = front), height y, pushed out by off. */
function surface(f, y, off = 0, smooth = false) {
  const [w, zf, zb] = base(y), s = Math.sin(f), c = Math.cos(f), x = w * s, r = smooth || c < 0 ? 0 : relief(x, y) * Math.min(1, c * 2.2);
  return [(w + off) * s, y, c > 0 ? -(zf + off) * c - r : -(zb + off) * c];
}
const COLS = 26;
const azimuth = (j) => { const s = (j / COLS) * 2 - 1, a = Math.abs(s); return Math.PI * Math.sign(s) * (0.3 * a + 0.7 * Math.pow(a, 2.2)); };

/** Grid over the head surface. ys = ring heights, at(f, y) -> point, keep(f, y) -> false drops quads whose corners are all outside, paint -> [r, g, b]. */
function shell(ys, at, keep, paint) {
  const pos = [], uv = [], idx = [], ok = [], tone = [], stride = COLS + 1;
  ys.forEach((y, i) => {
    for (let j = 0; j <= COLS; j++) {
      const f = azimuth(j); pos.push(...at(f, y)); uv.push(j / COLS * 1.2, y * 2); ok.push(!keep || keep(f, y)); if (paint) tone.push(...paint(f, y));
      if (i && j) { const q = i * stride + j; if (ok[q] || ok[q - 1] || ok[q - stride] || ok[q - stride - 1]) idx.push(q - stride - 1, q - 1, q - stride, q - 1, q, q - stride); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal;                                                       // weld the seam at the back of the head
  for (let q = 0; q < n.count; q += stride) { const e = q + COLS, v = new THREE.Vector3(n.getX(q) + n.getX(e), n.getY(q) + n.getY(e), n.getZ(q) + n.getZ(e)).normalize(); n.setXYZ(q, v.x, v.y, v.z); n.setXYZ(e, v.x, v.y, v.z); }
  g.userData.tone = tone;
  return g;
}
const put = (geo, color, o) => {
  const g = part(geo, color, { ...o, pos: [o.pos?.[0] || 0, (o.pos?.[1] || 0) + HEAD_Y, o.pos?.[2] || 0], head: true }), t = geo.userData.tone;
  if (t && t.length) { const c = g.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * t[i * 3], c.getY(i) * t[i * 3 + 1], c.getZ(i) * t[i * 3 + 2]); }
  return g;
};
const FACE = [-0.121, -0.114, -0.1, -0.087, -0.074, -0.0645, -0.058, -0.053, -0.0485, -0.0435, -0.037, -0.029, -0.021, -0.014, -0.005, 0.006, 0.015, 0.0225, 0.031, 0.04, 0.05, 0.066, 0.085, 0.102, 0.115, 0.1215];
/** Skin shading (multiplies the skin tone of the bot): lips, eye sockets, stubble, warm nose and cheeks. */
function skin(f, y) {
  if (Math.cos(f) < 0) return [0.96, 0.95, 0.95];
  const x = base(y)[0] * Math.sin(f), lip = Math.min(1, 1.3 * g2(x, y + 0.0485, 0.015, 0.0062)), line = 0.5 * g2(x, y + 0.0485, 0.018, 0.0018), eye = g2(mirror(x, 0.032), y - 0.02, 0.014, 0.0095);
  const beard = Math.max(0, Math.min(1, (-0.028 - y) * 40)) * (1 - lip) * 0.2, warm = 0.12 * g2(x, y + 0.012, 0.012, 0.012) + 0.08 * g2(mirror(x, 0.045), y + 0.012, 0.014, 0.014), k = 1 - 0.3 * eye - line - 0.18 * g2(x, y + 0.026, 0.012, 0.004);
  return [k * (1 - beard + warm * 0.4), k * (1 - beard - warm - 0.27 * lip), k * (1 - beard * 0.85 - warm - 0.27 * lip)];
}

/** Helmet shell: ellipsoid cut at polar angle cut(azimuth), from t0 (0 = top) to t1 (1 = rim); the last ring folds inwards (visible edge). */
function dome(rx, ry, rz, t0 = 0, t1 = 1, rim = true) {
  const cut = (f) => { const c = Math.cos(f); return 1.52 - 0.29 * Math.max(0, c) ** 1.5 + 0.5 * Math.max(0, -c) ** 1.3; };
  const pos = [], uv = [], idx = [], N = 22, M = t0 ? 2 : 8, rows = M + (rim ? 2 : 1), stride = N + 1;
  for (let i = 0; i < rows; i++) for (let j = 0; j <= N; j++) {
    const f = j / N * 2 * Math.PI, p = cut(f) * (t0 + (t1 - t0) * Math.min(1, i / M)), k = i > M ? 0.93 : 1, s = Math.sin(p) * k;
    pos.push(rx * s * Math.sin(f), ry * Math.cos(p) + (i > M ? 0.002 : 0), -rz * s * Math.cos(f)); uv.push(j / N * 1.4, Math.cos(p) * 0.25);
    if (i && j) { const q = i * stride + j; idx.push(q - stride - 1, q - stride, q - 1, q - 1, q - stride, q); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const softHat = () => {
  const g = loft([[0, 0.088, 0.1], [-0.004, 0.155, 0.165], [0.003, 0.158, 0.168], [0.012, 0.092, 0.104], [0.03, 0.09, 0.103], [0.058, 0.087, 0.1], [0.07, 0.074, 0.086], [0.073, 0.03, 0.035]], 20), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); if (r > 0.12) p.setY(i, p.getY(i) - 0.016 * (p.getZ(i) / r) ** 2 + 0.012 * (p.getX(i) / r) ** 2); }
  g.computeVertexNormals(); return g;
};

export function buildHead(p) {
  const L = [], both = (fn) => { fn(-1); fn(1); };
  L.push(put(loft([[-0.15, 0.062, 0.062, 0.012], [-0.1, 0.053, 0.055, 0.012], [-0.06, 0.052, 0.054, 0.018]], 12), WHITE, { kind: K.SKIN }));               // neck
  L.push(put(shell(FACE, (f, y) => surface(f, y), null, skin), WHITE, { kind: K.SKIN }));
  both((s) => {
    L.push(put(ell(0.013, 0.056, 0.034, 8, 6), 0xf0dcd4, { pos: [s * 0.08, 0.004, 0.012], rot: [0.12, s * 0.3, s * 0.08], kind: K.SKIN }));                  // ear + dark inner side
    L.push(put(ell(0.008, 0.034, 0.018, 6, 4), 0xd8b8ae, { pos: [s * 0.0855, 0.007, 0.009], rot: [0.12, s * 0.3, s * 0.08], kind: K.SKIN }));
    L.push(put(ell(0.024, 0.024, 0.024, 8, 6), 0xd8d2c8, { pos: [s * 0.032, 0.0205, -0.0645] }));                                                             // eye, iris, lids
    L.push(put(ell(0.0135, 0.0135, 0.006, 8, 4), 0x33291e, { pos: [s * 0.0315, 0.0205, -0.0745] }));
    L.push(put(new THREE.SphereGeometry(0.0133, 9, 4, 0, Math.PI * 2, 0, 1.12), 0xe8d4cc, { pos: [s * 0.032, 0.0205, -0.0645], rot: [-0.2, 0, 0], kind: K.SKIN }));
    L.push(put(new THREE.SphereGeometry(0.013, 9, 3, 0, Math.PI * 2, 0, 1.02), 0xe0c8c0, { pos: [s * 0.032, 0.0205, -0.0645], rot: [Math.PI, 0, 0], kind: K.SKIN }));
    L.push(put(ell(0.034, 0.0075, 0.012, 7, 4), HAIR, { pos: [s * 0.031, 0.041, -0.0905], rot: [0, -s * 0.36, s * 0.1], kind: 0 }));                          // eyebrow
  });
  // hair (short, higher at the front, down to the neck at the back) and balaclava, both cut from the face surface
  const hairAt = (f, y) => y - (0.062 - 0.1 * Math.max(0, 1 - Math.cos(f)) / 2 - 0.022 * g2(Math.abs(f) - 1.35, 0, 0.25, 1)), hairline = (f, y) => hairAt(f, y) > -0.004;
  const HR = [-0.05, -0.034, -0.018, 0.0, 0.02, 0.04, 0.056, 0.066, 0.08, 0.1, 0.115, 0.1215];
  L.push(put(shell(HR, (f, y) => surface(f, y, Math.max(-0.006, Math.min(1, hairAt(f, y) * 55 + 0.1) * (0.0075 + 0.002 * Math.sin(f * 11 + y * 190))), true), hairline), HAIR, { kind: K.HAIR }));
  const masked = (f, y) => y < (Math.cos(f) > 0 ? -0.004 - 0.012 * Math.abs(Math.sin(f)) : -0.016 + 0.05 * -Math.cos(f));
  const WR = [-0.121, -0.112, -0.09, -0.065, -0.042, -0.026, -0.014, -0.004, 0.012, 0.034];
  L.push(put(shell(WR, (f, y) => surface(f, y, masked(f, y) ? 0.006 + 0.0015 * Math.sin(y * 260 + Math.sin(f * 3)) : -0.006), masked), WRAP, { kind: K.WRAP }));
  L.push(put(loft([[-0.155, 0.074, 0.076, 0.01], [-0.135, 0.068, 0.07, 0.01], [-0.12, 0.07, 0.072, 0.01], [-0.1, 0.06, 0.066, 0.008]], 14), WRAP, { kind: K.WRAP }));
  // ballistic glasses: one curved lens (dark, lighter at the bottom), nose bridge, temples
  const LENS = [0.004, 0.018, 0.034], onLens = (f) => Math.abs(f) < 1.0;
  L.push(put(shell(LENS, (f, y) => { const a = surface(f, y, 0.009 + 0.006 * Math.cos(f), true); if (y < 0.006) a[1] += 0.014 * g2(a[0], 0, 0.009, 1); return a; }, onLens, (f, y) => { const k = 0.7 + 1.9 * (0.034 - y) / 0.03; return [k * 1.1, k, k * 0.8]; }), 0x2a3032, { kind: K.GLASSES }));
  L.push(put(shell([0.0335, 0.0375], (f, y) => surface(f, y, 0.01 + 0.006 * Math.cos(f), true), onLens), DARK, { kind: K.GLASSES }));
  both((s) => L.push(put(strap([s * 0.086, 0.03, -0.04], [s * 0.084, 0.022, 0.03], 0.008, 0.004), DARK, { kind: K.GLASSES })));
  // combat helmet: shell, team band, shroud, rails, headset, chin strap
  const H = { pos: [0, 0.024, 0.006], kind: K.HELMET };
  L.push(put(dome(0.102, 0.116, 0.119), p.helmet, { ...H, camo: true }));
  L.push(put(dome(0.1035, 0.1175, 0.1205, 0.72, 0.86, false), p.band, { ...H, accent: true }));
  L.push(put(rbox(0.04, 0.034, 0.014, 0.004), DARK, { pos: [0, 0.083, -0.113], rot: [-0.42, 0, 0], kind: K.HELMET }));
  L.push(put(rbox(0.022, 0.016, 0.016, 0.004), 0x33383a, { pos: [0, 0.084, -0.122], rot: [-0.42, 0, 0], kind: K.HELMET }));
  L.push(put(rbox(0.056, 0.026, 0.004, 0.0015), 0x3c4133, { pos: [0, 0.075, 0.119], rot: [0.5, 0, 0], kind: K.HELMET }));
  both((s) => {
    L.push(put(rbox(0.009, 0.018, 0.1, 0.003), DARK, { pos: [s * 0.1035, 0.045, 0.0], rot: [0.08, 0, 0], kind: K.HELMET }));
    L.push(put(rbox(0.026, 0.07, 0.056, 0.012), 0x3d4436, { pos: [s * 0.098, 0.002, 0.008], kind: K.HELMET }));
    L.push(put(ell(0.02, 0.078, 0.064, 8, 6), 0x202324, { pos: [s * 0.088, 0.002, 0.008], kind: K.HELMET }));
    L.push(put(strap([s * 0.083, 0.03, -0.045], [s * 0.05, -0.098, -0.05], 0.012, 0.003), 0x2f3329, { kind: K.HELMET }));
    L.push(put(strap([s * 0.05, -0.098, -0.05], [0, -0.1195, -0.075], 0.013, 0.004), 0x2f3329, { kind: K.HELMET }));
  });
  L.push(put(strap([-0.098, -0.012, -0.012], [-0.05, -0.052, -0.098], 0.005, 0.005), DARK, { kind: K.HELMET }));                                          // microphone arm
  L.push(put(ell(0.02, 0.013, 0.013, 6, 4), DARK, { pos: [-0.042, -0.052, -0.103], kind: K.HELMET }));
  L.push(put(softHat(), p.helmet, { pos: [0, 0.05, 0.004], rot: [0.06, 0, 0], camo: true, kind: K.BOONIE }));
  L.push(put(loft([[0.013, 0.0935, 0.1055], [0.028, 0.0925, 0.105]], 18), p.band, { pos: [0, 0.05, 0.004], rot: [0.06, 0, 0], accent: true, kind: K.BOONIE }));
  return L;
}
