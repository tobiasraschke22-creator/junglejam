// Neonviertel street life (all in shared pools, no new draw calls):
//   nstall   street kitchen: counter, awning with a glyph strip, pot with steam, plastic stools   { w }
//   nvend    glowing vending machine                                                              { c }
//   nlantern string of lanterns between two 3D points                                             { ax, ay, az, bx, by, bz, n }
//   ncable   bundle of cables between two 3D points                                               { ax, ay, az, bx, by, bz, n }
//   nac      cluster of air-conditioners with pipes on a facade (local +z = outward)              { n, y, w }
//   nsteam   gully grate that vents steam (steam sources are read by maps/urban-neon/steam.js)
import { neonKit, PALETTE, pickOf, glyph } from './b-neon-kit.js';

const AWN = [[0.9, 0.18, 0.2], [0.95, 0.7, 0.15], [0.2, 0.55, 0.85], [0.3, 0.75, 0.45], [0.85, 0.35, 0.65]];
const STOOL = [[0.9, 0.2, 0.2], [0.2, 0.5, 0.9], [0.95, 0.8, 0.2], [0.2, 0.75, 0.4]];
const MACH = [[0.85, 0.15, 0.2], [0.15, 0.4, 0.85], [0.9, 0.85, 0.85], [0.2, 0.7, 0.55], [0.9, 0.55, 0.1]];
const t = (a, k = 1) => ({ r: a[0] * k, g: a[1] * k, b: a[2] * k });

function nstall(S, p, R) {
  const w = p.w || 2.6, K = neonKit(S, p, R, 'nstall', w / 2 + 0.5, 1.4), a = pickOf(R, AWN), c = pickOf(R, PALETTE);
  const counter = K.solid('cmetal', [0, 0.45, 0.35], [w, 0.9, 0.7], 120, 'metal', t([0.7, 0.7, 0.72]));
  K.part('wood', [0, 0.92, 0.35], [w + 0.1, 0.06, 0.8], 40, 'wood', t([0.55, 0.38, 0.22]), { frag: 1 }).phys = false;
  const posts = [-w / 2, w / 2].map((x) => K.solid('cmetal', [x, 1.1, -0.45], [0.07, 2.2, 0.07], 100, 'metal', t([0.2, 0.2, 0.24])));
  const front = [-w / 2, w / 2].map((x) => K.part('cmetal', [x, 1.1, 0.7], [0.06, 2.2, 0.06], 80, 'metal', t([0.2, 0.2, 0.24])));
  const awn = K.part('cplaster', [0, 2.25, 0.12], [w + 0.5, 0.07, 1.6], 50, 'plaster', t(a, 0.9), { frag: 1, rot: [-0.14, 0, 0] });
  K.link(awn, [...posts, ...front], 1);
  K.glow([0, 2.1, 0.7], [w - 0.2, 0.05, 0.05], [1.0, 0.65, 0.3], { k: 1.6 });            // warm strip under the awning
  K.glow([0, 2.0, 0.2], [w - 0.4, 0.04, 0.04], [1.0, 0.8, 0.5], { k: 1.2 });
  for (let i = 0, n = Math.max(2, Math.round(w / 0.8)); i < n; i++) {                       // glyph strip on the awning edge
    const x = ((i + 0.5) / n - 0.5) * (w - 0.3);
    for (const [x0, y0, x1, y1] of K.low ? glyph(R).slice(0, 2) : glyph(R)) K.glow([x + (x0 + x1 - 1) * 0.14, 2.42 - (y0 + y1) * 0.11, 0.94], [Math.max(0.035, (x1 - x0) * 0.28), Math.max(0.035, (y1 - y0) * 0.22), 0.04], c, { k: 2 });
  }
  K.halo(0, 2.1, 1.2, c, w * 1.6, 2.6);
  const pot = K.part('drum', [-w * 0.2, 1.08, 0.35], [0.5, 0.36, 0.5], 40, 'metal', t([0.55, 0.57, 0.6]), { frag: 1 }); pot.phys = false;
  K.part('cmetal', [w * 0.22, 1.0, 0.32], [0.45, 0.1, 0.4], 30, 'metal', t([0.12, 0.12, 0.13])).phys = false;
  const sp = K.obj.toWorld(-w * 0.2, 1.3, 0.35);
  (S.neon.steam ||= []).push({ x: sp.x, y: sp.y, z: sp.z, s: 1 });
  for (let i = 0, ns = K.low ? 1 : 3 + (R() < 0.5 ? 1 : 0); i < ns; i++) {                      // plastic stools (Niedrig: one)
    const x = (R() - 0.5) * (w + 0.6), z = 1.4 + R() * 0.7, s = K.part('cplaster', [x, 0.22, z], [0.32, 0.44, 0.32], 30, 'plaster', t(pickOf(R, STOOL)), { frag: 1, rot: [0, R() * 3, 0] });
    s.phys = false;
  }
  if (!K.obj.cells.length) K.cell(counter);
}

