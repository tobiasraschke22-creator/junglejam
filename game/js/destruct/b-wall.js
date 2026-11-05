// Walls (stone blocks, sandbags, wood planks) and bamboo fences.
import { groundRange, tint } from './util.js';

const SPEC = {
  stone:   { pool: 'stone',   bw: 0.72, bh: 0.36, bd: 0.58, hp: 240, cellW: 2, cellRows: 3, mat: 'stone',   frag: 3, col: [1, 1, 1], ruin: 0.28 },
  adobe:   { pool: 'adobe',   bw: 1.0,  bh: 0.5,  bd: 0.5,  hp: 190, cellW: 2, cellRows: 3, mat: 'stone',   frag: 3, col: [1, 1, 1], ruin: 0.22 },   // mud-brick (Gebirge villages)
  sandbag: { pool: 'sandbag', bw: 0.62, bh: 0.27, bd: 0.42, hp: 85,  cellW: 3, cellRows: 3, mat: 'sandbag', frag: 0, col: [1, 0.98, 0.93], ruin: 0 },
};

/** Brick-bond row edges along x in [-L/2, L/2]. */
function rowEdges(L, cols, bw, odd) {
  const e = [];
  if (!odd || cols < 2) { for (let i = 0; i <= cols; i++) e.push(-L / 2 + i * bw); return e; }
  e.push(-L / 2);
  for (let i = 0; i < cols; i++) e.push(-L / 2 + bw / 2 + i * bw);
  e.push(L / 2);
  return e;
}

function wallGround(S, p) {
  let min = Infinity, max = -Infinity;
  const c = Math.cos(p.rot), s = Math.sin(p.rot);
  const n = Math.max(2, Math.ceil(p.len / 1.5));
  for (let i = 0; i <= n; i++) {
    const lx = -p.len / 2 + (i / n) * p.len;
    const h = S.physics.heightAt(p.x + lx * c, p.z - lx * s);
    if (h < min) min = h;
    if (h > max) max = h;
  }
  return { min, max };
}

