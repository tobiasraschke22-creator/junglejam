// Extra detail of the Gebirge vegetation (called from mountain-veg.js buildVegetation before the meshes are baked; everything goes into the
// existing tile builders = no extra draw calls): patchy grass / scrub colours, wildflowers, shrub clusters, rock outcrops, dry river-bed
// stones, reeds, crop rows in the terraced fields and the cloth of the villages and passes (mountain-cloth.js).
import * as THREE from 'three';
import { fbm2, smoothstep, clamp } from '../core/noise.js';
import { RIVER, riverX } from './layout.js';
import * as P from './plants.js';
import * as M from './mountain-plants.js';
import { fieldBelt, fieldPatch, fieldStripe } from '../maps/gebirge/surface.js';
import { addCloth } from './mountain-cloth.js';

const UP = [0, 1, 0];
const KEYS = [[0.85, 0.95, 1.5], [1.0, 1.0, 1.0], [0.75, 1.15, 1.0], [1.2, 0.75, 0.8], [1.15, 1.1, 1.2]];   // sage, gold, olive, rust, pale straw
const FLOWER = [[2.3, 1.9, 0.5], [2.0, 2.0, 1.9], [1.7, 0.8, 2.1], [2.3, 0.7, 0.5]];
const SHRUB = [[0.85, 1.25, 0.9], [1.5, 0.85, 0.6], [0.65, 1.3, 0.65], [1.1, 1.05, 1.1]];
const WARM = [1.22, 1.06, 0.84];                                                                     // boulders match the sandstone ground

