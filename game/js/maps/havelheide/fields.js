// Havelheide farmland (Bauplan 19 E6a): a slightly rotated brick grid of big fields around the villages and the Gutshof. A cell is a field when
// it lies near a settlement (or in a flat valley), is gentle, dry and clear of the pit; its crop follows from a hash of the cell. Decisions are
// cached per cell, so the lookup per spot is a few multiplications. Field boundaries (Raine) get a hedge row (forest.js) and a green strip (tint).
import { fbm2, smoothstep } from '../../core/noise.js';
import { havelHeight } from './terrain.js';
import { PIT } from './plan.js';
import { ellipseE } from './geo.js';
import { VILLAGES, SITES } from './sites.js';

/** Crop ids: 0 none, then rape (yellow), grain (gold), meadow, fallow (ploughed brown), maize (dark green). */
export const CROP = { NONE: 0, RAPE: 1, GRAIN: 2, MEADOW: 3, FALLOW: 4, MAIZE: 5 };
const WEIGHTS = [[CROP.RAPE, 0.14], [CROP.GRAIN, 0.38], [CROP.MEADOW, 0.25], [CROP.FALLOW, 0.1], [CROP.MAIZE, 0.13]];
const ANG = 0.38, CA = Math.cos(ANG), SA = Math.sin(ANG), CW = 230, CH = 170;
const FARMS = [...VILLAGES, SITES.gutshof];
const cache = new Map();

const hash = (a, b, s) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ s; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

function decide(col, row) {
  const cu = (col + 0.5) * CW - (row & 1) * CW * 0.5, cv = (row + 0.5) * CH;
  const wx = cu * CA - cv * SA, wz = cu * SA + cv * CA;
  let near = 0;
  for (const f of FARMS) near = Math.max(near, 1 - smoothstep(330, 720, Math.hypot(wx - f.x, wz - f.z)));
  const h0 = havelHeight(wx, wz);
  const score = near + 0.35 * fbm2(wx * 0.0012 + 7, wz * 0.0012 - 3, 2, 1601) + (h0 > 0 && h0 < 10 ? 0.22 : 0);
  if (score < 0.5 || h0 > 70) return 0;
  let lo = 1e9, hi = -1e9;
  for (let k = 0; k < 8; k++) {   // 8 samples around the rim of the cell (rotated frame)
    const a = k * Math.PI / 4, du = Math.cos(a) * CW * 0.45, dv = Math.sin(a) * CH * 0.45;
    const sx = wx + du * CA - dv * SA, sz = wz + du * SA + dv * CA, h = havelHeight(sx, sz);
    if (ellipseE(PIT, sx, sz) < 1.5) return 0;
    lo = Math.min(lo, h); hi = Math.max(hi, h);
  }
  if (lo < -0.8 || hi - lo > 13) return 0;
  let r = hash(col, row, 4711);
  for (const [id, w] of WEIGHTS) { if (r < w) return id; r -= w; }
  return CROP.MEADOW;
}

/** Field at (x, z): sets out.crop (0 = no field) and out.edge (metres to the nearest field boundary). */
export function fieldAt(x, z, out) {
  const u0 = x * CA + z * SA, v = -x * SA + z * CA, row = Math.floor(v / CH), u = u0 + (row & 1) * CW * 0.5, col = Math.floor(u / CW);
  const key = col * 4096 + row;
  let c = cache.get(key);
  if (c === undefined) { c = decide(col, row); cache.set(key, c); }
  const fu = u - col * CW, fv = v - row * CH;
  out.crop = c; out.edge = Math.min(fu, CW - fu, fv, CH - fv);
  return c;
}
