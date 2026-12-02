// Altstadt flat roof (houses 'orhouse'): adobe slab over the top storey (walkable, nav surface), a 1 m parapet along the edge (cover; open gaps
// where plank bridges land), rails around the stair hatch, rooftop clutter (water tank, satellite dish, jerrycans, washing line).
// Roof, parapet and clutter are linked to the slab tiles, so they come down with the walls below.
import { tint } from './util.js';
import { buildSlab, rail } from './b-town-floor.js';

const CLOTH = [[0.95, 0.95, 0.95], [0.85, 0.3, 0.25], [0.3, 0.45, 0.85], [0.95, 0.85, 0.35], [0.4, 0.7, 0.45]];
const CAN = [[1.5, 1.25, 0.2], [0.25, 0.4, 1.2], [0.2, 0.9, 0.3]];

/** gaps: local [{x,z}] centres of the plank landings on the roof edge (2 m wide openings in the parapet). */
export function buildRoofDeck(B, st, w, d, hole, gaps, rects) {
  const { S, obj, rnd, cfg } = B, y0 = B.L(st);
  buildSlab(B, st, { x0: -w / 2, x1: w / 2, z0: -d / 2, z1: d / 2 }, hole, { pool: 'adobe', mat: 'adobe', tint: cfg.roofTint || cfg.wall, hp: 220 });
  const edges = [
    { ax: 'x', fixed: d / 2 - 0.15, a: -w / 2, b: w / 2, near: (g) => Math.abs(g.z - d / 2), pos: (g) => g.x },
    { ax: 'x', fixed: -d / 2 + 0.15, a: -w / 2, b: w / 2, near: (g) => Math.abs(g.z + d / 2), pos: (g) => g.x },
    { ax: 'z', fixed: -w / 2 + 0.15, a: -d / 2 + 0.3, b: d / 2 - 0.3, near: (g) => Math.abs(g.x + w / 2), pos: (g) => g.z },
    { ax: 'z', fixed: w / 2 - 0.15, a: -d / 2 + 0.3, b: d / 2 - 0.3, near: (g) => Math.abs(g.x - w / 2), pos: (g) => g.z },
  ];
  const local = (gaps || []).map((g) => obj.toLocal({ x: g.x, y: obj.y, z: g.z }));
  const cuts = edges.map(() => []);
  for (const g of local) {
    let bi = 0, bd = 1e9;
    edges.forEach((e, i) => { const dd = e.near(g); if (dd < bd) { bd = dd; bi = i; } });
    cuts[bi].push(edges[bi].pos(g));
  }
  const parapet = [];
  edges.forEach((e, i) => {
    const cs = cuts[i].slice().sort((p, q) => p - q);
    let cur = e.a;
    const seg = (a, b) => {
      const len = b - a;
      if (len < 0.3) return;
      const n = Math.max(1, Math.ceil(len / 2.6)), sl = len / n;
      for (let j = 0; j < n; j++) {
        const m = a + (j + 0.5) * sl, h = 1.0 + (rnd() < 0.2 ? 0.15 : 0);
        const at = e.ax === 'x' ? [m, y0 + h / 2, e.fixed] : [e.fixed, y0 + h / 2, m];
        const size = e.ax === 'x' ? [sl + 0.02, h, 0.3] : [0.3, h, sl + 0.02];
        const part = S.part(obj, { pool: 'adobe', at, size, hp: 150, mat: 'adobe', tint: tint(rnd, cfg.wall, 0.08), frag: 2, kind: 'parapet' });
        S.cell(obj, [part]);
        const t = B.tileAt(st, at[0], at[2]);
        if (t) S.link(part, [t.part], 1);
        parapet.push(part);
      }
    };
    for (const c of cs) { seg(cur, c - 1.0); cur = c + 1.0; }
    seg(cur, e.b);
  });
  if (hole) {
    rail(B, st, hole.x0, hole.z1, hole.x1, hole.z1);
    rail(B, st, hole.x0, hole.z0, hole.x1, hole.z0);
  }
  clutter(B, st, w, d, hole, local, y0);
  return parapet;
}

