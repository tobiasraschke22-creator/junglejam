// Frontlinie Nord plant and cloth detail (E4, hook FEATURES.vegDetail of world/mountain-veg.js, called before the tile meshes are baked, so
// everything lands in the existing vegetation builders = no extra draw calls): wildflower meadows, hedgerows along the field borders,
// bushes and trees at the forest edge, poplar avenue on the main road, orchards behind the farms, gardens beside the town houses and
// the cloth of the village (laundry lines, flags, pennant strings). Positions of the cloth come from yard-data.js.
import { fbm2, smoothstep } from '../../core/noise.js';
import { card } from '../../world/plants.js';
import * as M from '../../world/mountain-plants.js';
import { LANES } from './plan.js';
import { farmMask, forestMask, townMask } from './zones.js';
import { fieldWeight } from './surface.js';
import { BUILDINGS } from './buildings.js';
import { hAt, loc, isFree, resample, hash2 } from './detail-geo.js';
import { LAUNDRY, FLAGPOLES } from './yard-data.js';

const UP = [0, 1, 0];
const FLOWER = [[2.3, 1.9, 0.5], [2.0, 2.0, 1.9], [1.7, 0.8, 2.1], [2.3, 0.7, 0.5], [0.9, 1.2, 2.4]];     // yellow, white, violet, red, blue
const GREEN = [[0.85, 1.05, 0.9], [1.0, 1.0, 0.75], [0.8, 0.95, 0.85], [1.1, 1.12, 0.8]];
const WASH = [[2.0, 1.95, 1.8], [0.5, 0.7, 1.5], [1.9, 1.4, 0.7], [1.6, 0.6, 0.5], [0.9, 1.6, 1.3]];
const ANG = 0.38;                                                                                           // field grid rotation (surface.js)

export function addFrontlineDetail(E) {
  const { low, V, rng, hAt: h0, clear, scatter, U, B, lowT, hNear, treeH, plants, blobs, stats, track, addTree } = E;
  const dens = Math.min(1, V + 0.3), C = Math.cos(ANG), S = Math.sin(ANG);

  const bush = (x, z, s, col) => {
    const y = h0(x, z), lb = U(x, z), { out, parts } = track([lb], () => M.thornBush(lb, x, y, z, rng, s, col));
    const blob = { x, z, r: out.r, h: out.h, y };
    blobs.push(blob); stats.bush++;
    plants.push({ type: 'bush', x, y, z, r: out.r, parts, blob, alive: true });
  };
  const flowers = (x, z, col, n, spread) => {
    const y = h0(x, z), lb = U(x, z);
    for (let i = 0; i < n; i++) {
      const a = rng() * 6.28, d = rng() * spread, s = 0.28 + rng() * 0.22, th = rng() * 3.14;
      card(lb, 'flower', x + Math.cos(a) * d, y + s * 0.42, z + Math.sin(a) * d, [Math.cos(th), 0, Math.sin(th)], UP, s * 0.5, s * 0.42, UP, col, 0.18, 0.8);
    }
  };
  const tree = (kind, x, z, o) => { if (clear(x, z, o) && !hNear(treeH, x, z, o.gap ?? 4)) addTree(kind, x, z); };
  const colOf = (x, z) => FLOWER[Math.floor((fbm2(x * 0.02 - 3, z * 0.02 + 6, 2, 413) * 0.5 + 0.5) * 4.99)];

  // wildflower meadows (patches of one colour) + a thin strip along the roads
  scatter(low ? 6 : 4.2, (x, z) => {
    const patch = smoothstep(0.15, 0.5, fbm2(x * 0.035 + 20, z * 0.035, 2, 411)), fm = farmMask(x, z);
    if (fm < 0.5 || rng() > (0.55 * patch + 0.12) * dens * fm || fieldWeight(x, z) > 0.35) return;
    if (!clear(x, z, { pd: 1.4, prop: 2.4, ny: 0.7, water: 0.4, solid: 0.8, maxH: 30 })) return;
    flowers(x, z, colOf(x, z), 3, 0.9);
  });

  // hedgerows along some borders of the (rotated) field grid: u = i * 80 and v = j * 52
  const step = low ? 3.2 : 2.4;
  const hedge = (line, along) => {                                         // along(t) -> [x, z]
    for (let t = -520; t < 520; t += step) {
      const chunk = Math.floor(t / 40);
      if (hash2(line.id, chunk) > 0.28) continue;
      const [x, z] = along(t);
      if (Math.abs(x) > 400 || Math.abs(z) > 320 || hash2(x, z) < 0.07 || farmMask(x, z) < 0.9 || fieldWeight(x, z) < 0.2) continue;
      if (!clear(x, z, { pd: 3.5, prop: 3, ny: 0.8, water: 0.8, solid: 1.0, maxH: 30 }) || hNear(treeH, x, z, 1.2)) continue;
      bush(x, z, 1.1 + rng() * 0.5, GREEN[Math.floor(rng() * 4)]);
    }
  };
  for (let i = -6; i <= 6; i++) hedge({ id: i * 7 + 1 }, (t) => [i * 80 * C - t * S, i * 80 * S + t * C]);
  for (let j = -12; j <= 12; j++) hedge({ id: j * 5 + 300 }, (t) => [t * C - j * 52 * S, t * S + j * 52 * C]);

  // forest edge: dense bushes, flowers and extra broadleaf trees where the forest mask fades out
  scatter(low ? 5 : 3.4, (x, z) => {
    const fm = forestMask(x, z);
    if (fm < 0.05 || fm > 0.6 || rng() > 0.6 * dens * (1 - Math.abs(fm - 0.28) / 0.4)) return;
    if (!clear(x, z, { pd: 3, prop: 3, ny: 0.74, water: 0.6, maxH: 42 }) || hNear(treeH, x, z, 1.3)) return;
    bush(x, z, 0.9 + rng() * 0.7, GREEN[Math.floor(rng() * 4)]);
    if (rng() < 0.4) flowers(x + 1.2, z, colOf(x, z), 2, 0.6);
  });
  scatter(11, (x, z) => {
    const fm = forestMask(x, z), h = h0(x, z);
    if (fm < 0.1 || fm > 0.55 || rng() > 0.3 * V || h < 4 || h > 30) return;
    tree('broad', x, z, { pd: 5, prop: 5, ny: 0.84, solid: 3, water: 1.5, gap: 6 });
  });

  // poplar avenue on both sides of the main road in the west, orchards behind the farmhouses, one garden tree per third town house
  resample(LANES.center, 12).forEach((p, i) => {
    if (p.x > -70 || p.x < -370 || rng() < 0.3) return;
    for (const side of [-1, 1]) tree('poplar', p.x - p.tz * side * (7 + hash2(i, side)), p.z + p.tx * side * (7 + hash2(i, side)), { pd: 3.5, prop: 4, ny: 0.88, solid: 3, water: 1.0, gap: 5 });
  });
  BUILDINGS.forEach((b, bi) => {
    if (b.type !== 'townhouse') return;
    if (townMask(b.x, b.z) > 0.3) {
      if (bi % 3 === 0) { const [x, z] = loc(b, 0, -b.d / 2 - 5); tree('broad', x, z, { pd: 2, prop: 0, ny: 0.8, solid: 1, water: 1, gap: 4 }); }
      for (const s of [-1, 1]) {                                            // beside the house: flower bed + clipped bush (outside the gravel apron)
        const [x, z] = loc(b, s * (b.w / 2 + 3.4), b.d / 2 - 2);
        if (!isFree(x, z, { road: 1.5, bm: 0.4, flag: 10 })) continue;
        flowers(x, z, FLOWER[(bi + s + 2) % 5], 6, 0.9);
        bush(x + 1.4, z + 0.4, 0.7, GREEN[(bi + 1) % 4]);
      }
    } else {
      for (let r = 0; r < 2; r++) for (let c = -1; c <= 1; c++) {            // orchard 2 x 3 trees, 6 m apart, behind the farmhouse
        const [x, z] = loc(b, c * 6, -b.d / 2 - 7 - r * 6);
        if (isFree(x, z, { road: 3, bm: 1, flag: 12 })) tree('broad', x, z, { pd: 2, prop: 0, ny: 0.84, solid: 1, water: 1.5, gap: 4 });
      }
    }
  });

  stats.cloth = (stats.cloth || 0) + addCloth(B, lowT);
}

