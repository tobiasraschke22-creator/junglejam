// Terrain height function and the baked height grid used by physics and rendering.
// The height function comes from the active map definition (js/maps/<id>/, e.g. maps/jungle/terrain.js).
import { MAP } from '../config.js';
import { MAP_HEIGHT } from './layout.js';

/** Analytic terrain height (slow-ish). Use the grid via physics.heightAt for gameplay. */
export function rawHeight(x, z) {
  return MAP_HEIGHT(x, z);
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
