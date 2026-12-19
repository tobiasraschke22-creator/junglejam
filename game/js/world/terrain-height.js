// Terrain height function and the baked height grid used by physics and rendering.
// The height function comes from the active map definition (js/maps/<id>/, e.g. maps/jungle/terrain.js).
import { MAP } from '../config.js';
import { MAP_HEIGHT } from './layout.js';

/** Analytic terrain height (slow-ish). Use the grid via physics.heightAt for gameplay. */
export function rawHeight(x, z) {
  return MAP_HEIGHT(x, z);
}

/**
 * Bake the height grid. Resolution: 1 sample per `step` metres (MAP.gridStep, map field GRID_STEP, default 1), (size/step+1)^2 samples.
 * grid.data[iz * n + ix] is the height at x = -size/2 + ix * step, z = -size/2 + iz * step. With step 1 (all maps up to 960 m)
 * the grid is the same as before (bit-identical heightAt); large maps (3 km, Bauplan 19 E3) use 2 m to stay under 12 MB.
 */
export function buildHeightGrid() {
  const size = MAP.size;
  const step = MAP.gridStep || 1;
  const n = Math.round(size / step) + 1;
  const data = new Float32Array(n * n);
  const half = size / 2;
  if (step === 1) {
    for (let iz = 0; iz < n; iz++) {
      for (let ix = 0; ix < n; ix++) {
        data[iz * n + ix] = rawHeight(ix - half, iz - half);
      }
    }
    return { size, n, half, data, step };
  }
  for (let iz = 0; iz < n; iz++) {
    for (let ix = 0; ix < n; ix++) {
      data[iz * n + ix] = rawHeight(ix * step - half, iz * step - half);
    }
  }
  return { size, n, half, data, step };
}
