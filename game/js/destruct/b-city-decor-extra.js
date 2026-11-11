// Extra facade detail for the Berlin variants, driven by CITY.detail (data in js/maps/<id>/detail.js); b-city-decor.js calls it from
// window() and pier(). Uses its own random stream so the existing decor of every block stays exactly where it was. Visual only,
// built into the pools the decor already uses (wood, cgreen, cplaster, cpanel), so no new draw calls.
//   boxes   0..1  chance of a flower box under a window          damage  0..1  soot streaks, plaster loss, cracks
//   (winter: CITY.snow > 0 puts a snow ledge on window sills and balconies)
import { mulberry32 } from '../core/noise.js';
import { CITY } from '../world/layout.js';
import { K } from './b-city-wall.js';
import { NODET } from './b-city-detail.js';

const BLOOM = [[0.95, 0.2, 0.25], [0.98, 0.85, 0.2], [0.75, 0.35, 0.9], [0.96, 0.96, 0.92], [0.98, 0.5, 0.15]];
const SNOW = [1.6, 1.65, 1.7];
const pick = (R, a) => a[Math.floor(R() * a.length) % a.length];

/** put = decor placement helper (o, grp, pool, mat, along, y, w, h, t, off, tint, opt); returns null when nothing is configured. */
export function createDecorExtra(B, put0, seed) {
  const D = CITY.detail || {}, snow = CITY.snow > 0;
  if (NODET || (!D.boxes && !D.damage && !snow)) return null;
  const R = mulberry32(((seed | 0) ^ 0x5bd1e995) >>> 0), { TO } = K, low = B.S.ctx.quality?.key === 'low';
  // a pool that has no instance in this region yet would become one more draw call: such pieces go into cplaster instead
  const put = (o, grp, pool, ...rest) => put0(o, grp, B.S.pools[B.S.poolKey(pool, B.obj)]?.n > 0 ? pool : 'cplaster', ...rest);
  return {
    window(o, k, a, b, sill, top, grp) {
      if (low) return;
      const w = b - a, c = (a + b) / 2, y0 = B.L(k), ys = y0 + sill;
      if (D.boxes && R() < D.boxes) {                                  // flower box: wooden trough + foliage + a few blooms
        put(o, grp, 'wood', 'wood', c, ys + 0.02, w * 0.92, 0.18, 0.24, TO / 2 + 0.13, [0.55, 0.38, 0.24]);
        put(o, grp, 'cgreen', 'leaf', c, ys + 0.2, w * 0.86, 0.3, 0.2, TO / 2 + 0.13, [0.8 + R() * 0.3, 1.0, 0.7]);
        const col = pick(R, BLOOM);
        for (let i = 0; i < 3; i++) put(o, grp, 'cplaster', 'plaster', c + (R() - 0.5) * w * 0.7, ys + 0.38, 0.1, 0.09, 0.1, TO / 2 + 0.13, col);
      }
      if (D.damage && R() < D.damage * 0.45) {                          // soot / rain streak under the sill
        const sw = w * (0.45 + R() * 0.4), sh = 0.7 + R() * 1.0;
        put(o, grp, 'cplaster', 'plaster', c + (R() - 0.5) * 0.3, ys - sh / 2 - 0.02, sw, sh, 0.012, TO / 2 + 0.006, [0.34, 0.32, 0.3]);
      }
      if (snow && R() < 0.7) put(o, grp, 'cpanel', 'concrete', c, ys + 0.03, w + 0.14, 0.07, 0.3, TO / 2 + 0.11, SNOW);   // snow on the sill
    },
    pier(o, a, b, grp, k) {
      const len = b - a;
      if (!D.damage || len < 0.9 || R() > D.damage * 0.35) return;
      const c = (a + b) / 2, y0 = B.L(k), y = y0 + 0.7 + R() * 1.7, w = Math.min(len * 0.8, 0.5 + R() * 0.8), h = 0.4 + R() * 0.6;
      if (R() < 0.6) {                                                  // plaster broken off: raw brick patch with a ragged second piece
        put(o, grp, 'cplaster', 'plaster', c, y, w, h, 0.014, TO / 2 + 0.008, [0.78, 0.36, 0.28]);
        put(o, grp, 'cplaster', 'plaster', c + w * 0.3, y - h * 0.35, w * 0.5, h * 0.6, 0.014, TO / 2 + 0.011, [0.68, 0.3, 0.24]);
      } else {                                                          // crack: two thin dark zig-zag pieces
        const x = c + (R() - 0.5) * len * 0.4, ch = 0.9 + R() * 0.9;
        put(o, grp, 'cplaster', 'plaster', x, y, 0.025, ch, 0.012, TO / 2 + 0.007, [0.12, 0.11, 0.1]);
        put(o, grp, 'cplaster', 'plaster', x + 0.07, y - ch * 0.45, 0.025, ch * 0.5, 0.012, TO / 2 + 0.007, [0.12, 0.11, 0.1]);
      }
    },
  };
}
