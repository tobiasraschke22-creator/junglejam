// Terrain height function and the baked height grid used by physics and rendering.
import { MAP } from '../config.js';
import { fbm2, smoothstep, lerp } from '../core/noise.js';
import { BASES, TEMPLE, WEST_RUINS, RIVER, riverDist, pathDist, MAP_HEIGHT } from './layout.js';

function plateau(h, x, z, p) {
  const d = Math.hypot(x - p.x, z - p.z);
  const t = 1 - smoothstep(p.radius, p.rampRadius ?? p.radius + 12, d);
  return lerp(h, p.height, t);
}

/** Analytic terrain height (slow-ish). Use the grid via physics.heightAt for gameplay. */
export function rawHeight(x, z) {
  if (MAP_HEIGHT) return MAP_HEIGHT(x, z);
  const half = MAP.size / 2;
  // Rolling jungle hills
  let h = fbm2(x * 0.018, z * 0.018, 4, 7) * 7 + fbm2(x * 0.07, z * 0.07, 2, 3) * 0.8 + 2.2;

  // Lanes are a bit smoother / lower so movement is pleasant
  const pd = pathDist(x, z);
  h = lerp(h, h * 0.55 + 1.2, 1 - smoothstep(2, 9, pd));

  // Plateaus: bases, temple, ruins
  h = plateau(h, x, z, BASES.A);
  h = plateau(h, x, z, BASES.B);
  h = plateau(h, x, z, TEMPLE);
  h = plateau(h, x, z, WEST_RUINS);

  // River carve
  const rd = riverDist(x, z);
  const carve = 1 - smoothstep(RIVER.halfWidth, RIVER.halfWidth + RIVER.bankWidth, rd);
  h = lerp(h, RIVER.bedY, carve);

  // Mountain wall around the map edge
  const edge = Math.max(Math.abs(x), Math.abs(z));
  h += smoothstep(half - 26, half - 2, edge) * (16 + fbm2(x * 0.05, z * 0.05, 3, 11) * 6);

  return h;
}

/**
 * Bake the height grid. Resolution: 1 sample per metre, (size+1)^2 samples.
 * grid.data[iz * n + ix] is the height at x = -size/2 + ix, z = -size/2 + iz.
 */
export function buildHeightGrid() {
  const size = MAP.size;
  const n = size + 1;
  const data = new Float32Array(n * n);
  const half = size / 2;
  for (let iz = 0; iz < n; iz++) {
    for (let ix = 0; ix < n; ix++) {
      data[iz * n + ix] = rawHeight(ix - half, iz - half);
    }
  }
  return { size, n, half, data };
}
