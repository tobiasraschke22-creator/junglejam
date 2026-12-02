// Neonviertel signs (made-up glyphs only). Three prop types, all in the shared pools (plate = cmetal, glow = cglow):
//   nband  flush sign band on a facade (decor, falls with the wall it hangs on)      { w, h, y, c1, c2, n }
//   nblade vertical blade sign sticking out over the street (shootable, falls)       { len, y, c1, c2, n }
//   nbill  big roof billboard on struts (shootable, falls)                          { w, h, y, c1, c2, n }
// Local frame of every prop: +z = outward normal of the facade, x = along it, y = up from the ground.
import { neonKit, glyph, PALETTE, DARK, NEON_K } from './b-neon-kit.js';

const dk = (R) => DARK[Math.floor(R() * DARK.length)];

/** Glyph row (dir 'h': along local x) or stack (dir 'v': along local z, for blades). Boxes thinner than `th` deep. */
function glyphs(K, R, { cx, cy, cz, w, h, n: n0, c, dir, th, side }) {
  const n = K.low ? Math.max(2, Math.ceil(n0 * 0.6)) : n0;
  const gap = 0.3, cw = dir === 'h' ? (w / n) * (1 - gap) : h * 0.5, ch = dir === 'h' ? h : (w / n) * (1 - gap);
  const t = Math.max(0.06, Math.min(cw, ch) * 0.21);
  for (let i = 0; i < n; i++) {
    const off = ((i + 0.5) / n - 0.5) * (dir === 'h' ? w : h);
    for (const [x0, y0, x1, y1] of K.low ? glyph(R).slice(0, 2) : glyph(R)) {   // Niedrig: fewer strokes per glyph (triangle budget)
      const bw = Math.max(t, (x1 - x0) * cw), bh = Math.max(t, (y1 - y0) * ch), mx = (x0 + x1) / 2 - 0.5, my = 0.5 - (y0 + y1) / 2;
      if (dir === 'h') K.glow([cx + off + mx * cw, cy + my * ch, cz], [bw, bh, th], c);
      else K.glow([cx, cy + off * 0 + my * ch + (0.5 - (i + 0.5) / n) * h, cz + mx * cw], [th, bh, bw], c);
      void side;
    }
  }
}

/** Thin glowing frame (4 strips) in the plane of a plate. */
function frame(K, cx, cy, cz, w, h, t, c, th, vertical) {
  if (K.low && w * h < 8) return;                                       // Niedrig: small signs without the glow frame (triangle budget)
  if (!vertical) {
    for (const s of [-1, 1]) { K.glow([cx, cy + s * (h / 2 - t / 2), cz], [w, t, th], c); K.glow([cx + s * (w / 2 - t / 2), cy, cz], [t, h, th], c); }
  } else {
    for (const s of [-1, 1]) { K.glow([cx, cy + s * (h / 2 - t / 2), cz], [th, t, w], c); K.glow([cx, cy, cz + s * (w / 2 - t / 2)], [th, h, t], c); }
  }
}

/** Colour pair of a sign from its prop data (c1 / c2 are palette indices). */
const colors = (p, R) => [PALETTE[(p.c1 ?? Math.floor(R() * PALETTE.length)) % PALETTE.length], PALETTE[(p.c2 ?? Math.floor(R() * PALETTE.length)) % PALETTE.length]];

/** Support: a sign hangs on the facade parts next to it (so it comes down with the wall). */
function hangOn(S, obj, plate, lx, ly, wide) {
  const ne = S.neon, apts = ne.apts || (ne.apts = S.objs.filter((o) => o.type === 'apt' && o.info));
  const wp = obj.toWorld(lx, ly, 0.02);
  for (const apt of apts) {
    const l = apt.toLocal(wp);
    if (Math.abs(l.x) > apt.p.w / 2 + 0.6 || Math.abs(l.z) > apt.p.d / 2 + 0.6) continue;
    const near = apt.parts.filter((q) => q.alive && (q.kind === 'pier' || q.kind === 'lintel' || q.kind === 'sill') && Math.abs(q.local.y - l.y) < 2.2 && Math.hypot(q.local.x - l.x, q.local.z - l.z) < wide);
    if (near.length) S.link(plate, near.slice(0, 4), 1);
    return;
  }
}

