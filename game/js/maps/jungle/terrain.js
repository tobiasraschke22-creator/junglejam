// Jungle terrain height (analytic): rolling hills, smoothed lanes, plateaus for bases / temple / ruins,
// the river carve and the mountain wall at the map edge. Baked into the height grid by world/terrain-height.js.
import { MAP } from '../../config.js';
import { fbm2, smoothstep, lerp } from '../../core/noise.js';
import { riverXOf, pathDistIn } from '../paths.js';
import { JUNGLE_LAYOUT as J } from './layout.js';

const PATHS = [...Object.values(J.LANES), ...J.CROSS_PATHS];

function plateau(h, x, z, p) {
  const d = Math.hypot(x - p.x, z - p.z);
  const t = 1 - smoothstep(p.radius, p.rampRadius ?? p.radius + 12, d);
  return lerp(h, p.height, t);
}

export function jungleHeight(x, z) {
  const half = MAP.size / 2;
  const { BASES, TEMPLE, WEST_RUINS, RIVER } = J;
  // Rolling jungle hills
  let h = fbm2(x * 0.018, z * 0.018, 4, 7) * 7 + fbm2(x * 0.07, z * 0.07, 2, 3) * 0.8 + 2.2;

  // Lanes are a bit smoother / lower so movement is pleasant
  const pd = pathDistIn(PATHS, x, z);
  h = lerp(h, h * 0.55 + 1.2, 1 - smoothstep(2, 9, pd));

  // Plateaus: bases, temple, ruins
  h = plateau(h, x, z, BASES.A);
  h = plateau(h, x, z, BASES.B);
  h = plateau(h, x, z, TEMPLE);
  h = plateau(h, x, z, WEST_RUINS);

  // River carve
  const rd = Math.abs(x - riverXOf(RIVER, z));
  const carve = 1 - smoothstep(RIVER.halfWidth, RIVER.halfWidth + RIVER.bankWidth, rd);
  h = lerp(h, RIVER.bedY, carve);

  // Mountain wall around the map edge
  const edge = Math.max(Math.abs(x), Math.abs(z));
  h += smoothstep(half - 26, half - 2, edge) * (16 + fbm2(x * 0.05, z * 0.05, 3, 11) * 6);

  return h;
}