/** Laundry lines between the rack posts, flags on the flagpoles, pennant strings between the poles of one post. Returns the card count. */
function addCloth(B, lowT) {
  let n = 0;
  const put = (b, x, y, z, ax, az, hw, hh, tint, sway) => { card(b, 'rock', x, y, z, [ax, 0, az], UP, hw, hh, [-az, 0, ax], tint, sway, 1); n++; };
  const string = (b, a, c, step, sag, each) => {                              // a, c = [x, y, z]
    const len = Math.hypot(c[0] - a[0], c[2] - a[2]), m = Math.max(2, Math.floor(len / step)), dx = (c[0] - a[0]) / len, dz = (c[2] - a[2]) / len;
    for (let i = 0; i < m; i++) {
      const t = (i + 0.5) / m;
      each(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (c[2] - a[2]) * t, dx, dz, i);
    }
  };
  for (const l of LAUNDRY) {
    const a = [l.a[0], hAt(...l.a) + 1.85, l.a[1]], c = [l.b[0], hAt(...l.b) + 1.85, l.b[1]], b = B(lowT, a[0], a[2]);
    string(b, a, c, 1.0, 0.18, (x, y, z, dx, dz, i) => put(b, x, y - l.drop * 0.45, z, dx, dz, 0.3 + (i % 3) * 0.07, l.drop * 0.45, WASH[(i * 2 + 1) % 5], 0.2));
  }
  for (const p of FLAGPOLES) {
    const y = hAt(p.x, p.z) + p.h, ph = hash2(p.x, p.z) * 6.28, b = B(lowT, p.x, p.z);
    put(b, p.x + Math.cos(ph) * 0.8, y - 0.6, p.z + Math.sin(ph) * 0.8, Math.cos(ph), Math.sin(ph), 0.8, 0.5, p.c, 0.3);
  }
  const poles = (post) => FLAGPOLES.filter((p) => p.post === post);
  for (const post of [2]) {                                                  // pennants around the market square
    const ps = poles(post);
    ps.forEach((p, i) => {
      const q = ps[(i + 1) % ps.length];
      if (q === p || ps.length < 3) return;
      const a = [p.x, hAt(p.x, p.z) + p.h - 0.3, p.z], c = [q.x, hAt(q.x, q.z) + q.h - 0.3, q.z], b = B(lowT, (a[0] + c[0]) / 2, (a[2] + c[2]) / 2);
      string(b, a, c, 0.7, 1.4, (x, y, z, dx, dz, k) => put(b, x, y - 0.22, z, dx, dz, 0.24, 0.22, WASH[(k + 2) % 5].map((v) => v * 1.1), 0.16));
      const seg = Math.hypot(c[0] - a[0], c[2] - a[2]) / 6;                  // the cord: six narrow cards
      string(b, a, c, seg, 1.4, (x, y, z, dx, dz) => put(b, x, y, z, dx, dz, seg / 2 + 0.05, 0.015, [0.6, 0.55, 0.5], 0.05));
    });
  }
  return n;
}
