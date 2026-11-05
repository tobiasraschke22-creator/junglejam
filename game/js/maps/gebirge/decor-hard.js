// Gebirge decoration, solid parts (stone / wood boxes + cylinders of the ExtraKit = no extra draw calls): village ring walls and gates,
// wells, market stall frames, parked trucks, wood piles, rubble, prayer-flag poles, ruined watchtowers, terrace retaining walls.
// Positions come from decor-village.js / decor-land.js; the cloth (flags, awnings, laundry) is baked by world/mountain-cloth.js.
import { mulberry32 } from '../../core/noise.js';
import { WALLS, GATES, WELLS, STALLS, TRUCKS, PILES } from './decor-village.js';
import { PRAYER, TOWERS, TERRACE, HEAPS } from './decor-land.js';

const SAND = [1.3, 1.1, 0.82], DARK = [0.2, 0.18, 0.16], WOOD = [1.0, 0.82, 0.62], SCALE = 20;
const loc = (yaw, x, z, lx, lz) => [x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z - lx * Math.sin(yaw) + lz * Math.cos(yaw)];
const jit = (t, r, a = 0.18) => t.map((c) => c * (1 + (r() - 0.5) * a));

export function buildDecorHard(k) {
  const r = mulberry32(9300), g = (x, z) => k.h(x, z);
  /** Box in local coordinates of a placed object: (lx, lz) on the ground plane, ly = height of the centre above `base`. */
  const part = (kind, o, lx, lz, ly, hx, hy, hz, tint, extra = {}) => {
    const [x, z] = loc(o.yaw, o.x, o.z, lx, lz);
    k.box(kind, x, o.base + ly, z, hx, hy, hz, o.yaw + (extra.dyaw || 0), { tint, uvScale: extra.uv ?? 2.4, noCol: extra.noCol ?? true });
  };
  const groundMax = (o, hx, hz) => Math.max(...[[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([a, b]) => { const [x, z] = loc(o.yaw, o.x, o.z, a * hx, b * hz); return g(x, z); }));
  const groundMin = (o, hx, hz) => Math.min(...[[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([a, b]) => { const [x, z] = loc(o.yaw, o.x, o.z, a * hx, b * hz); return g(x, z); }));

  for (const w of WALLS) {                                         // ring walls (solid, 0.7 m thick)
    const lo = groundMin(w, w.len / 2, 0.4) - 0.3, top = groundMax(w, w.len / 2, 0.4) + w.h;
    k.box('stone', w.x, (lo + top) / 2, w.z, w.len / 2, (top - lo) / 2, 0.35, w.yaw, { tint: jit(SAND, r), uvScale: 2.6 });
    if (r() < 0.5) k.box('stone', w.x, top + 0.12, w.z, w.len / 2 + 0.05, 0.14, 0.42, w.yaw, { tint: jit([1.0, 0.85, 0.65], r), uvScale: 2.6, noCol: true });   // cap
  }
  for (const gt of GATES) {                                        // gate: two pillars + a beam on top
    const base = Math.min(g(gt.x, gt.z), ...[-1, 1].map((s) => g(...loc(gt.yaw, gt.x, gt.z, s * gt.off, 0))));
    for (const s of [-1, 1]) {
      const [px, pz] = loc(gt.yaw, gt.x, gt.z, s * gt.off, 0);
      k.box('stone', px, base + 1.7, pz, 0.55, 2.2, 0.55, gt.yaw, { tint: jit(SAND, r, 0.1), uvScale: 2.6 });
    }
    k.box('wood', gt.x, base + 3.65, gt.z, gt.off + 0.7, 0.16, 0.22, gt.yaw, { tint: WOOD, noCol: true });
    k.keep(gt.x, gt.z, 3);
  }
  for (const w of WELLS) {                                         // well: stone ring with a dark opening, two posts, beam, bucket
    const base = groundMax({ ...w, yaw: 0 }, 1, 1);
    k.cyl('stone', w.x, base - 0.5, w.z, base + 0.85, 1.05, { tint: jit([1.1, 1.0, 0.85], r), sides: 10 });
    k.cyl('stone', w.x, base + 0.84, w.z, base + 0.88, 0.7, { tint: DARK, sides: 10, noCol: true });
    for (const s of [-1, 1]) k.cyl('wood', w.x + s * 0.95, base - 0.2, w.z, base + 2.3, 0.07, { tint: WOOD, sides: 5, noCol: true });
    k.box('wood', w.x, base + 2.3, w.z, 1.05, 0.06, 0.06, 0, { tint: WOOD, noCol: true });
    k.box('wood', w.x + 0.3, base + 1.6, w.z, 0.14, 0.14, 0.14, 0, { tint: [0.8, 0.7, 0.55], noCol: true });
    k.keep(w.x, w.z, 2);
  }
  for (const s of STALLS) {                                        // stall: 4 posts, counter, crates
    const o = { ...s, base: groundMax(s, 1.7, 1.3) };
    for (const [a, b] of [[-1.6, -1.1], [1.6, -1.1], [-1.6, 1.1], [1.6, 1.1]]) { const [px, pz] = loc(s.yaw, s.x, s.z, a, b); k.cyl('wood', px, o.base - 0.3, pz, o.base + (b < 0 ? 2.8 : 2.1), 0.07, { tint: WOOD, sides: 5, noCol: true }); }
    part('wood', o, 0, 0.7, 0.5, 1.5, 0.5, 0.4, [0.9, 0.75, 0.55], { noCol: false });
    part('wood', o, -0.7, -0.5, 0.3, 0.35, 0.3, 0.35, [0.85, 0.7, 0.5]);
    part('wood', o, 0.6, -0.6, 0.22, 0.3, 0.22, 0.3, [0.8, 0.65, 0.45]);
    for (let i = 0; i < 5; i++) part('stone', o, -1.0 + i * 0.5, 0.65, 1.07, 0.16, 0.14, 0.16, [[1.8, 0.5, 0.3], [1.6, 1.3, 0.4], [0.7, 1.4, 0.4]][i % 3], { uv: SCALE });
    k.keep(s.x, s.z, 3);
  }
  for (const t of TRUCKS) {                                        // parked truck: flat-coloured boxes, one solid collider
    const o = { ...t, base: groundMax(t, 2.6, 1.1) }, c = t.wreck ? [0.5, 0.3, 0.2] : t.col;
    k.wall(t.x, o.base + 1.1, t.z, 2.6, 1.1, 1.05, t.yaw);                                // collider only
    part('stone', o, 0, 0, 0.9, 2.55, 0.28, 1.0, c, { uv: SCALE });                     // chassis + bed floor
    if (!t.wreck) part('stone', o, 1.75, 0, 1.75, 0.85, 0.75, 0.98, c, { uv: SCALE });  // cab
    if (!t.wreck) part('stone', o, 1.95, 0, 2.5, 0.88, 0.08, 0.92, [c[0] * 0.5, c[1] * 0.6, c[2] * 0.7], { uv: SCALE });   // roof
    for (const s of [-1, 1]) {
      part('stone', o, -0.5, s * 0.95, 1.35, 1.9, 0.35, 0.07, c, { uv: SCALE });         // bed sides
      for (const wx of [-1.7, 1.7]) part('stone', o, wx, s * 1.05, 0.45, 0.48, 0.48, 0.17, DARK, { uv: SCALE });   // wheels
    }
    part('stone', o, -2.5, 0, 1.35, 0.07, 0.35, 0.95, c, { uv: SCALE });
    k.keep(t.x, t.z, 3);
  }
  for (const p of PILES) {                                         // wood pile or rubble heap beside a house
    const base = g(p.x, p.z), o = { ...p, base };
    if (p.kind === 'wood') {
      for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) part('wood', o, -0.7 + i * 0.4 + row * 0.2, 0, 0.1 + row * 0.2, 0.19, 0.1, 0.5, jit([0.95, 0.78, 0.58], r, 0.3));
    } else rubble(k, r, p.x, p.z, 3, 0.6);
  }
  for (const h of HEAPS) rubble(k, r, h.x, h.z, 6, 0.9);
  for (const t of PRAYER) {                                        // prayer flag poles (cloth is baked with the vegetation)
    for (const e of [t.a, t.b]) k.cyl('wood', e[0], g(e[0], e[2]) - 0.4, e[2], e[1] + 0.35, 0.1, { tint: [0.85, 0.7, 0.55], sides: 5, noCol: true, r1: 0.06 });
  }
  for (const tw of TERRACE) {                                      // terrace lips (visual only)
    const gy = g(tw.x, tw.z);
    k.box('stone', tw.x, gy - 0.25, tw.z, tw.len / 2, 0.6, 0.25, tw.yaw, { tint: jit([1.15, 1.0, 0.78], r, 0.25), uvScale: 2.4, noCol: true });
  }
  for (const t of TOWERS) tower(k, r, t);
}

function rubble(k, r, x, z, n, spread) {
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = r() * spread, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, s = 0.15 + r() * 0.3;
    k.box('stone', px, k.h(px, pz) + s * 0.4, pz, s * 1.2, s * 0.6, s, r() * 3.14, { tint: jit([1.2, 1.0, 0.8], r, 0.4), noCol: true });
  }
}

