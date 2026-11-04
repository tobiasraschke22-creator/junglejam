// Jungle terrain height (analytic): rolling hills, smoothed lanes, plateaus for bases / temple / ruins,
// the river carve and the mountain wall at the map edge. Baked into the height grid by world/terrain-height.js.
// makeJungleHeight(layout, opts) is parameterised so the jungle variants (maps/<id>/) reuse it:
//   opts.plateaus  extra flat pads [{x, z, radius, height, rampRadius?}]
//   opts.hillAmp / opts.baseY  hill amplitude (default 7) and mean height (default 2.2)
//   opts.river     false = no river carve
//   opts.mods      [(x, z, h) => h] custom carving after the river (gorge, swamp, caves, ...)
//   opts.edge      (x, z, h) => h replaces the mountain wall at the map edge
import { MAP } from '../../config.js';
import { fbm2, smoothstep, lerp } from '../../core/noise.js';
import { riverXOf, pathDistIn } from '../paths.js';
import { JUNGLE_LAYOUT as J } from './layout.js';

function plateau(h, x, z, p) {
  const d = Math.hypot(x - p.x, z - p.z);
  const t = 1 - smoothstep(p.radius, p.rampRadius ?? p.radius + 12, d);
  return lerp(h, p.height, t);
}

function mountainWall(x, z, h) {
  const half = MAP.size / 2;
  const edge = Math.max(Math.abs(x), Math.abs(z));
  return h + smoothstep(half - 26, half - 2, edge) * (16 + fbm2(x * 0.05, z * 0.05, 3, 11) * 6);
}

export function makeJungleHeight(L, opts = {}) {
  const PATHS = [...Object.values(L.LANES), ...L.CROSS_PATHS];
  const { plateaus = [], mods = [], river = true, edge = mountainWall, hillAmp = 7, baseY = 2.2 } = opts;
  const { BASES, TEMPLE, WEST_RUINS, RIVER } = L;
  return function height(x, z) {
    // Rolling jungle hills
    let h = fbm2(x * 0.018, z * 0.018, 4, 7) * hillAmp + fbm2(x * 0.07, z * 0.07, 2, 3) * 0.8 + baseY;

    // Lanes are a bit smoother / lower so movement is pleasant
    const pd = pathDistIn(PATHS, x, z);
    h = lerp(h, h * 0.55 + 1.2, 1 - smoothstep(2, 9, pd));

    // Plateaus: bases, temple, ruins, extras
    h = plateau(h, x, z, BASES.A);
    h = plateau(h, x, z, BASES.B);
    h = plateau(h, x, z, TEMPLE);
    h = plateau(h, x, z, WEST_RUINS);
    for (const p of plateaus) h = plateau(h, x, z, p);

    if (river) {
      const rd = Math.abs(x - riverXOf(RIVER, z));
      const carve = 1 - smoothstep(RIVER.halfWidth, RIVER.halfWidth + RIVER.bankWidth, rd);
      h = lerp(h, RIVER.bedY, carve);
    }
    for (const m of mods) h = m(x, z, h);
    return edge(x, z, h);
  };
}

export const jungleHeight = makeJungleHeight(J);
