// bigtest forest (Bauplan 19 E4, streamed by world/veg-stream.js): conifer stands in patches, none on roads, pads, in the river valley, on
// steep ground or on the high ridges. Index of the radius lists = Niedrig, Mittel, Hoch, Ultra (budget table in ARCHITECTURE.md, Leistungsgrenzen).
import { fbm2, smoothstep } from '../../core/noise.js';
import { ROADS } from './plan.js';
import { pathDistIn } from '../paths.js';
import { bigtestNoVeg } from './terrain.js';

/** 0..1 chance of a tree at a candidate spot (h = ground height, ny = ground normal y). */
function chance(x, z, h, ny) {
  if (h < 2.5 || h > 150 || ny < 0.8 || bigtestNoVeg(x, z)) return 0;
  const stand = smoothstep(-0.12, 0.22, fbm2(x * 0.0031 + 40, z * 0.0031 - 17, 3, 977));   // forest patches ~300 m
  if (stand <= 0) return 0;
  const pd = pathDistIn(ROADS, x, z);
  return stand * smoothstep(7, 14, pd) * smoothstep(0.8, 0.9, ny) * 0.85;
}

export const FOREST = {
  tile: 120, cell: 9.2, seed: 0x5eed, scale: [0.75, 1.35], chance, budgetMs: 4,
  nearR: [150, 220, 300, 360], farR: [700, 900, 1200, 1500],
  capNear: [1400, 2400, 3400, 4600], capFar: [9000, 13000, 19000, 26000],
};
