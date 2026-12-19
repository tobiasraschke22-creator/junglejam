// Havelheide forest hook (streamed by world/veg-stream.js, budget table in CLAUDE.md 19.4). E5 = first pine forests so the map can be measured;
// E6 (a) replaces this with the full mix (pine plantations with fire breaks, birch groves, mixed forest, reeds, fields).
import { fbm2, smoothstep } from '../../core/noise.js';
import { pathDistIn } from '../paths.js';
import { ellipseE } from './geo.js';
import { PIT } from './plan.js';
import { ROADS, RAILS, TRAILS } from './roads.js';
import { havelNoVeg } from './terrain.js';

const LINES = [...ROADS, ...RAILS];
const CLEAR = TRAILS;   // fire breaks: no trees within 6 m (E6 paints them)

/** 0..1 chance of a tree at a candidate spot (h = ground height, ny = ground normal y). */
function chance(x, z, h, ny) {
  if (h < 1.6 || h > 135 || ny < 0.8 || havelNoVeg(x, z) || ellipseE(PIT, x, z) < 1.2) return 0;
  const stand = smoothstep(-0.05, 0.3, fbm2(x * 0.0029 + 40, z * 0.0029 - 17, 3, 977));   // forest patches ~350 m, open heath between
  if (stand <= 0) return 0;
  const pd = pathDistIn(LINES, x, z);
  if (pd < 6 || pathDistIn(CLEAR, x, z) < 6) return 0;
  return stand * smoothstep(7, 15, pd) * smoothstep(0.8, 0.9, ny) * 0.85;
}

export const FOREST = {
  tile: 120, cell: 9.2, seed: 0x4a7e1, scale: [0.75, 1.4], chance, budgetMs: 4,
  nearR: [150, 220, 300, 360], farR: [700, 900, 1200, 1500],
  capNear: [1400, 2400, 3400, 4600], capFar: [9000, 13000, 19000, 26000],
};
