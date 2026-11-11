// Shared pieces of the Frontlinie town houses and barns (b-town*.js, b-barn.js): size constants, snapping to the AI nav grid, the
// build context B (levels, collapse groups, slab tiles) and the wall runner (piers, lintels, sills, window ledges).
// Everything is made of parts / cells / support links of core.js, so facades, floors and roofs break and collapse storey by storey.
import { tint } from './util.js';

/** H storey height, T slab thickness, HW wall height of one storey, TH exterior / WI interior wall thickness, DW door width. */
export const K = { H: 2.8, T: 0.2, HW: 2.6, TH: 0.3, WI: 0.14, DW: 1.5, SW: 1.4, RISE: 0.4, RUN: 0.7 };
const odd = (v) => 2 * Math.round((v - 1) / 2) + 1;

/** Local coordinate -> nearest local value whose world coordinate is odd (= centre of a 2 m AI nav cell). rot is a multiple of 90 deg. */
export function snapper(obj) {
  const xIsX = Math.abs(obj.c) > 0.5, zIsX = Math.abs(obj.s) > 0.5;
  const kx = Math.sign(xIsX ? obj.c : -obj.s), ox = xIsX ? obj.x : obj.z;
  const kz = Math.sign(zIsX ? obj.s : obj.c), oz = zIsX ? obj.x : obj.z;
  return { x: (lx) => kx * (odd(ox + kx * lx) - ox), z: (lz) => kz * (odd(oz + kz * lz) - oz) };
}

/** Build context. cfg: { pool, mat, hp, wall:[r,g,b] tint, ... }; F0 (foundation top, obj-local) is set by the caller. */
export function makeCtx(S, obj, rnd, cfg, levels) {
  const B = {
    S, obj, rnd, cfg, F0: 0, snap: snapper(obj),
    L: (k) => B.F0 + k * K.H,
    levelParts: Array.from({ length: levels + 1 }, () => []),
    tiles: Array.from({ length: levels + 1 }, () => []),
    groups: new Map(), ext: [],
    group(key, nrm) {
      let gr = B.groups.get(key);
      if (!gr) {
        const dx = nrm ? nrm[0] * obj.c + nrm[1] * obj.s : 0, dz = nrm ? -nrm[0] * obj.s + nrm[1] * obj.c : 0;
        gr = { members: [], kick: () => ({ vel: { x: dx * 1.8 + (rnd() - 0.5) * 0.4, y: -0.3, z: dz * 1.8 + (rnd() - 0.5) * 0.4 }, ang: { x: dz * 0.9, y: (rnd() - 0.5) * 0.3, z: -dx * 0.9 } }) };
        B.groups.set(key, gr);
      }
      return gr;
    },
    tileAt(k, lx, lz) {
      let best = null, bd = 1e9;
      for (const t of B.tiles[k]) {
        const dx = Math.max(t.x0 - lx, 0, lx - t.x1), dz = Math.max(t.z0 - lz, 0, lz - t.z1), dd = dx * dx + dz * dz;
        if (dd < bd) { bd = dd; best = t; if (dd === 0) break; }
      }
      return best;
    },
  };
  return B;
}

/**
 * Returns run(k, o): builds one straight wall on storey k.
 * o: { id, axis:'x'|'z', fixed, from, to, th, ops:[{c, ow, kind:'door'|'win'|'gate'|'idoor', top?}], facade, nrm:[nx,nz], h?, pool?, mat?, hp?, base? }
 */
export function makeRun(B) {
  const { S, obj, rnd, cfg } = B;
  return function run(k, o) {
    const y0 = B.L(k), Hh = o.h ?? K.HW, pool = o.pool || cfg.pool, mat = o.mat || cfg.mat, hp = o.hp ?? cfg.hp, base = o.base || cfg.wall;
    const ax = o.axis === 'x', ext = !!o.facade;
    const ops = o.ops.slice().sort((a, b) => a.c - b.c), seq = [];
    let opi = 0;
    const mk = (a, b, ya, yb, kind) => {
      if (b - a < 0.06 || yb - ya < 0.06) return null;
      const m = (a + b) / 2, y = y0 + (ya + yb) / 2;
      const part = S.part(obj, { pool, at: ax ? [m, y, o.fixed] : [o.fixed, y, m], size: ax ? [b - a, yb - ya, o.th] : [o.th, yb - ya, b - a], hp, mat, tint: tint(rnd, base, 0.08), frag: 2, kind });
      part.rect = ax ? [a, b, o.fixed - o.th / 2, o.fixed + o.th / 2] : [o.fixed - o.th / 2, o.fixed + o.th / 2, a, b];
      S.cell(obj, [part]);
      const g = B.group(`${k}|${o.id}|${opi >> 1}`, ext ? o.nrm : null);
      part.group = g; g.members.push(part);
      part.lvl = k;
      B.levelParts[k].push(part);
      if (ext) B.ext.push(part);
      if (k >= 1) { const t = B.tileAt(k, ...(ax ? [m, o.fixed] : [o.fixed, m])); if (t) S.link(part, [t.part], 1); }
      return part;
    };
    const solid = (a, b) => {
      const len = b - a;
      if (len < 0.06) return;
      const n = Math.max(1, Math.ceil(len / 2.6)), sl = len / n, ps = [];
      for (let i = 0; i < n; i++) ps.push(mk(a + i * sl, a + (i + 1) * sl, 0, Hh, 'pier'));
      seq.push({ solid: ps.filter(Boolean) });
    };
    const ledge = (op, sill) => {                                       // white sill board outside the window (visual, falls with the sill)
      const off = o.th / 2 + 0.07, y = y0 + (op.sill ?? 0.95) + 0.04;
      const at = ax ? [op.c, y, o.fixed + o.nrm[1] * off] : [o.fixed + o.nrm[0] * off, y, op.c];
      const size = ax ? [op.ow + 0.3, 0.08, 0.16] : [0.16, 0.08, op.ow + 0.3];
      const l = S.part(obj, { pool: 'wood', at, size, hp: 25, mat: 'wood', tint: tint(rnd, [1.5, 1.45, 1.35], 0.05), frag: 1, kind: 'ledge' });
      S.link(l, [sill], 1);
    };
    let cur = o.from;
    for (const op of ops) {
      const a = op.c - op.ow / 2, b = op.c + op.ow / 2;
      solid(cur, a);
      const win = op.kind === 'win';
      const top = op.top ?? (win ? 2.1 : op.kind === 'gate' ? 3.0 : 2.2);
      const item = { lintel: mk(a, b, top, Hh, 'lintel'), sill: win ? mk(a, b, 0, op.sill ?? 0.95, 'sill') : null };
      if (win && ext && item.sill) ledge(op, item.sill);
      seq.push(item);
      opi++;
      cur = b;
    }
    solid(cur, o.to);
    for (let i = 0; i < seq.length; i++) {                              // lintels rest on the piers beside them
      if (!seq[i].lintel) continue;
      const near = [], Lf = seq[i - 1], Rt = seq[i + 1];
      if (Lf?.solid?.length) near.push(Lf.solid[Lf.solid.length - 1]);
      if (Rt?.solid?.length) near.push(Rt.solid[0]);
      if (near.length) S.link(seq[i].lintel, near, 1);
    }
  };
}
