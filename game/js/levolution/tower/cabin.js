// Lift cabin and door leaf meshes (vertex-coloured, baked shading). Cabin origin = centre of the floor, +z = door side.
import { createBuilder } from './build.js';
import { COL } from './layout.js';

export function buildCabinGeometry() {
  const b = createBuilder(), W = COL.plaster;
  b.box(0, -0.06, 0, 0.92, 0.06, 0.9, COL.floorA);                                       // floor (top at y = 0)
  b.box(0, 2.4, 0, 0.92, 0.05, 0.9, COL.steel);                                           // ceiling
  b.box(0, 2.345, 0, 0.5, 0.012, 0.5, COL.lamp);                                          // lamp panel
  // back wall with a narrow window slit: the light strips of the shaft streak past
  b.box(0, 0.575, -0.88, 0.92, 0.575, 0.04, COL.woodDk);
  for (const s of [-1, 1]) b.box(s * 0.635, 1.75, -0.88, 0.285, 0.6, 0.04, W);
  b.box(0, 2.18, -0.88, 0.36, 0.17, 0.04, W);
  b.box(0, 1.2, -0.9, 0.38, 0.03, 0.02, COL.brass);
  // side walls: wood panelling below, plaster above, brass handrail
  for (const s of [-1, 1]) {
    b.box(s * 0.88, 0.55, 0, 0.04, 0.55, 0.9, COL.woodDk);
    b.box(s * 0.88, 1.775, 0, 0.04, 0.625, 0.9, W);
    b.box(s * 0.82, 0.98, 0, 0.025, 0.025, 0.72, COL.brass);
  }
  b.box(0, 0.98, -0.82, 0.74, 0.025, 0.025, COL.brass);
  // front: steel jambs, lintel, brass door frame, call panel
  for (const s of [-1, 1]) {
    b.box(s * 0.71, 1.2, 0.88, 0.21, 1.2, 0.04, COL.steel);
    b.box(s * 0.515, 1.0, 0.915, 0.02, 1.0, 0.012, COL.brass);
  }
  b.box(0, 2.18, 0.88, 0.5, 0.17, 0.04, COL.steel);
  b.box(0, 2.02, 0.915, 0.54, 0.02, 0.012, COL.brass);
  b.box(0.7, 1.15, 0.8, 0.06, 0.14, 0.012, COL.dark);
  b.box(0.7, 1.22, 0.808, 0.02, 0.02, 0.006, COL.lamp);
  b.box(0, 2.27, 0.8, 0.14, 0.04, 0.012, COL.dark);                                      // floor indicator
  b.box(0, 2.27, 0.808, 0.07, 0.012, 0.006, COL.lamp);
  return b.build();
}

/** Sliding door leaf, origin at the bottom centre. */
export function buildLeafGeometry(hw, hh) {
  const b = createBuilder();
  b.box(0, hh, 0, hw, hh, 0.03, COL.steel);
  b.box(hw - 0.02, hh, 0.032, 0.012, hh * 0.9, 0.004, COL.brass);
  return b.build();
}
