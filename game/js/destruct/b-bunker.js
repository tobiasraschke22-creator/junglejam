// Half-sunk concrete bunker: heavy concrete block walls (firing slits in front, entrance at the back),
// a log roof carrying a sandbag parapet. Strong: bullets chip, grenades / barrels / rockets bring it down.
import { groundRange, tint } from './util.js';

const BH = 0.4, ROWS = 6, BW = 0.9, BD = 0.6;

function edges(L, bw, odd) {
  const cols = Math.max(1, Math.round(L / bw)), w = L / cols, e = [];
  if (!odd || cols < 2) { for (let i = 0; i <= cols; i++) e.push(-L / 2 + i * w); return e; }
  e.push(-L / 2);
  for (let i = 0; i < cols; i++) e.push(-L / 2 + w / 2 + i * w);
  e.push(L / 2);
  return e;
}

export function buildBunker(S, p, rnd) {
  const w = p.w, d = p.d;
  const g = groundRange(S.physics, p.x, p.z, w / 2 + 0.6, d / 2 + 0.6, p.rot);
  const gAt = (lx, lz) => S.physics.heightAt(p.x + lx * Math.cos(p.rot) + lz * Math.sin(p.rot), p.z - lx * Math.sin(p.rot) + lz * Math.cos(p.rot));
  const gF = gAt(0, d / 2 + 0.7), gB = gAt(0, -d / 2 - 0.7);
  const entr = gB <= gF ? 'B' : 'F';           // entrance on the lower side so the door is not buried
  const obj = S.obj('bunker', p, (entr === 'B' ? gB : gF) - 0.05);
  obj.chunkByCell = true;
  const col = () => tint(rnd, [1, 1, 1], 0.1);
  const HT = ROWS * BH;
  const rowsParts = new Map();   // wall id -> rows of parts
  const cells = new Map();
  const tops = { left: [], right: [] };

  /** openings: (row, x0, x1) -> true if the block there is missing */
  function wall(id, axis, fixed, L, center, skip) {
    const rp = [];
    for (let r = 0; r < ROWS; r++) {
      const e = edges(L, BW, r % 2 === 1), list = [];
      let run = 0, k = 0;
      for (let i = 0; i < e.length - 1; i++) {
        const x0 = e[i], x1 = e[i + 1], cc = (x0 + x1) / 2, ww = x1 - x0;
        if (ww < 0.2) continue;
        if (skip && skip(r, center + x0, center + x1)) { run++; k = 0; continue; }
        const size = axis === 'x' ? [ww * 0.985, BH * 0.985, BD * 0.97] : [BD * 0.97, BH * 0.985, ww * 0.985];
        const at = axis === 'x' ? [center + cc, (r + 0.5) * BH, fixed] : [fixed, (r + 0.5) * BH, center + cc];
        const part = S.part(obj, { pool: 'concrete', at, size, rot: [0, 0, 0], hp: 300 * (0.9 + rnd() * 0.2), mat: 'concrete', tint: col(), frag: 3, kind: 'block' });
        part.a0 = center + x0; part.a1 = center + x1; part.wallId = id;
        list.push(part);
        const ck = `${id}:${r}:${run}:${Math.floor(k / 2)}`;
        k++;
        if (!cells.has(ck)) cells.set(ck, []);
        cells.get(ck).push(part);
        if (r === ROWS - 1 && (id === 'L' || id === 'R')) tops[id === 'L' ? 'left' : 'right'].push(part);
      }
      rp.push(list);
    }
    for (let r = 1; r < ROWS; r++) for (const up of rp[r]) {
      const below = rp[r - 1].filter((b) => b.a0 < up.a1 - 0.08 && b.a1 > up.a0 + 0.08);
      if (below.length) S.link(up, below, 1);
    }
    rowsParts.set(id, rp);
  }

  const slitC = [-w * 0.3, 0, w * 0.3];
  const slitRow = (gHigh) => Math.max(2, Math.min(4, Math.ceil((gHigh - obj.y + 0.9) / BH) - 1));
  const sRow = slitRow(entr === 'B' ? gF : gB);
  const slits = (r, a, b) => r === sRow && slitC.some((c) => a < c + 0.4 && b > c - 0.4);
  const door = (r, a, b) => r <= 4 && a < 0.7 && b > -0.7;
  wall('F', 'x', d / 2 - BD / 2, w, 0, entr === 'F' ? door : slits);
  wall('B', 'x', -d / 2 + BD / 2, w, 0, entr === 'B' ? door : slits);
  wall('L', 'z', -w / 2 + BD / 2, d - 2 * BD, 0, null);
  wall('R', 'z', w / 2 - BD / 2, d - 2 * BD, 0, null);
  for (const parts of cells.values()) S.cell(obj, parts, { material: 'concrete' });

  // ---------------------------------------------------------- log roof
  const nl = Math.ceil((d + 0.8) / 0.4), step = (d + 0.8) / nl;
  const logs = [];
  const nearTop = (list, z) => list.reduce((a, b) => (Math.abs(b.local.z - z) < Math.abs(a.local.z - z) ? b : a), list[0]);
  for (let i = 0; i < nl; i++) {
    const lz = -d / 2 - 0.4 + (i + 0.5) * step;
    const log = S.part(obj, { pool: 'wood', at: [0, HT + 0.19, lz], size: [w + 1.0, 0.38, step * 0.98], rot: [0, 0, 0], hp: 150, mat: 'wood', tint: tint(rnd, [0.7, 0.64, 0.56], 0.12), frag: 2, kind: 'log' });
    const L = nearTop(tops.left, lz), R = nearTop(tops.right, lz);
    S.link(log, [L, R], 2);
    S.cell(obj, [log], { material: 'wood' });
    logs.push(log);
  }
  // sandbag parapet on the roof edge (2 rows)
  const bagRow = (row) => {
    const y = HT + 0.38 + (row + 0.5) * 0.27;
    const spots = [];
    for (let x = -w / 2 - 0.3; x <= w / 2 + 0.3; x += 0.62) { spots.push([x, d / 2 + 0.3, 0]); spots.push([x, -d / 2 - 0.3, 0]); }
    for (let z = -d / 2; z <= d / 2; z += 0.62) { spots.push([-w / 2 - 0.3, z, Math.PI / 2]); spots.push([w / 2 + 0.3, z, Math.PI / 2]); }
    let grp = [];
    spots.forEach(([x, z, yaw], i) => {
      const bag = S.part(obj, { pool: 'sandbag', at: [x + (row % 2) * 0.15, y, z], size: [0.6, 0.27, 0.4], rot: [0, yaw + (rnd() - 0.5) * 0.1, 0], hp: 80, mat: 'sandbag', tint: tint(rnd, [1, 0.98, 0.93], 0.16), frag: 0, kind: 'bag' });
      const near = logs.reduce((a, b) => (Math.abs(b.local.z - z) < Math.abs(a.local.z - z) ? b : a), logs[0]);
      S.link(bag, [near], 1);
      grp.push(bag);
      if (grp.length === 3 || i === spots.length - 1) { S.cell(obj, grp, { material: 'sandbag' }); grp = []; }
    });
  };
  bagRow(0);
  if (S.ctx.quality?.key !== 'low') bagRow(1);
}
