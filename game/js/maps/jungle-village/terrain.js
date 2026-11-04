// Dschungel Dorf terrain: jungle hills (a bit calmer), a flat clearing in the middle and flat pads at the two village ends.
import { smoothstep } from '../../core/noise.js';
import { CLEARING, ENDS } from './layout.js';

export const VILLAGE_TERRAIN = { hillAmp: 5, plateaus: [CLEARING, ...ENDS] };

/** Trampled earth in the clearing and along the village street. */
export const villageSurface = (x, z) => {
  const r = Math.hypot(x, z), street = (1 - smoothstep(3, 6, Math.abs(x))) * (1 - smoothstep(66, 74, Math.abs(z)));
  const d = Math.max(1 - smoothstep(13, 21, r), street * 0.85);
  return d > 0.02 ? { dirt: d } : null;
};
/** No plants in the clearing and on the street. */
export const villageNoVeg = (x, z) => Math.hypot(x, z) < 21 || (Math.abs(x) < 4.2 && Math.abs(z) < 70);
