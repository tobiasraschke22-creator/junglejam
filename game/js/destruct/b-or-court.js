// Altstadt mosque court and town props (Karte urban-altstadt): fountain, arcade (columns + arches + gallery roof), minaret (landmark,
// not enterable), gate arch over a lane, low garden wall, well. Everything is made of stone / adobe pieces with support links.
import { kit } from './b-city-kit.js';

const LIME = [1.45, 1.42, 1.32], SAND = [1.2, 1.02, 0.78], TILE = [0.2, 0.55, 0.62];

/** Round basin (ring of 8 pieces) with water and a bowl column in the middle. p: { x, z, r (outer radius, default 2.4) }. */
export function buildFountain(S, p, rnd) {
  const R = p.r || 2.4, { part, solid } = kit(S, p, rnd, 'orfountain', R, R);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, rr = R - 0.3, sl = 2 * rr * Math.tan(Math.PI / 8) + 0.12;
    solid('stone', [Math.cos(a) * rr, 0.3, Math.sin(a) * rr], [0.6, 0.6, sl], 260, 'stone', LIME, { frag: 3, rot: [0, -a, 0], kind: 'basin' });
  }
  part('cglass', [0, 0.38, 0], [R * 1.7, 0.04, R * 1.7], 1e9, 'glass', [0.35, 0.8, 0.9], { frag: 0, kind: 'water' });
  const col = solid('stone', [0, 0.9, 0], [0.5, 1.8, 0.5], 300, 'stone', LIME, { frag: 3, kind: 'column' });
  const bowl = part('stone', [0, 1.9, 0], [1.4, 0.25, 1.4], 160, 'stone', LIME, { frag: 3 });
  const top = part('stone', [0, 2.2, 0], [0.5, 0.4, 0.5], 100, 'stone', TILE, { frag: 2 });
  S.link(bowl, [col], 1); S.link(top, [bowl], 1);
}

/** Arcade: p { x, z, rot, len, h (column height, default 3.2), depth (gallery roof, default 3) }. Columns every ~3.2 m along local x, front at +z. */
export function buildArcade(S, p, rnd) {
  const len = p.len, n = Math.max(2, Math.round(len / 3.2)), sp = len / n, h = p.h || 3.2, dep = p.depth || 3;
  const { part, solid, link } = kit(S, p, rnd, 'orarcade', len / 2, dep / 2);
  const cols = [];
  for (let i = 0; i <= n; i++) cols.push(solid('stone', [-len / 2 + i * sp, h / 2, 0], [0.55, h, 0.55], 320, 'stone', LIME, { frag: 3, kind: 'column' }));
  const arches = [];
  for (let i = 0; i < n; i++) {
    const cx = -len / 2 + (i + 0.5) * sp;
    const beam = solid('stone', [cx, h + 0.25, 0], [sp - 0.05, 0.5, 0.7], 240, 'stone', SAND, { frag: 3, kind: 'lintel' });
    link(beam, [cols[i], cols[i + 1]], 1);
    for (const s of [-1, 1]) {                                        // pointed-arch corners: two diamonds under the beam
      const b = part('stone', [cx + s * (sp / 2 - 0.35), h - 0.2, 0], [0.5, 0.5, 0.55], 120, 'stone', LIME, { frag: 2, rot: [0, 0, Math.PI / 4], kind: 'bracket' });
      link(b, [cols[i + (s > 0 ? 1 : 0)]], 1);
    }
    arches.push(beam);
  }
  const roof = [];
  for (let i = 0; i < n; i++) {
    const r = solid('stone', [-len / 2 + (i + 0.5) * sp, h + 0.65, -dep / 2 + 0.7], [sp, 0.3, dep], 200, 'stone', SAND, { frag: 3, kind: 'roof' });
    link(r, [arches[i]], 1); roof.push(r);
  }
}