function nband(S, p, rnd) {
  const R = rnd, w = p.w || 4, h = p.h || 0.6, K = neonKit(S, p, rnd, 'nband', w / 2, 0.3, 0);
  if (K.low && R() < 0.4) return;                                        // Niedrig: 40 % of the facade bands (triangle budget)
  const [c1, c2] = colors(p, R), y = p.y ?? 3.1, z = 0.07;
  const plate = K.dark([0, y, 0.04], [w, h + 0.16, 0.08], 40, null, { frag: 0 });
  plate.phys = false; hangOn(S, K.obj, plate, 0, y, w);
  frame(K, 0, y, z, w - 0.08, h + 0.06, 0.035, c2, 0.05, false);
  glyphs(K, R, { cx: 0, cy: y, cz: z, w: w - 0.3, h: h * 0.62, n: p.n || Math.max(2, Math.round(w / 0.9)), c: c1, dir: 'h', th: 0.06 });
  K.halo(0, y, 0.2, c1, w * 1.6, h * 3.4);
}

function nblade(S, p, rnd) {
  const R = rnd, len = p.len || 3, D = 1.0, K = neonKit(S, p, rnd, 'nblade', 0.6, D, 0), y = p.y ?? 5;
  if (K.low && R() < 0.35) return;                                       // Niedrig: 35 % of the blade signs
  const [c1, c2] = colors(p, R), tint = dk(R);
  const plate = K.part('cmetal', [0, y, D / 2 + 0.1], [0.12, len, D], 70, 'metal', { r: tint[0], g: tint[1], b: tint[2] }, { frag: 1 });
  K.cell(plate, { material: 'metal' });
  const arm = K.dark([0, y + len / 2 - 0.3, 0.05], [0.07, 0.07, 0.5], 40); arm.phys = false; K.link(arm, [plate], 1);
  hangOn(S, K.obj, plate, 0, y, 2.5);
  for (const s of [-1, 1]) {
    frame(K, 0, y, D / 2 + 0.1, D - 0.1, len - 0.1, 0.04, c2, 0.04, true);
    glyphs(K, R, { cx: s * 0.075, cy: y, cz: D / 2 + 0.1, w: D - 0.3, h: len - 0.4, n: p.n || Math.max(3, Math.round(len / 0.7)), c: c1, dir: 'v', th: 0.04 });
    if (s < 0) break;
  }
  K.halo(0.1, y, D / 2 + 0.1, c1, 2.8, len * 1.3, 1);
}

function nbill(S, p, rnd) {
  const R = rnd, w = p.w || 6, h = p.h || 2.4, K = neonKit(S, p, rnd, 'nbill', w / 2, 1.5, p.ground ?? null), y = p.y ?? 0;
  const [c1, c2] = colors(p, R), tint = dk(R);
  const legs = [-w / 2 + 0.5, w / 2 - 0.5].map((x) => K.solid('cmetal', [x, y + 0.6, 0], [0.14, 1.2, 0.14], 160, 'metal', { r: 0.2, g: 0.2, b: 0.24 }));
  const plate = K.part('cmetal', [0, y + 1.2 + h / 2, 0.06], [w, h, 0.14], 260, 'metal', { r: tint[0], g: tint[1], b: tint[2] }, { frag: 2 });
  K.link(plate, legs, 1); K.cell(plate, { material: 'metal' });
  frame(K, 0, y + 1.2 + h / 2, 0.15, w - 0.12, h - 0.1, 0.07, c2, 0.08, false);
  glyphs(K, R, { cx: 0, cy: y + 1.2 + h / 2, cz: 0.15, w: w - 0.8, h: h * 0.55, n: p.n || Math.max(3, Math.round(w / 1.2)), c: c1, dir: 'h', th: 0.1 });
  K.halo(0, y + 1.2 + h / 2, 0.3, c1, w * 1.5, h * 3);
  void NEON_K;
}

/** Neon tube (corner line / roof edge): one glowing bar, vertical (local y) or along local x, plus a long halo. { len, vert, c1 } */
function ntube(S, p, rnd) {
  const R = rnd, len = p.len || 6, K = neonKit(S, p, rnd, 'ntube', len / 2, 0.3, 0), [c1] = colors(p, R), y = p.y ?? 0;
  const a = p.vert ? [0.07, len, 0.07] : [len, 0.07, 0.07];
  const g = K.glow([0, y + (p.vert ? len / 2 : 0), 0.06], a, c1, { k: 1.25 }); g.phys = false;
  K.halo(0, y + (p.vert ? len / 2 : 0), 0.3, c1, p.vert ? 2.2 : len * 1.1, p.vert ? len * 1.05 : 2.2);
}

export const SIGN_PROPS_BUILD = { nband, nblade, nbill, ntube };