export function buildWall(S, p, rnd) {
  if (p.material === 'wood') return buildWoodWall(S, p, rnd);
  const sp = SPEC[p.material] || SPEC.stone;
  const L = p.len;
  const rows = Math.max(1, Math.round(p.h / sp.bh)), bh = p.h / rows;
  const cols = Math.max(1, Math.round(L / sp.bw)), bw = L / cols;
  const g = wallGround(S, p);
  const obj = S.obj('wall', p, g.min - (sp.mat === 'stone' ? 0.12 : 0.06));
  const rowParts = [];
  const cells = new Map();
  for (let r = 0; r < rows; r++) {
    const edges = rowEdges(L, cols, bw, r % 2 === 1);
    const list = [];
    for (let i = 0; i < edges.length - 1; i++) {
      const x0 = edges[i], x1 = edges[i + 1];
      if (x1 - x0 < 0.12) continue;
      if (sp.ruin && r === rows - 1 && rows > 3 && rnd() < sp.ruin) continue;
      const cx = (x0 + x1) / 2;
      const w = x1 - x0;
      let size, rot, at;
      if (p.material === 'sandbag') {
        size = [w * (1.02 + rnd() * 0.06), bh * (1.0 + rnd() * 0.18), sp.bd * (0.92 + rnd() * 0.18)];
        rot = [0, (rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.06];
        at = [cx + (rnd() - 0.5) * 0.03, (r + 0.5) * bh, (rnd() - 0.5) * 0.04];
      } else {
        size = [w * 0.985, bh * 0.985, sp.bd * (0.92 + rnd() * 0.12)];
        rot = [(rnd() - 0.5) * 0.02, (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.02];
        at = [cx + (rnd() - 0.5) * 0.012, (r + 0.5) * bh, (rnd() - 0.5) * 0.04];
      }
      const part = S.part(obj, { pool: sp.pool, at, size, rot, hp: sp.hp * (0.85 + rnd() * 0.3), mat: sp.mat, tint: tint(rnd, sp.col, 0.16), frag: sp.frag, kind: 'brick' });
      part.x0 = x0; part.x1 = x1;
      list.push(part);
      const key = Math.floor((cx + L / 2) / (bw * sp.cellW)) + ':' + Math.floor(r / sp.cellRows);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(part);
    }
    rowParts.push(list);
  }
  for (let r = 1; r < rows; r++) {
    for (const up of rowParts[r]) {
      const below = rowParts[r - 1].filter((b) => b.x0 < up.x1 - 0.06 && b.x1 > up.x0 + 0.06);
      if (below.length) S.link(up, below, 1);
    }
  }
  for (const parts of cells.values()) S.cell(obj, parts, { material: sp.mat });
}

function buildWoodWall(S, p, rnd) {
  const L = p.len;
  const segs = Math.max(1, Math.round(L / 1.2)), sw = L / segs;
  const rows = Math.max(2, Math.round(p.h / 0.24)), ph = p.h / rows;
  const g = wallGround(S, p);
  const obj = S.obj('wall', p, g.min - 0.06);
  const posts = [];
  for (let i = 0; i <= segs; i++) {
    posts.push(S.part(obj, {
      pool: 'wood', at: [-L / 2 + i * sw, (p.h + 0.15) / 2 - 0.1, 0], size: [0.17, p.h + 0.15, 0.17], hp: 95, mat: 'wood',
      tint: tint(rnd, [0.85, 0.8, 0.75], 0.12), frag: 2, kind: 'post',
    }));
  }
  for (let i = 0; i < segs; i++) {
    const parts = [posts[i]];
    if (i === segs - 1) parts.push(posts[segs]);
    for (let r = 0; r < rows; r++) {
      const pl = S.part(obj, {
        pool: 'wood', at: [-L / 2 + (i + 0.5) * sw, (r + 0.5) * ph, 0.01], size: [sw * 0.99, ph * 0.94, 0.1], hp: 45, mat: 'wood',
        tint: tint(rnd, [1, 0.95, 0.88], 0.16), frag: 1, kind: 'plank',
      });
      S.link(pl, [posts[i], posts[i + 1]], 1);
      parts.push(pl);
    }
    S.cell(obj, parts, { material: 'wood' });
  }
}

export function buildFence(S, p, rnd) {
  const L = p.len;
  const n = Math.max(3, Math.floor(L / 0.19)), sp = L / n;
  const g = wallGround(S, p);
  const obj = S.obj('fence', p, g.min - 0.1);
  const c = Math.cos(p.rot), s = Math.sin(p.rot);
  const perCell = 4;
  const groundAtX = (lx) => S.physics.heightAt(p.x + lx * c, p.z - lx * s) - obj.y;
  let group = [], poles = [];
  const flush = () => {
    if (!group.length) return;
    const gx = poles.reduce((a, q) => a + q.local.x, 0) / poles.length;
    const gy = groundAtX(gx);
    for (const ry of [0.5, 1.12]) {
      const rail = S.part(obj, {
        pool: 'bamboo', at: [gx, gy + ry + (rnd() - 0.5) * 0.05, 0.07], size: [0.07, poles.length * sp * 1.04, 0.07], rot: [0, 0, Math.PI / 2],
        hp: 22, mat: 'bamboo', tint: tint(rnd, [1, 1, 0.9], 0.12), frag: 1, kind: 'rail',
      });
      S.link(rail, poles, 1);
      group.push(rail);
    }
    S.cell(obj, group, { material: 'bamboo' });
    group = []; poles = [];
  };
  for (let i = 0; i < n; i++) {
    const lx = -L / 2 + (i + 0.5) * sp;
    const hgt = 1.45 + rnd() * 0.3;
    const gy = groundAtX(lx) - 0.1;
    const pole = S.part(obj, {
      pool: 'bamboo', at: [lx, gy + hgt / 2, (rnd() - 0.5) * 0.03], size: [0.09 + rnd() * 0.03, hgt, 0.09 + rnd() * 0.03],
      rot: [(rnd() - 0.5) * 0.04, 0, (rnd() - 0.5) * 0.04], hp: 20, mat: 'bamboo',
      tint: rnd() < 0.3 ? tint(rnd, [1.15, 1.1, 0.7], 0.1) : tint(rnd, [1, 1, 1], 0.14), frag: 1, kind: 'pole',
    });
    group.push(pole); poles.push(pole);
    if (poles.length === perCell) flush();
  }
  flush();
}
