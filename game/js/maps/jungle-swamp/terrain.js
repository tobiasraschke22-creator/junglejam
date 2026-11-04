// Dschungel Sumpf terrain: an elliptical swamp basin (mostly 0.3-1.0 m deep water, mud banks, hummocks) between two dry base areas,
// with two flat dry islands. The water itself is the jungle water sheet (world/water.js, level -1.2) over the basin.
import { fbm2, lerp, smoothstep } from '../../core/noise.js';
import { ISLANDS, SWAMP } from './layout.js';

function swamp(x, z, h) {
  const e = Math.hypot(x / SWAMP.rx, z / SWAMP.rz);
  const m = 1 - smoothstep(0.74, 1.0, e);
  if (m <= 0) return h;
  const bed = -1.62 + fbm2(x * 0.045, z * 0.045, 3, 21) * 2.0 + fbm2(x * 0.16, z * 0.16, 2, 5) * 0.55;
  h = lerp(h, Math.max(-2.1, bed), m);
  for (const I of ISLANDS) h = lerp(h, I.height + fbm2(x * 0.2, z * 0.2, 2, 9) * 0.12, 1 - smoothstep(I.radius, I.radius + I.ramp, Math.hypot(x - I.x, z - I.z)));
  return h;
}

export const SWAMP_TERRAIN = { hillAmp: 3, baseY: 1.8, river: false, mods: [swamp] };

/** Mud on and around the wet ground; dry hummocks and islands stay grassy. */
export const swampSurface = (x, z, h) => ({ mud: 1 - smoothstep(-0.7, 0.35, h) });