/** Minaret (landmark): square base, shaft, balcony, upper shaft, stepped cap, finial. p { x, z, h (default 24) }. */
export function buildMinaret(S, p, rnd) {
  const H = p.h || 24, { obj, part, solid, link, cell } = kit(S, p, rnd, 'orminaret', 2.4, 2.4);
  const b = solid('stone', [0, 3, 0], [4.2, 6, 4.2], 900, 'stone', LIME, { frag: 3, kind: 'base' });
  let prev = b, y = 6;
  const seg = (sx, hh, tone, o = {}) => {
    const q = part('stone', [0, y + hh / 2, 0], [sx, hh, sx], o.hp || 500, 'stone', tone, { frag: 3, kind: 'shaft' });
    cell(q, { material: 'stone' }); link(q, [prev], 1);
    prev = q; y += hh; return q;
  };
  seg(2.6, (H - 6) * 0.55, LIME);
  seg(3.6, 0.5, TILE, { hp: 300 });                              // balcony ring
  seg(2.1, (H - 6) * 0.35, LIME);
  seg(2.5, 0.4, TILE, { hp: 200 });
  seg(1.5, 1.4, SAND, { hp: 200 });
  seg(0.8, 1.0, TILE, { hp: 120 });
  const fin = part('cmetal', [0, y + 0.6, 0], [0.1, 1.2, 0.1], 60, 'metal', [0.85, 0.7, 0.2], { frag: 0 });
  link(fin, [prev], 1);
}

/** Arched gate over a lane: p { x, z, rot, span (clear width, default 4), top (height of the gate house above the arch, default 3) }. Local x = across the lane. */
export function buildGate(S, p, rnd) {
  const span = p.span || 4, clear = 3.3, top = p.top || 3, depth = p.depth || 3;
  const { part, solid, link } = kit(S, p, rnd, 'orgate', span / 2 + 1, depth / 2);
  const L = solid('adobe', [-span / 2 - 0.5, clear / 2, 0], [1.0, clear, depth], 400, 'adobe', SAND, { frag: 3, kind: 'pier' });
  const R = solid('adobe', [span / 2 + 0.5, clear / 2, 0], [1.0, clear, depth], 400, 'adobe', SAND, { frag: 3, kind: 'pier' });
  const lin = solid('adobe', [0, clear + 0.4, 0], [span + 2.0, 0.8, depth], 300, 'adobe', SAND, { frag: 3, kind: 'lintel' });
  link(lin, [L, R], 1);
  const up = solid('adobe', [0, clear + 0.8 + top / 2, 0], [span + 2.0, top, depth], 300, 'adobe', SAND, { frag: 3, kind: 'upper' });
  link(up, [lin], 1);
  for (const s of [-1, 1]) {
    const b = part('stone', [s * (span / 2 - 0.25), clear - 0.25, 0], [0.5, 0.5, depth * 0.8], 100, 'stone', LIME, { frag: 2, rot: [0, 0, Math.PI / 4], kind: 'bracket' });
    link(b, [s < 0 ? L : R], 1);
  }
}

/** Low garden / court wall piece: p { x, z, rot, len, h (default 2.4) }. */
export function buildGardenWall(S, p, rnd) {
  const len = p.len, h = p.h || 2.4, n = Math.max(1, Math.ceil(len / 2.6)), sl = len / n;
  const { part, solid, link } = kit(S, p, rnd, 'orwall', len / 2, 0.3);
  for (let i = 0; i < n; i++) {
    const q = solid('adobe', [-len / 2 + (i + 0.5) * sl, h / 2, 0], [sl + 0.02, h, 0.4], 200, 'adobe', SAND, { frag: 3, kind: 'wall' });
    const cap = part('adobe', [-len / 2 + (i + 0.5) * sl, h + 0.08, 0], [sl + 0.02, 0.16, 0.55], 80, 'adobe', LIME, { frag: 2, kind: 'cap' });
    link(cap, [q], 1);
  }
}

/** Well: stone ring with a wooden beam and bucket. */
export function buildWell(S, p, rnd) {
  const { part, solid, link } = kit(S, p, rnd, 'orwell', 1, 1);
  const ring = solid('stone', [0, 0.45, 0], [1.5, 0.9, 1.5], 260, 'stone', LIME, { frag: 3 });
  part('cglass', [0, 0.8, 0], [1.1, 0.03, 1.1], 1e9, 'glass', [0.1, 0.18, 0.2], { frag: 0 });
  for (const s of [-1, 1]) link(part('wood', [s * 0.65, 1.5, 0], [0.12, 1.4, 0.12], 60, 'wood', [0.5, 0.35, 0.22], { frag: 1 }), [ring], 1);
  link(part('wood', [0, 2.15, 0], [1.5, 0.12, 0.14], 60, 'wood', [0.5, 0.35, 0.22], { frag: 1 }), [ring], 1);
}
