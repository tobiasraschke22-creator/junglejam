// Dschungel Höhlen terrain: two flat-topped rock massifs (mesas) with steep cliffs and a gentle back ramp, and the cave rooms cut
// into them down to the floor height G0 (steep 1 m walls). The stone roof slabs over the rooms are built in extras.js.
import { lerp, smoothstep } from '../../core/noise.js';
import { CAVE_RECTS, G0, MESA, MESA_H, PADS, mirrorX } from './layout.js';

/** Both massifs / cave systems: [{ r: mesa rect, caves: rects, dir: -1 west | +1 east }]. */
export const SYSTEMS = [
  { dir: -1, r: MESA, caves: CAVE_RECTS },
  { dir: 1, r: { x0: -MESA.x1, x1: -MESA.x0, z0: MESA.z0, z1: MESA.z1 }, caves: CAVE_RECTS.map(mirrorX) },
];

/** Signed distance to a rect [x0, x1, z0, z1] (negative inside). */
export function sdRect(x, z, x0, x1, z0, z1) {
  const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1);
  if (dx > 0 || dz > 0) return Math.hypot(dx, dz);
  return -Math.min(x - x0, x1 - x, z - z0, z1 - z);
}
const sdMesa = (x, z, r) => sdRect(x, z, r.x0, r.x1, r.z0, r.z1);
export const caveSd = (x, z) => { let d = Infinity; for (const s of SYSTEMS) for (const c of s.caves) d = Math.min(d, sdRect(x, z, c[0], c[1], c[2], c[3])); return d; };

function caves(x, z, h) {
  for (const s of SYSTEMS) {
    const sd = sdMesa(x, z, s.r);
    // cliff width: 2 m (steeper than the ~3.6 m/m the capsule can climb), except a 18 m ramp on the back (outer) side around z = 0
    const outer = s.dir < 0 ? x < s.r.x0 : x > s.r.x1;
    const back = outer ? 1 - smoothstep(4, 9, Math.abs(z)) : 0;
    const m = sd <= 0 ? 1 : 1 - smoothstep(0, 2 + 16 * back, sd);
    if (m > 0) h = lerp(h, MESA_H, m);
  }
  const cd = caveSd(x, z);
  return cd < 1 ? lerp(h, G0, 1 - smoothstep(0, 1, cd)) : h;
}

export const CAVES_TERRAIN = { plateaus: PADS, mods: [caves] };

/** Rock on the mesa tops, packed earth on the cave floors. */
export const cavesSurface = (x, z, h) => {
  const cd = caveSd(x, z);
  if (cd < 0.5) return { rock: 0.4, dirt: 0.9, mud: 0 };
  return h > MESA_H - 0.3 ? { rock: 0.65, mud: 0 } : { mud: 0 };
};
/** No plants over / in the caves (roof slabs, mouths) - everything else may grow. */
export const cavesNoVeg = (x, z) => caveSd(x, z) < 3.2;
