// Berlin apartment blocks, part 1: wall runs (piers, lintels, sills, window glass) and the stairwell.
// B is the building context created by b-city-building.js.
import { tint } from './util.js';

export const K = { H: 3.2, T: 0.28, HW: 2.92, F0: 0.25, TO: 0.32, WI: 0.14, CW: 2.0, CORE_W: 4.0, CORE_L: 4.0, DW: 1.5 };

/**
 * Returns run(k, o): builds one straight wall on storey k.
 * o: { id, axis:'x'|'z', fixed, from, to, th, ops:[{c, ow, kind:'door'|'win'}], facade, nrm:[nx,nz], core }
 */
export function makeRunner(B) {
  const { S, obj, rnd } = B;
  const { HW } = K;
  return function run(k, o) {
    const y0 = B.L(k);
    const fa = !!o.facade;
    const pool = fa ? B.facadePool(k) : 'cplaster';
    const mat = fa ? (B.plat ? 'concrete' : 'stone') : 'plaster';
    const cellMat = fa ? undefined : 'wood';
    const hp = fa ? (B.plat ? 430 : 270) : 95;
    const base = fa ? B.facadeTint(k) : [0.97, 0.95, 0.9];
    const ops = o.ops.slice().sort((a, b) => a.c - b.c);
    const seq = [];
    let opi = 0;
    const grp = () => {
      if (!fa && !o.core) return B.group(`i${k}|${o.id}`, null);
      return B.group(`${fa ? 'f' : 'c'}${k}|${o.id}|${opi >> 1}`, fa ? o.nrm : null);
    };
    const rectOf = (a, b) => (o.axis === 'x'
      ? [a, b, o.fixed - o.th / 2, o.fixed + o.th / 2] : [o.fixed - o.th / 2, o.fixed + o.th / 2, a, b]);
    function mk(a, b, ya, yb, kind, poolN = pool, matN = mat, hpN = hp, cellM = cellMat, glass = false) {
      const len = b - a, hgt = yb - ya;
      if (len < 0.06 || hgt < 0.06) return null;
      const m = (a + b) / 2, y = y0 + (ya + yb) / 2;
      const at = o.axis === 'x' ? [m, y, o.fixed] : [o.fixed, y, m];
      const th = glass ? 0.05 : o.th;
      const yawG = glass && o.nrm ? Math.atan2(o.nrm[0], o.nrm[1]) : 0;                  // pane +z = facade normal (lit-window shader)
      const size = glass ? [len, hgt, th] : o.axis === 'x' ? [len, hgt, th] : [th, hgt, len];
      const gt = glass ? (B.litWindow?.() || tint(rnd, [0.9, 1, 1], 0.12)) : tint(rnd, base, fa ? 0.035 : 0.1);   // facade pieces nearly one coat of paint
      const part = S.part(obj, { pool: poolN, at, size, hp: hpN, mat: matN, tint: gt, rot: glass ? [0, yawG, 0] : undefined, frag: glass ? 2 : matN === 'plaster' ? 1 : 2, kind });
      part.rect = rectOf(a, b);
      part.lvl = k;
      S.cell(obj, [part], { material: cellM });
      const g = grp(); part.group = g; g.members.push(part);
      if (!glass) {
        B.levelParts[k].push(part);
        const tile = k >= 1 ? B.tileAt(k, ...(o.axis === 'x' ? [m, o.fixed] : [o.fixed, m])) : null;
        if (tile) S.link(part, [tile.part], 1);
        if (o.core) B.coreWall[k].push(part);
      }
      return part;
    }
    const solid = (a, b) => {
      const len = b - a;
      if (len < 0.06) return;
      const nseg = Math.max(1, Math.ceil(len / 3.0)), sl = len / nseg, parts = [];
      for (let i = 0; i < nseg; i++) {
        const pr = mk(a + i * sl, a + (i + 1) * sl, 0, HW, 'pier');
        parts.push(pr);
        if (pr && fa) B.decor?.pier(o, a + i * sl, a + (i + 1) * sl, pr.group, k);
      }
      seq.push({ solid: parts.filter(Boolean) });
    };
    let cur = o.from;
    for (const op of ops) {
      const a = op.c - op.ow / 2, b = op.c + op.ow / 2;
      solid(cur, a);
      const win = op.kind === 'win';
      const sill = win ? (B.plat ? 0.95 : 0.9) : 0, top = win ? (B.plat ? 2.3 : 2.45) : (op.kind === 'door' ? 2.25 : 2.1);
      const item = { lintel: mk(a, b, top, HW, 'lintel'), sill: win ? mk(a, b, 0, sill, 'sill') : null };
      if (win && fa) {
        const g = mk(a + 0.03, b - 0.03, sill + 0.03, top - 0.03, 'glass', 'cglass', 'glass', 8, 'glass', true);
        if (g) g.noShade = true;
        B.decor?.window(o, k, a, b, sill, top, grp());
      }
      if (fa && op.kind === 'door') B.decor?.door(o, a, b, grp());
      seq.push(item);
      opi++;
      cur = b;
    }
    solid(cur, o.to);
    // lintels rest on the piers beside them
    for (let i = 0; i < seq.length; i++) {
      const it = seq[i];
      if (!it.lintel) continue;
      const near = [];
      const L = seq[i - 1], R = seq[i + 1];
      if (L?.solid?.length) near.push(L.solid[L.solid.length - 1]);
      if (R?.solid?.length) near.push(R.solid[0]);
      if (near.length) S.link(it.lintel, near, 1);
    }
  };
}

/**
 * Two-flight stairs with a half landing for every storey. Flights are 2 m wide with their axes on odd world coordinates
 * (= AI nav cell centres), steps 0.4 x 0.7 so each nav cell sees only ~2 treads per flight.
 */
export function buildStairs(B) {
  const { S, obj } = B;
  const { CORE_W, F0 } = K;
  const xa = B.xa, zA0 = B.zA0;
  const RISE = 0.4, RUN = 0.7, N = 4, FW = 2.0;
  for (let k = 0; k < B.n; k++) {
    const L0 = B.L(k), grp = B.group('st' + k, null);
    const tread = (xc, zc, top, bottom, wid, dep) => {
      const part = S.part(obj, { pool: 'cpanel', at: [xc, (top + bottom) / 2, zc], size: [wid, top - bottom, dep], hp: 380, mat: 'concrete', tint: tint(B.rnd, [0.88, 0.88, 0.86], 0.08), frag: 2, kind: 'step' });
      S.cell(obj, [part]);
      part.group = grp; grp.members.push(part);
      if (k > 0 && B.coreWall[k].length) S.link(part, B.coreWall[k], 1);
      return part;
    };
    for (let i = 0; i < N; i++) {                                    // flight A: up toward -z from the corridor
      const top = L0 + RISE * (i + 1);
      tread(xa + FW / 2, zA0 - RUN * (i + 0.5), top, k === 0 ? F0 : top - 0.38, FW - 0.02, RUN);
    }
    const lt = L0 + RISE * N;
    tread(xa + CORE_W / 2, zA0 - RUN * N - 0.6, lt, lt - 0.3, CORE_W - 0.02, 1.2);   // landing
    for (let j = 0; j < N; j++) {                                    // flight B: back toward the corridor
      const top = lt + RISE * (j + 1);
      tread(xa + CORE_W - FW / 2, zA0 - RUN * N + RUN * (j + 0.5), top, top - 0.38, FW - 0.02, RUN);
    }
  }
}
