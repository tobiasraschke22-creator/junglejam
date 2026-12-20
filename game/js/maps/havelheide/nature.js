// Havelheide nature, part 2 (Bauplan 19 E6a): the land-cover model. One pure function landAt() answers for any spot what grows there; the streamed
// forest (forest.js, trees / shrubs / reeds as spawn kinds) and the ground colour (ground-tint.js) both read it, so trees and forest floor agree.
// Brandenburg picture: dark pine forest on the sandy uplands, birch + oak where it is moist, open sandy heath with heather and juniper,
// reed belts and alder carr on every shore, farmland (rape / grain / meadow / fallow / maize) around the villages, hedge rows along field
// boundaries, lime and birch avenues along the main roads. Nothing grows on roads, rails, runways, pads, villages, wind park, power line.
import { fbm2, smoothstep } from '../../core/noise.js';
import { AIRFIELDS } from './terrain.js';
import { roadDist, clearDist, openness } from './nature-grid.js';
import { fieldAt } from './fields.js';
import { ellipseE } from './geo.js';
import { PIT } from './plan.js';

const WL = -1.2;                                   // MAP.waterLevel
const _f = { crop: 0, edge: 0 };
export const K = { PINE: 0, BIRCH: 1, OAK: 2, SHRUB: 3, REED: 4, HEATHER: 5, TUFT: 6, SAPLING: 7 };   // 5-7 = ground cover (pickCover)

/**
 * Fills out with: crop, edge (field), cover (forest-floor weight 0..1, for the ground colour), wood (tree density 0..1 incl. slope/clearance),
 * broad (share of broadleaf), wet, heath (0..1), shore (reed weight), open (clearance factor), clear (distance to road/rail/strip, m).
 */
export function landAt(x, z, h, ny, out) {
  const open = ellipseE(PIT, x, z) < 1.2 ? 0 : openness(x, z, 12, AIRFIELDS);   // open-pit mine: bare sand, nothing grows
  const crop = fieldAt(x, z, _f) > 0 && open > 0.5 ? _f.crop : 0, field = crop > 0 ? smoothstep(-0.5, 0.5, _f.edge) : 0;   // no field inside settlements
  const heath = smoothstep(0.08, 0.4, fbm2(x * 0.0017 - 33, z * 0.0017 + 21, 3, 1409));
  const stand = smoothstep(-0.22, 0.1, fbm2(x * 0.0029 + 40, z * 0.0029 - 17, 3, 977));   // forest patches ~350 m, open land between
  const wet = 1 - smoothstep(1.5, 7, h);
  const tall = 1 - smoothstep(118, 140, h);
  const cover = stand * (1 - 0.8 * heath) * (crop > 0 ? 0 : 1) * open * (h > WL + 0.2 ? 1 : 0.3);
  const clear = clearDist(x, z);
  out.crop = crop; out.edge = _f.edge; out.cover = cover; out.heath = heath * (1 - field); out.wet = wet; out.open = open; out.clear = clear;
  out.wood = cover * tall * smoothstep(7, 15, clear) * smoothstep(0.8, 0.9, ny) * smoothstep(WL + 0.1, WL + 1.3, h);
  const mix = smoothstep(-0.1, 0.4, fbm2(x * 0.0045 + 3, z * 0.0045 - 8, 3, 1503));
  out.broad = Math.min(0.95, 0.1 + 0.5 * mix + 0.6 * wet + 0.35 * smoothstep(0.2, 0.8, heath));
  out.shore = smoothstep(WL - 0.5, WL - 0.1, h) * (1 - smoothstep(WL + 0.9, WL + 1.7, h)) * smoothstep(0.6, 0.8, ny) * smoothstep(3, 8, clear) * open;
  return out;
}

const L = { crop: 0, edge: 0, cover: 0, heath: 0, wet: 0, open: 0, clear: 0, wood: 0, broad: 0, shore: 0 };
const DENS = 1.0;                                   // forest density per candidate (cell 7 m: ~1 tree per 50 m2 at full stand, dense canopy)

/**
 * Spawn decision of the streamed forest (world/veg-stream-gen.js): one roll is split into consecutive probability bands
 * reed | tree | avenue tree | hedge | shrub. Sets out.kind (-1 = nothing), out.tint (0..1 colour variation), out.scale (size multiplier).
 */