/** Ruined watchtower: four wall stumps of different height around a 3 m square, a door gap, fallen blocks and beam stumps. */
function tower(k, r, t) {
  const base = Math.min(...[[-2.4, -2.4], [2.4, -2.4], [2.4, 2.4], [-2.4, 2.4], [0, 0]].map(([a, b]) => k.h(...loc(t.yaw, t.x, t.z, a, b)))) - 0.8;
  const wall = (lx, lz, hx, hz, top) => {
    const [x, z] = loc(t.yaw, t.x, t.z, lx, lz);
    k.box('stone', x, base + top / 2, z, hx, top / 2, hz, t.yaw, { tint: jit(SAND, r, 0.2), uvScale: 2.4 });
  };
  wall(0, 2.15, 2.5, 0.35, 5.6); wall(-1.55, -2.15, 0.9, 0.35, 3.4); wall(1.55, -2.15, 0.9, 0.35, 4.4);
  wall(-2.15, 0, 0.35, 1.8, 4.8); wall(2.15, 0, 0.35, 1.8, 2.6);
  for (let i = 0; i < 3; i++) { const [x, z] = loc(t.yaw, t.x, t.z, -1 + i, 0); k.box('wood', x, base + 4.5, z, 0.12, 0.12, 2.0, t.yaw, { tint: WOOD, noCol: true }); }
  rubble(k, r, t.x, t.z, 7, 4.5);
  k.keep(t.x, t.z, 5);
}
