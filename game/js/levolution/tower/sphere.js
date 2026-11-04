// The observation level inside the sphere: carpet + parquet floor with a hole for the lift, ring of window seats,
// tables, brass window sill and mullions (the sphere hull itself is see-through from inside: back faces are culled),
// lift housing in the middle, ceiling with lamps. S = lit solids (high group).
import { LV, COL } from './layout.js';
import { buildHousing, buildSlab } from './housing.js';
import { lamps } from './levels.js';
import { sphereOpen } from './windows.js';

const TAU = Math.PI * 2;
const WOOD = { material: 'wood' };

export function buildSphereLevel(S, B, wallData) {
  const y = LV.top, N = 16, rSill = 6.62;
  // floors and ceiling
  buildSlab(S, null, y, 0.4, 0, [{ r0: 1.75, r1: 4.4, keep: () => true, free: true }], COL.carpet);
  buildSlab(S, null, y, 0.4, 0, [{ r0: 4.4, r1: 6.7, keep: () => true, free: true }], COL.floorA);
  buildSlab(S, null, LV.ceil + 0.3, 0.3, 0, [{ r0: 1.75, r1: 6.7, keep: () => true, free: true }], COL.concreteDk);
  buildHousing(S, B, y, LV.ceil, true);

  // window ring: sill (solid), glass (collider only, invisible; none at the exits, see windows.js), mullions + top beam (visual)
  const tn = Math.tan(Math.PI / N);
  for (let k = 0; k < N; k++) {
    const a = (k / N) * TAU, a2 = ((k + 0.5) / N) * TAU;
    if (sphereOpen(k)) {                                           // exit: low red sill, no glass (walk or jump out, E4)
      S.polar(a, rSill, y + 0.3, rSill * tn + 0.03, 0.3, 0.12, COL.red, { data: wallData });
    } else {
      S.polar(a, rSill, y + 0.525, rSill * tn + 0.03, 0.525, 0.12, COL.woodDk, { data: wallData });
      S.polar(a, rSill, y + 1.02, rSill * tn + 0.03, 0.03, 0.15, COL.brass, { hit: false });
      S.polar(a, 6.7, (y + 1.05 + LV.ceil) / 2, rSill * tn + 0.03, (LV.ceil - y - 1.05) / 2, 0.05, null, { vis: false, data: wallData });
    }
    S.polar(a2, 6.66, (y + 1.05 + LV.ceil) / 2, 0.045, (LV.ceil - y - 1.05) / 2, 0.06, COL.glassFrame, { hit: false });
    S.polar(a, rSill, LV.ceil - 0.12, rSill * tn + 0.03, 0.12, 0.14, COL.concreteDk, { hit: false });
    // window seat (0.42 m high, walk-over)
    S.polar(a, 6.0, y + 0.21, 6.0 * tn + 0.02, 0.21, 0.2, COL.seat, { data: WOOD });
  }
  // restaurant tables: ring of six, plus two binocular stands facing the view
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.5, x = Math.sin(a) * 4.3, z = Math.cos(a) * 4.3;
    S.box(x, y + 0.37, z, 0.2, 0.37, 0.2, COL.woodDk, { data: WOOD });
    B.box(x, y + 0.76, z, 0.52, 0.03, 0.52, COL.floorA, a);
    B.box(x, y + 0.84, z, 0.08, 0.05, 0.08, COL.red, a);
  }
  for (const a of [1.6, 4.7]) {
    const x = Math.sin(a) * 5.4, z = Math.cos(a) * 5.4;
    S.box(x, y + 0.7, z, 0.06, 0.7, 0.06, COL.steel, { data: { material: 'metal' } });
    B.box(x, y + 1.45, z, 0.16, 0.1, 0.24, COL.dark, a);
  }
  lamps(B, LV.ceil - 0.03, 5.2, 12); lamps(B, LV.ceil - 0.03, 2.5, 8);
}
