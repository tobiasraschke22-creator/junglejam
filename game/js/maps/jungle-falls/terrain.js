// Dschungel Wasserfall terrain: jungle hills + a steep gorge along the river. Upstream (z < FALLS_Z) the creek bed lies above the
// water level, then it drops ~6 m (the fall) into the pool; downstream the gorge fades out toward the river mouth (z ~ 90).
import { lerp, smoothstep } from '../../core/noise.js';
import { gorgeX, FALLS_Z, PADS } from './layout.js';

const CREEK_Y = 3.3, BED_Y = -2.6;
export const gorgeHalf = (z) => 5 + 4 * smoothstep(FALLS_Z, FALLS_Z + 6, z) * (1 - smoothstep(-14, -6, z));

function gorge(x, z, h) {
  const rx = gorgeX(z), gd = Math.abs(x - rx);
  h += 2.2 * (1 - smoothstep(7, 18, gd)) * (1 - smoothstep(-34, -20, z));         // higher rims around the falls
  const mouth = 1 - smoothstep(62, 92, z);                                         // 1 = full gorge, 0 = none
  h = lerp(h, Math.max(h, 4.8), (1 - smoothstep(6, 16, gd)) * mouth);               // rims never lower than the creek bed + a wall
  const beach = x < rx ? 9 * (1 - smoothstep(0, 5, Math.abs(z + 12))) : 0;         // gentle slope into the pool on the west bank
  const gw = gorgeHalf(z), carve = 1 - smoothstep(gw, gw + 2.2 + beach, gd);
  const bed = lerp(CREEK_Y, BED_Y, smoothstep(FALLS_Z - 1.8, FALLS_Z + 1.0, z));    // creek above, pool + river below
  return lerp(h, lerp(h, bed, mouth), carve);
}

export const FALLS_TERRAIN = { hillAmp: 5.5, baseY: 3.6, river: false, plateaus: PADS, mods: [gorge] };

/** Mud on the wet ground only (pool, beach, river mouth); the rim stays grass / rock. */
export const fallsSurface = (x, z, h) => (h < -0.5 ? { mud: 1 } : h < 0.2 ? { mud: 0.5 } : { mud: 0 });
