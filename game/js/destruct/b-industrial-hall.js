// Factory hall (map urban-industrie, prop 'factory'): 40 x 28 m brick hall, 9 m high, walls of piers / sills / lintels with big window
// bands, gates and doors, a half collapsed roof of panels on steel columns, inside: machines, two catwalks on stairs (b-industrial-catwalk.js),
// crane runway with a bridge crane (b-industrial-crane.js). Object-local = world offsets (rot 0). p: { x, z }.
// Everything is destructible parts + cells with support links (lintels rest on piers, roof panels on lintels / columns).
import { kit } from './b-city-kit.js';
import { catwalks } from './b-industrial-catwalk.js';
import { crane } from './b-industrial-crane.js';
import { machines } from './b-industrial-machines.js';

export const HALL = { L: 40, W: 28, WH: 9, F0: 0.25, T: 0.6, SILL: 1.5, WTOP: 7.0 };
const BR = [0.7, 0.42, 0.34], STEEL = [0.3, 0.33, 0.36];
const GAPS = {   // walls: S (z -W/2), N (z +W/2), W (x -L/2), E (x +L/2); c = centre along the wall, w = width, top = lintel bottom
  S: [{ c: -9, w: 6, top: 5.4 }, { c: 12, w: 2.2, top: 2.8 }],
  N: [{ c: -4, w: 2.2, top: 2.8 }, { c: 10, w: 6, top: 5.4 }],
  W: [{ c: 7, w: 5, top: 5.2 }],
  E: [{ c: -10, w: 6, top: 5.4 }, { c: 10, w: 2.2, top: 2.8 }],
};

function wall(H, axis, fixed, a0, a1, gaps) {
  const { solid, part, cell, link, lintels } = H, { WH, F0, T, SILL, WTOP } = HALL;
  const at = (m, y) => (axis === 'x' ? [m, y, fixed] : [fixed, y, m]);
  const size = (len, hgt) => (axis === 'x' ? [len, hgt, T] : [T, hgt, len]);
  const gs = gaps.slice().sort((a, b) => a.c - b.c);
  const segs = [];
  let cur = a0;
  for (const g of gs) { segs.push({ a: cur, b: g.c - g.w / 2, gate: null }); segs.push({ a: g.c - g.w / 2, b: g.c + g.w / 2, gate: g }); cur = g.c + g.w / 2; }
  segs.push({ a: cur, b: a1, gate: null });
  const piers = [];
  for (const s of segs) {
    const len = s.b - s.a;
    if (len < 0.3) continue;
    if (s.gate) {                                              // gate / door: lintel above the opening, resting on the piers beside it
      const lin = part('cbrick', at((s.a + s.b) / 2, F0 + (s.gate.top + WH) / 2), size(len + 0.1, WH - s.gate.top), 300, 'stone', BR, { frag: 3, kind: 'lintel' });
      cell(lin, { material: 'stone' }); lintels.push(lin);
      s.lin = lin;
      continue;
    }
    const nb = Math.max(1, Math.round(len / 4.6)), step = len / nb, pw = 1.3;
    const ps = [];
    for (let i = 0; i <= nb; i++) {
      const c = i === 0 ? s.a + pw / 2 : i === nb ? s.b - pw / 2 : s.a + i * step;
      ps.push(solid('cbrick', at(c, F0 + WH / 2), size(pw, WH), 520, 'stone', BR, { frag: 3, kind: 'pier' }));
    }
    for (let i = 0; i < nb; i++) {                             // window bay: sill course below, lintel band above
      const x0 = ps[i].local[axis] + pw / 2, x1 = ps[i + 1].local[axis] - pw / 2, wl = x1 - x0;
      if (wl < 0.4) continue;
      const sill = solid('cbrick', at((x0 + x1) / 2, F0 + SILL / 2), size(wl, SILL), 400, 'stone', BR, { frag: 3, kind: 'sill' });
      const lin = part('cbrick', at((x0 + x1) / 2, F0 + (WTOP + WH) / 2), size(wl, WH - WTOP), 300, 'stone', BR, { frag: 3, kind: 'lintel' });
      cell(lin, { material: 'stone' }); link(lin, [ps[i], ps[i + 1]], 1); lintels.push(lin);
      void sill;
    }
    piers.push(...ps);
    s.ps = ps;
  }
  segs.forEach((s, i) => { if (s.lin) link(s.lin, [segs[i - 1]?.ps?.at(-1), segs[i + 1]?.ps?.[0]], 1); });
  return piers;
}

export function buildFactory(S, p, rnd) {
  const { L, W, WH, F0, T } = HALL;
  const K = kit(S, p, rnd, 'factory', L / 2 + 1, W / 2 + 1);
  const H = { ...K, S, rnd, lintels: [], cols: [], roof: [] };
  const { solid, link } = K;
  solid('cpanel', [0, (F0 - 0.3) / 2, 0], [L, F0 + 0.3, W], 1e9, 'concrete', [0.42, 0.42, 0.4], { frag: 0, kind: 'foundation' });
  wall(H, 'x', -W / 2 + T / 2, -L / 2, L / 2, GAPS.S); wall(H, 'x', W / 2 - T / 2, -L / 2, L / 2, GAPS.N);
  wall(H, 'z', -L / 2 + T / 2, -W / 2, W / 2, GAPS.W); wall(H, 'z', L / 2 - T / 2, -W / 2, W / 2, GAPS.E);
  for (const x of [-15, -5, 5, 15]) for (const z of [-8.5, 8.5]) H.cols.push(solid('cmetal', [x, F0 + (WH - 0.1) / 2, z], [0.5, WH - 0.1, 0.5], 900, 'metal', STEEL, { frag: 0, kind: 'column' }));
  // roof girders along z on the column rows, then panels on the girders and the lintels (rim); the east end and a few panels are gone
  const gird = [-15, -5, 5, 15].map((x) => {
    const g = solid('cmetal', [x, F0 + WH - 0.35, 0], [0.5, 0.6, W - 1.6], 700, 'metal', STEEL, { frag: 0, kind: 'girder' });
    link(g, H.cols.filter((c) => Math.abs(c.local.x - x) < 0.1), 1);
    return g;
  });
  const nx = 10, nz = 7, pw = (L - 0.4) / nx, pd = (W - 0.4) / nz;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = -L / 2 + 0.2 + (i + 0.5) * pw, z = -W / 2 + 0.2 + (j + 0.5) * pd;
    if (i >= 8 && j >= 2 && j <= 5) continue;                  // east end: fallen in
    if ((i * 7 + j * 13) % 9 === 0 || (i === 3 && j === 3)) continue;   // scattered holes
    const near = [...H.lintels.filter((q) => Math.abs(q.local.x - x) < pw * 0.95 && Math.abs(q.local.z - z) < pd * 0.95), ...gird.filter((g) => Math.abs(g.local.x - x) < 5.3)];
    if (!near.length) continue;
    const pan = solid('cpanel', [x, F0 + WH + 0.12, z], [pw - 0.05, 0.25, pd - 0.05], 160, 'concrete', [0.34, 0.35, 0.36], { frag: 2, kind: 'roof' });
    link(pan, near, 1);
    H.roof.push(pan);
  }
  catwalks(H); crane(H); machines(H);
}
