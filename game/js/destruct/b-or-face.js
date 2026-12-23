// Altstadt facade decoration (Karte urban-altstadt), visual only: wooden lattice (Holzgitter) in the window openings, door frames,
// striped cloth awnings over street-level doors / windows, bay windows (Erker) on upper floors. Every piece is linked to the wall part
// next to it, so it falls with the wall. f = { axis:'x'|'z', fixed, nrm:[nx,nz] } is one facade line in house-local coordinates.
import { tint } from './util.js';
import { K } from './b-town-kit.js';

const CLOTH = [[1.7, 0.45, 0.3], [0.35, 0.55, 1.35], [1.55, 1.2, 0.4], [0.45, 1.05, 0.55], [1.5, 0.78, 0.35], [1.1, 0.4, 0.75]];
const SHUTTER = [[0.5, 0.34, 0.2], [0.16, 0.42, 0.62], [0.2, 0.5, 0.42], [0.5, 0.34, 0.2], [0.6, 0.3, 0.16]];   // Läden: Holz, Blau, Türkis, Rostrot
const WOOD = [0.5, 0.34, 0.2], DARK = [0.34, 0.24, 0.16], WHITE = [1.45, 1.4, 1.3];

const at = (f, c, y, off) => (f.axis === 'x' ? [c, y, f.fixed + f.nrm[1] * off] : [f.fixed + f.nrm[0] * off, y, c]);
const sz = (f, along, h, deep) => (f.axis === 'x' ? [along, h, deep] : [deep, h, along]);

/** The wall part of storey k that covers the facade point `c` (nearest piece), or null. */
function wallAt(B, k, f, c) {
  let best = null, bd = 1e9;
  for (const p of B.levelParts[k] || []) {
    const r = p.rect, lo = f.axis === 'x' ? r[0] : r[2], hi = f.axis === 'x' ? r[1] : r[3];
    const across = f.axis === 'x' ? (r[2] + r[3]) / 2 : (r[0] + r[1]) / 2;
    if (Math.abs(across - f.fixed) > 0.2) continue;
    const dd = c < lo ? lo - c : c > hi ? c - hi : 0;
    if (dd < bd) { bd = dd; best = p; if (dd === 0) break; }
  }
  return best;
}

function deco(B, k, f, c, pool, mat, y, along, h, deep, off, base, hp = 18, rot) {
  const { S, obj, rnd } = B;
  const part = S.part(obj, { pool, at: at(f, c, B.L(k) + y, off), size: sz(f, along, h, deep), rot, hp, mat, tint: tint(rnd, base, 0.1), frag: 0, kind: 'deco' });
  const w = wallAt(B, k, f, c);
  if (w) S.link(part, [w], 1);
  return part;
}

/** Wooden lattice in a window opening: 3 uprights, 2 cross bars and a dark sill board outside. */
export function lattice(B, k, f, op) {
  const col = B.shutter ||= SHUTTER[Math.floor(B.rnd() * SHUTTER.length)], o = K.TH / 2 + 0.03, h = 1.15, y = (op.sill ?? 0.95) + h / 2;
  for (const dx of [-op.ow / 3, 0, op.ow / 3]) deco(B, k, f, op.c + dx, 'wood', 'wood', y, 0.05, h, 0.06, o, col, 12);
  for (const dy of [-0.2, 0.2]) deco(B, k, f, op.c, 'wood', 'wood', y + dy, op.ow, 0.045, 0.06, o, col, 12);
}

/** Door frame: two jambs and a header in lime-washed wood. */
export function doorFrame(B, k, f, op) {
  const o = K.TH / 2 + 0.05;
  for (const s of [-1, 1]) deco(B, k, f, op.c + s * (op.ow / 2 + 0.07), 'wood', 'wood', 1.1, 0.14, 2.2, 0.12, o, WHITE, 40);
  deco(B, k, f, op.c, 'wood', 'wood', 2.3, op.ow + 0.42, 0.2, 0.14, o, DARK, 40);
}

/** Cloth awning (3 stripes, slanted) over an opening at storey k. */
export function awning(B, k, f, op) {
  const { rnd } = B, col = CLOTH[Math.floor(rnd() * CLOTH.length)], dep = 1.1, sl = 0.32, y = (op.top ?? (op.kind === 'win' ? 2.1 : 2.2)) + 0.28;
  const n = 3, wdt = op.ow + 0.7;
  for (let i = 0; i < n; i++) {
    const c = op.c - wdt / 2 + (i + 0.5) * (wdt / n);
    const rot = f.axis === 'x' ? [f.nrm[1] * sl, 0, 0] : [0, 0, -f.nrm[0] * sl];
    const part = B.S.part(B.obj, { pool: 'cplaster', at: at(f, c, B.L(k) + y, K.TH / 2 + dep / 2 - 0.02), size: sz(f, wdt / n - 0.01, 0.04, dep), rot, hp: 14, mat: 'plaster', tint: tint(rnd, i % 2 ? WHITE : col, 0.06), frag: 0, kind: 'awning' });
    const w = wallAt(B, k, f, op.c);
    if (w) B.S.link(part, [w], 1);
  }
}

/** Bay window (Erker): a lattice box hanging from an upper-floor facade. */
export function bay(B, k, f, c) {
  const o = K.TH / 2 + 0.3;
  deco(B, k, f, c, 'wood', 'wood', 1.45, 1.9, 1.3, 0.6, o, DARK, 45);
  deco(B, k, f, c, 'wood', 'wood', 2.15, 2.15, 0.12, 0.8, o, WOOD, 40);
  for (const dx of [-0.55, 0, 0.55]) deco(B, k, f, c + dx, 'wood', 'wood', 1.45, 0.05, 1.0, 0.04, o + 0.32, WHITE, 12);
}