function nvend(S, p, R) {
  const K = neonKit(S, p, R, 'nvend', 0.5, 0.5), c = pickOf(R, PALETTE), body = pickOf(R, MACH);
  if (K.low && R() < 0.5) return;                                   // Niedrig: half of the vending machines (triangle budget)
  const b = K.solid('cmetal', [0, 0.95, 0], [0.85, 1.9, 0.8], 150, 'metal', t(body, 0.8));
  const panel = K.glow([0, 1.15, 0.41], [0.7, 1.3, 0.04], c, { k: 1.8 }); K.link(panel, [b], 1);
  K.glow([0, 1.78, 0.41], [0.6, 0.12, 0.04], pickOf(R, PALETTE), { k: 2.4 }).phys = false;
  for (let i = 0; i < 4; i++) K.part('cmetal', [-0.22 + (i % 2) * 0.44, 1.25 + Math.floor(i / 2) * 0.4, 0.43], [0.3, 0.3, 0.03], 20, 'metal', t(pickOf(R, MACH), 0.9)).phys = false;
  K.dark([0, 0.35, 0.42], [0.5, 0.18, 0.04], 20).phys = false;
  K.halo(0, 1.2, 0.8, c, 2.6, 2.4);
}

function sagLine(K, a, b, n, sag) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const u = i / n; pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u]); }
  return pts;
}
const loc = (K, x, y, z) => { const d = K.obj.toLocal({ x, y: y + K.obj.y, z }); return [d.x, d.y, d.z]; };

function nlantern(S, p, R) {
  const K = neonKit(S, { x: (p.ax + p.bx) / 2, z: (p.az + p.bz) / 2, rot: 0 }, R, 'nlantern', 1, 1, 0);
  const a = loc(K, p.ax, p.ay, p.az), b = loc(K, p.bx, p.by, p.bz), n = K.low ? Math.ceil((p.n || 7) / 2) : p.n || 7, pts = sagLine(K, a, b, n, 0.7);
  for (let i = 0; i < n; i++) K.beam('cmetal', pts[i], pts[i + 1], 0.025, 'metal', t([0.05, 0.05, 0.06]), 8);
  const warm = [[1.0, 0.25, 0.1], [1.0, 0.55, 0.12], [1.0, 0.2, 0.35]];
  for (let i = 1; i < n; i++) {
    const q = pts[i], c = pickOf(R, warm);
    K.glow([q[0], q[1] - 0.22, q[2]], [0.26, 0.3, 0.26], c, { k: 2.1 });
    K.dark([q[0], q[1] - 0.04, q[2]], [0.05, 0.1, 0.05], 8).phys = false;
  }
}

function ncable(S, p, R) {
  const K = neonKit(S, { x: (p.ax + p.bx) / 2, z: (p.az + p.bz) / 2, rot: 0 }, R, 'ncable', 1, 1, 0);
  const a = loc(K, p.ax, p.ay, p.az), b = loc(K, p.bx, p.by, p.bz), strands = K.low ? 1 : p.n || 3, segs = K.low ? 2 : 4;   // Niedrig: one strand, two segments (triangle budget)
  for (let s = 0; s < strands; s++) {
    const o = [(R() - 0.5) * 0.14, (R() - 0.5) * 0.12, (R() - 0.5) * 0.14], pts = sagLine(K, [a[0] + o[0], a[1] + o[1], a[2] + o[2]], [b[0] + o[0], b[1] + o[1], b[2] + o[2]], segs, 0.35 + R() * 0.4);
    for (let i = 0; i < segs; i++) K.beam('cmetal', pts[i], pts[i + 1], 0.03 + R() * 0.02, 'metal', t([0.03, 0.03, 0.035]), 8);
  }
  const m = sagLine(K, a, b, 2, 0.5)[1];
  if (!K.low) K.dark([m[0], m[1] - 0.02, m[2]], [0.18, 0.3, 0.18], 12).phys = false;   // junction box on the bundle
}

function nac(S, p, R) {
  const n = p.n || 3, K = neonKit(S, p, R, 'nac', 2, 0.5, 0), y = p.y ?? 7, w = p.w || 3;
  if (K.low && R() < 0.75) return;                                  // Niedrig: a quarter of the AC clusters (triangle budget)
  const rack = K.dark([0, y - 0.3, 0.22], [w, 0.05, 0.4], 40); rack.phys = false;
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * w, u = K.part('cmetal', [x, y, 0.28], [0.7, 0.5, 0.45], 40, 'metal', t([0.78, 0.8, 0.82], 0.55), { frag: 1 });
    u.phys = false; K.link(u, [rack], 1);
    K.dark([x, y, 0.52], [0.42, 0.42, 0.04], 10).phys = false;
    K.beam('cmetal', [x, y - 0.2, 0.2], [x + (R() - 0.5) * 0.8, y - 1.6, 0.06], 0.04, 'metal', t([0.7, 0.7, 0.72], 0.4), 8);
  }
  if (R() < 0.5) K.glow([w / 2 + 0.2, y + 0.3, 0.1], [0.07, 0.07, 0.07], [1.0, 0.1, 0.1], { k: 2.6 });
}

function nsteam(S, p, R) {
  const K = neonKit(S, p, R, 'nsteam', 0.5, 0.5);
  K.part('cmetal', [0, 0.02, 0], [0.9, 0.04, 0.9], 1e9, 'metal', t([0.08, 0.08, 0.1])).phys = false;
  for (let i = -2; i <= 2; i++) K.glow([i * 0.16, 0.05, 0], [0.05, 0.02, 0.7], [1.0, 0.35, 0.2], { k: 0.9 });
  const w = K.obj.toWorld(0, 0.3, 0);
  (S.neon.steam ||= []).push({ x: w.x, y: w.y, z: w.z, s: 1.6 });
}

export const STREET_BUILD = { nstall, nvend, nlantern, ncable, nac, nsteam };