export function pick(x, z, h, ny, roll, out) {
  landAt(x, z, h, ny, L);
  out.kind = -1; out.scale = 1;
  let t = 0, p = L.shore * 0.9;
  if (roll < p) { out.kind = K.REED; out.tint = fbm2(x * 0.05, z * 0.05, 2, 1701) * 0.5 + 0.5; out.scale = 0.8 + 0.8 * roll / p; return out; }
  t = p; p = L.wood * DENS;
  if (roll < t + p) {
    const r2 = (roll - t) / p;
    out.tint = (r2 * 7.31) % 1;
    out.kind = r2 < L.broad ? (r2 < L.broad * (0.62 - 0.5 * L.wet) ? K.BIRCH : K.OAK) : K.PINE;
    out.scale = 0.72 + 0.4 * smoothstep(0.15, 0.75, L.cover) + 0.18 * ((r2 * 19.7) % 1);   // forest edge: smaller, more varied trees
    if (out.kind === K.OAK && L.wet > 0.5) out.tint = 0.1 + 0.3 * out.tint;   // alder carr: dark
    return out;
  }
  t += p;
  const ar = roadDist(x, z), av = smoothstep(6.5, 8, ar) * (1 - smoothstep(10.5, 12.5, ar)) * (1 - L.cover * 0.8) * smoothstep(0.85, 0.93, ny) * L.open * (h > 0.3 ? 1 : 0);
  p = av * 0.6;
  if (roll < t + p) { out.kind = (roll * 977) % 1 < 0.55 ? K.OAK : K.BIRCH; out.tint = 0.55 + 0.4 * ((roll * 313) % 1); out.scale = 1.1; return out; }
  t += p;
  p = L.crop > 0 && L.edge < 3.2 && L.clear > 3 ? 0.8 : 0;                    // hedge row (Feldrain)
  if (roll < t + p) { out.kind = K.SHRUB; out.tint = 0.7 + 0.3 * ((roll * 131) % 1); out.scale = 1.7 + 0.8 * ((roll * 57) % 1); return out; }
  t += p;
  const edge = smoothstep(0.04, 0.3, L.cover) * (1 - smoothstep(0.3, 0.75, L.cover));   // forest edge belt: understory + juniper
  p = (L.heath * 0.7 + L.cover * 0.12 + edge * 0.35) * smoothstep(4, 9, L.clear) * L.open * (ny > 0.8 && h > WL + 1 ? 1 : 0);   // heather, juniper, undergrowth
  if (roll < t + p) { out.kind = K.SHRUB; out.tint = fbm2(x * 0.03 + 5, z * 0.03, 2, 1709) * 0.5 + 0.5; out.scale = 0.9 + 0.8 * ((roll * 71) % 1); }
  return out;
}

const memo = new Map();
/** Coarse land cover for the ground-cover layer: landAt() once per 12 m block (the cover grid has thousands of candidates per tile). */
function coarse(x, z, h, ny) {
  const key = Math.floor(x / 12) * 8191 + Math.floor(z / 12);
  let m = memo.get(key);
  if (!m) { if (memo.size > 6000) memo.clear(); landAt(x, z, h, ny, L); m = { heath: L.heath, cover: L.cover, open: L.open, clear: L.clear, crop: L.crop, shore: L.shore }; memo.set(key, m); }
  return m;
}

/**
 * Ground cover (Bauplan 19 E13, veg-stream-gen.js generateCover, grid 3.4 m): heather on the sandy heath, grass tufts on open land and in clearings,
 * young pines at forest edges and in the forest. Clumped by noise; nothing on roads / settlements / fields / shores. Same contract as pick().
 */
export function pickCover(x, z, h, ny, roll, out) {
  out.kind = -1; out.scale = 1;
  if (ny < 0.82 || h < WL + 0.9) return out;
  const c = coarse(x, z, h, ny);
  if (c.open < 0.5 || c.clear < 3 || c.crop > 0) return out;
  const clump = 0.35 + 1.1 * smoothstep(-0.25, 0.35, fbm2(x * 0.055 + 9, z * 0.055 - 4, 2, 1901));
  const heath = c.heath * (1 - c.cover), edge = smoothstep(0.04, 0.3, c.cover) * (1 - smoothstep(0.3, 0.75, c.cover));
  let t = 0, p = heath * 0.62 * clump;
  if (roll < p) { out.kind = K.HEATHER; out.tint = fbm2(x * 0.09 + 2, z * 0.09, 2, 1907) * 0.5 + 0.5; out.scale = 0.7 + 0.6 * (roll / p); return out; }
  t = p; p = (0.1 + 0.34 * (1 - c.cover) * (1 - 0.5 * heath)) * clump * smoothstep(3, 7, c.clear);
  if (roll < t + p) { out.kind = K.TUFT; out.tint = fbm2(x * 0.04, z * 0.04 + 7, 2, 1913) * 0.5 + 0.5; out.scale = 0.8 + 0.7 * ((roll - t) / p); return out; }
  t += p; p = (edge * 0.07 + c.cover * 0.035 + heath * 0.02) * smoothstep(6, 11, c.clear);
  if (roll < t + p) { out.kind = K.SAPLING; out.tint = ((roll - t) / p * 7.7) % 1; out.scale = 0.7 + 0.8 * ((roll - t) / p); }
  return out;
}
