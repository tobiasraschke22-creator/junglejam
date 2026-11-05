// Afghan mud-brick house ('adobe', Gebirge villages): thick earth-coloured block walls (adobe pool, 1.2 x 0.75 m blocks), a door in the
// front wall (+z), small window openings, a flat roof of wooden beams with earth slabs. Blocks above a broken block fall; a roof
// without two supporting wall tops collapses.
import { groundRange, tint } from './util.js';

const BW = 1.2, BH = 0.75, BD = 0.5, ROWS = 4;   // block size (width, height, depth) and rows (3 m walls)
const EARTH = [1, 1, 1];

/** Brick-bond row edges along a wall of length L. */
function edges(L, odd) {
  const cols = Math.max(1, Math.round(L / BW)), w = L / cols, e = [];
  if (!odd || cols < 2) { for (let i = 0; i <= cols; i++) e.push(-L / 2 + i * w); return e; }
  e.push(-L / 2);
  for (let i = 0; i < cols; i++) e.push(-L / 2 + w / 2 + i * w);
  e.push(L / 2);
  return e;
}

export function buildAdobe(S, p, rnd) {
  const w = p.w, d = p.d;
  const g = groundRange(S.physics, p.x, p.z, w / 2 + 0.4, d / 2 + 0.4, p.rot);
  const obj = S.obj('adobe', p, g.min - 0.12);
  obj.chunkByCell = true;
  const HT = ROWS * BH - 0.12 + (g.max - g.min) * 0.5;      // wall height (a bit taller on a slope so the downhill side stays closed)
  const rows = Math.max(3, Math.round(HT / BH)), bh = HT / rows;
  const xd = (rnd() - 0.5) * (w - 4);                       // door position in the front wall
  const winRow = 2;
  const tops = [], rowsParts = new Map(), cells = new Map();

  /** One wall; skip(row, a, b) = opening. fixed = coordinate on the other axis. */
  function wall(id, axis, fixed, L, skip) {
    const rp = [];
    for (let r = 0; r < rows; r++) {
      const list = [], e = edges(L, r % 2 === 1);
      let k = 0;
      for (let i = 0; i < e.length - 1; i++) {
        const x0 = e[i], x1 = e[i + 1], cc = (x0 + x1) / 2, ww = x1 - x0;
        if (ww < 0.25) continue;
        if (skip && skip(r, x0, x1)) { k = 0; continue; }
        const size = axis === 'x' ? [ww * 0.985, bh * 0.985, BD] : [BD, bh * 0.985, ww * 0.985];
        const at = axis === 'x' ? [cc, (r + 0.5) * bh, fixed] : [fixed, (r + 0.5) * bh, cc];
        const part = S.part(obj, { pool: 'adobe', at, size, rot: [0, 0, 0], hp: 210 * (0.9 + rnd() * 0.2), mat: 'stone', tint: tint(rnd, EARTH, 0.1), frag: 3, kind: 'block' });
        part.a0 = x0; part.a1 = x1;
        list.push(part);
        const ck = `${id}:${Math.floor(r / 2)}:${Math.floor(k++ / 2)}:${Math.floor((cc + L / 2) / (BW * 2))}`;
        if (!cells.has(ck)) cells.set(ck, []);
        cells.get(ck).push(part);
        if (r === rows - 1) tops.push(part);
      }
      rp.push(list);
    }
    for (let r = 1; r < rows; r++) for (const up of rp[r]) {
      const below = rp[r - 1].filter((b) => b.a0 < up.a1 - 0.08 && b.a1 > up.a0 + 0.08);
      if (below.length) S.link(up, below, 1);
    }
    rowsParts.set(id, rp);
  }

  const door = (r, a, b) => r < 3 && a < xd + 0.7 && b > xd - 0.7;
  const win = (cx) => (r, a, b) => r === winRow && a < cx + 0.45 && b > cx - 0.45;
  wall('F', 'x', d / 2 - BD / 2, w, door);
  wall('B', 'x', -d / 2 + BD / 2, w, win((rnd() - 0.5) * (w - 3)));
  wall('L', 'z', -w / 2 + BD / 2, d - 2 * BD, win((rnd() - 0.5) * (d - 3)));
  wall('R', 'z', w / 2 - BD / 2, d - 2 * BD, rnd() < 0.5 ? win((rnd() - 0.5) * (d - 3)) : null);
  for (const parts of cells.values()) S.cell(obj, parts, { material: 'stone' });

  // flat roof: beams across the house, two halves of earth slabs on top
  const nb = Math.ceil((d + 0.4) / 0.55), step = (d + 0.4) / nb, beams = [];
  const leftTops = tops.filter((t) => t.local.x < -w / 2 + 0.6), rightTops = tops.filter((t) => t.local.x > w / 2 - 0.6);
  const nearest = (list, z) => list.reduce((a, b) => (Math.abs(b.local.z - z) < Math.abs(a.local.z - z) ? b : a), list[0]);
  for (let i = 0; i < nb; i++) {
    const lz = -d / 2 - 0.2 + (i + 0.5) * step;
    const b = S.part(obj, { pool: 'wood', at: [0, HT + 0.1, lz], size: [w + 0.7, 0.2, 0.28], hp: 120, mat: 'wood', tint: tint(rnd, [0.7, 0.62, 0.52], 0.12), frag: 2, kind: 'beam' });
    S.link(b, [nearest(leftTops, lz), nearest(rightTops, lz)], 1);
    beams.push(b);
  }
  const nz = Math.max(2, Math.round(d / 2.4)), sz = (d + 0.3) / nz;
  for (const sx of [-1, 1]) {
    const group = [];
    for (let k = 0; k < nz; k++) {
      const lz = -d / 2 - 0.15 + (k + 0.5) * sz;
      const slab = S.part(obj, { pool: 'adobe', at: [sx * (w + 0.7) / 4, HT + 0.33, lz], size: [(w + 0.7) / 2 * 0.99, 0.26, sz * 0.99], hp: 160, mat: 'stone', tint: tint(rnd, [0.9, 0.78, 0.66], 0.12), frag: 3, kind: 'slab' });
      const under = beams.filter((b) => Math.abs(b.local.z - lz) < sz / 2 + 0.2);
      S.link(slab, under.length ? under : [beams[0]], 1);
      group.push(slab);
    }
    S.cell(obj, group, { material: 'stone' });
  }
  for (const b of beams) S.cell(obj, [b], { material: 'wood' });
}