function visual(B, pool, mat, at, size, base, hp = 20, rot) {
  const { S, obj, rnd } = B;
  const p = S.part(obj, { pool, at, size, rot, hp, mat, tint: Array.isArray(base) ? tint(rnd, base, 0.1) : base, frag: 0, kind: 'roofdeco' });
  const t = B.tileAt(B.stRoof, at[0], at[2]);
  if (t) S.link(p, [t.part], 1);
  return p;
}

function clutter(B, st, w, d, hole, gaps, y0) {
  const { S, obj, rnd } = B;
  B.stRoof = st;
  const nearGap = (x, z) => gaps.some((g) => Math.hypot(g.x - x, g.z - z) < 2.8);
  // water tank on the front-right corner (solid cover), skipped near stair hatch / plank landings
  const corners = [[w / 2 - 1.25, d / 2 - 1.25], [-w / 2 + 1.25, d / 2 - 1.25]].filter(([x, z]) => !nearGap(x, z));
  if (corners.length && rnd() < 0.6) {
    const [x, z] = corners[Math.floor(rnd() * corners.length)];
    const tank = S.part(obj, { pool: 'drum', at: [x, y0 + 0.75, z], size: [1.1, 1.2, 1.1], hp: 90, mat: 'metal', tint: tint(rnd, [0.28, 0.42, 0.75], 0.2), frag: 0, kind: 'roofdeco' });
    S.cell(obj, [tank], { material: 'metal' });
    const t = B.tileAt(st, x, z); if (t) S.link(tank, [t.part], 1);
    visual(B, 'wood', 'wood', [x, y0 + 0.08, z], [0.9, 0.16, 0.9], [0.45, 0.32, 0.2]);
  }
  // satellite dishes standing on the parapet top
  for (let i = 0, n = Math.floor(rnd() * 3); i < n; i++) {
    const x = (rnd() - 0.5) * (w - 3), z = d / 2 - 0.15;
    if (nearGap(x, z)) continue;
    visual(B, 'cmetal', 'metal', [x, y0 + 1.12, z], [0.04, 0.3, 0.04], [0.5, 0.5, 0.52]);
    visual(B, 'drum', 'metal', [x, y0 + 1.32, z + 0.06], [0.62, 0.05, 0.62], [1.3, 1.3, 1.25], 15, [1.15, 0, 0]);
  }
  // jerrycans
  for (let i = 0, n = Math.floor(rnd() * 3); i < n; i++) {
    const x = (rnd() - 0.5) * (w - 4), z = -d / 2 + 1.1 + rnd() * 0.4;
    if (hole && x > hole.x0 - 1 && x < hole.x1 + 1) continue;
    visual(B, 'cplaster', 'plaster', [x, y0 + 0.24, z], [0.3, 0.46, 0.2], CAN[Math.floor(rnd() * 3)], 15);
  }
  // washing line across the front half (poles on the parapet), only when no plank lands nearby
  if (rnd() < 0.4 && !gaps.length) {
    const z = d / 2 - 1.5, x0 = -w / 2 + 2.5, x1 = Math.min(w / 2 - 2.5, x0 + 5);
    for (const x of [x0, x1]) visual(B, 'cmetal', 'metal', [x, y0 + 0.9, z], [0.06, 1.8, 0.06], [0.4, 0.38, 0.35], 25);
    visual(B, 'cmetal', 'metal', [(x0 + x1) / 2, y0 + 1.75, z], [x1 - x0, 0.015, 0.015], [0.9, 0.9, 0.9], 6);
    for (let i = 0; i < 4; i++) {
      const hh = 0.5 + rnd() * 0.45;
      visual(B, 'cplaster', 'plaster', [x0 + (i + 0.7) * ((x1 - x0) / 4.4), y0 + 1.75 - hh / 2, z], [0.45, hh, 0.015], CLOTH[Math.floor(rnd() * 5)], 6);
    }
  }
}