/** Patch colour of grass and scrub (smooth blend of the key colours by two noise fields). */
export function tone(x, z) {
  const t = clamp(fbm2(x * 0.017 + 11, z * 0.017 - 4, 3, 401) * 1.3 + 0.5 + fbm2(x * 0.06, z * 0.06, 2, 403) * 0.18, 0, 0.999) * (KEYS.length - 1);
  const i = Math.floor(t), f = t - i, a = KEYS[i], b = KEYS[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

/** Warm the vertex colours of boulder vertices [v0, builder.count) so they match the sandstone terrain tint. */
export function warm(b, v0) { for (let i = v0; i < b.count; i++) { b.col[i * 3] *= WARM[0]; b.col[i * 3 + 1] *= WARM[1]; b.col[i * 3 + 2] *= WARM[2]; } }

export function addDetail(E) {
  const { q, low, V, rng, hAt, phys, nrm, clear, scatter, U, B, lowT, hNear, hAdd, treeH, solidH, plants, blobs, stats, track } = E;
  const dens = Math.min(1, V + 0.3);
  const rockAt = (x, z, size, mossy = 0.15) => {
    const b = B(lowT, x, z), v0 = b.count, y = hAt(x, z), r = P.rock(b, THREE, x, y, z, rng, size, mossy);
    warm(b, v0);
    if (size >= 0.8) phys.addBox(x, r.cy, z, r.hx, r.hy, r.hz, r.yaw, { static: true, material: 'stone' });
    hAdd(solidH, x, z, size * 0.9); stats.rock++;
  };

  // crop rows on the green strips of the terraced fields
  scatter(low ? 2.7 : 1.9, (x, z) => {
    const h = hAt(x, z), fb = fieldBelt(x, z) * fieldPatch(x, z);
    if (fb < 0.45 || fieldStripe(x, z, h) !== 0 || rng() > 0.75 * (0.5 + 0.5 * V)) return;
    if (!clear(x, z, { pd: 2.5, prop: 2.4, ny: 0.72, water: 0.5, solid: 0.8 })) return;
    M.dryTuft(U(x, z), x, h, z, rng, 0.75 + rng() * 0.35, [0.62, 1.1 + rng() * 0.15, 0.95]);
  });

  // wildflowers: patches of one colour each
  scatter(low ? 4.5 : 3.0, (x, z) => {
    const patch = smoothstep(0.2, 0.55, fbm2(x * 0.04 + 20, z * 0.04, 2, 411));
    if (rng() > 0.7 * patch * dens) return;
    const h = hAt(x, z);
    if (h > 30 || !clear(x, z, { pd: 1.6, prop: 2.4, ny: 0.7, water: 0.4, solid: 1.0 })) return;
    const col = FLOWER[Math.floor((fbm2(x * 0.02 - 3, z * 0.02 + 6, 2, 413) * 0.5 + 0.5) * 3.99)], lb = U(x, z);
    for (let i = 0; i < 3; i++) {
      const a = rng() * 6.28, d = rng() * 0.9, s = 0.28 + rng() * 0.22, th = rng() * 3.14;
      P.card(lb, 'flower', x + Math.cos(a) * d, h + s * 0.42, z + Math.sin(a) * d, [Math.cos(th), 0, Math.sin(th)], UP, s * 0.5, s * 0.42, UP, col, 0.18, 0.8);
    }
  });

  // shrub clusters (3-6 bushes of one colour)
  scatter(low ? 21 : 15, (x, z) => {
    if (rng() > 0.55 * dens * smoothstep(0.0, 0.4, fbm2(x * 0.02 + 5, z * 0.02 + 2, 3, 421))) return;
    const col = SHRUB[Math.floor(rng() * 4)], n = 3 + Math.floor(rng() * 4);
    for (let i = 0; i < n; i++) {
      const a = rng() * 6.28, d = 0.6 + rng() * 3.2, bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d, h = hAt(bx, bz);
      if (h > 38 || !clear(bx, bz, { pd: 3, prop: 3, ny: 0.74, water: 0.4, maxH: 40 }) || hNear(treeH, bx, bz, 1.4)) continue;
      const s = 0.65 + rng() * 0.8, lb = U(bx, bz);
      const { out, parts } = track([lb], () => M.thornBush(lb, bx, h, bz, rng, s, col));
      const blob = { x: bx, z: bz, r: out.r, h: out.h, y: h };
      blobs.push(blob); stats.bush++;
      plants.push({ type: 'bush', x: bx, y: h, z: bz, r: out.r, parts, blob, alive: true });
    }
  });

  // rock outcrops on the slopes: a big block with smaller ones around it
  scatter(low ? 30 : 22, (x, z) => {
    const h = hAt(x, z);
    if (h < 8 || h > 42 || rng() > 0.5 * dens || !clear(x, z, { pd: 6, prop: 5, ny: 0.55, solid: 2.4, water: 1.0, maxH: 44 })) return;
    rockAt(x, z, 1.1 + rng() * 1.5);
    for (let i = 0, n = 3 + Math.floor(rng() * 4); i < n; i++) {
      const a = rng() * 6.28, d = 1.6 + rng() * 3, rx = x + Math.cos(a) * d, rz = z + Math.sin(a) * d;
      if (clear(rx, rz, { pd: 4, prop: 4, ny: 0.5, solid: 0.6, water: 0.6, maxH: 46 })) rockAt(rx, rz, 0.4 + Math.pow(rng(), 1.5) * 1.1);
    }
  });

  // dry river bed: stones and gravel on the banks, reeds at the water
  const edge = RIVER.halfWidth;
  scatter(low ? 3.6 : 2.4, (x, z) => {
    const rd = Math.abs(x - riverX(z));
    if (rd < edge + 0.4 || rd > edge + RIVER.bankWidth + 4 || rng() > 0.45 * dens) return;
    if (!clear(x, z, { pd: 0.5, prop: 1.5, ny: 0.5, water: 0.1, solid: 0.5 })) return;
    rockAt(x, z, 0.16 + Math.pow(rng(), 2) * 0.4, 0);
  });
  scatter(low ? 4.5 : 3.0, (x, z) => {
    const rd = Math.abs(x - riverX(z));
    if (rd < edge - 0.5 || rd > edge + 3.2 || rng() > 0.5 * dens) return;
    const h = hAt(x, z);
    if (h < -0.6 || !clear(x, z, { pd: 0.5, prop: 1.5, ny: 0.5, water: -0.7, solid: 0.5 })) return;
    M.dryTuft(U(x, z), x, h, z, rng, 1.5 + rng() * 0.7, [0.55, 1.15, 0.9]);
  });

  stats.cloth = addCloth((x, z) => B(lowT, x, z), hAt);
}
