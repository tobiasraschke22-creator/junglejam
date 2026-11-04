// Lift housing (tube around the cabin with the landing door at a = 0 / +z) and ring-slab floors. Both give visuals
// and colliders through the solids helper S. The landing door leaves themselves live in elevator.js.
import { innerR, HOUSE, COL } from './layout.js';

const TAU = Math.PI * 2;

/** Tube from y0 to y1; the front (a = 0) has a door gap of HOUSE.door half width up to 2.25 m above y0. */
export function buildHousing(S, X, y0, y1, face = true) {
  const { ain, aout, door } = HOUSE, rc = (ain + aout) / 2, hz = (aout - ain) / 2, tn = Math.tan(Math.PI / 16);
  const cy = (y0 + y1) / 2, hy = (y1 - y0) / 2;
  for (let k = 2; k <= 14; k++) S.polar((k / 16) * TAU, rc, cy, aout * tn + 0.03, hy, hz, COL.plaster);
  for (const s of [-1, 1]) S.box(s * 0.9, cy, rc, 0.35, hy, hz, COL.plaster);          // front wall left / right of the door
  const lh = (y1 - y0 - 2.25) / 2;
  S.box(0, y0 + 2.25 + lh, rc, door + 0.01, lh, hz, COL.plaster);                         // lintel above the door
  if (!face) return;
  // brass door frame + floor indicator on the outside face (exterior group, always cheap)
  const zf = aout + 0.03;
  for (const s of [-1, 1]) X.box(s * (door + 0.06), y0 + 1.15, zf, 0.06, 1.15, 0.035, COL.brass);
  X.box(0, y0 + 2.3, zf, door + 0.12, 0.07, 0.035, COL.brass);
  X.box(0, y0 + 2.7, zf, 0.34, 0.14, 0.03, COL.dark);
  X.box(0, y0 + 2.7, zf + 0.015, 0.16, 0.025, 0.02, COL.lamp);
}

/** Flat ring floor (hole around the housing). parts: [{ r0, r1, keep: (k) => bool }], wedges of 30 degrees from a0.
 *  Collider = full thickness, visual = plaster body + a thin coloured top layer. */
export function buildSlab(S, X, y1, thick, a0, parts, topCol, bodyCol = COL.plaster) {
  const y0 = y1 - thick;
  for (const { r0, r1, keep, free } of parts) {
    const rOut = free ? r1 : Math.min(r1, innerR(y1) + 0.12);
    for (let k = 0; k < 12; k++) {
      if (!keep(k)) continue;
      const a = a0 + (k + 0.5) * (TAU / 12), rc = (r0 + rOut) / 2, hz = (rOut - r0) / 2, hx = rOut * Math.tan(Math.PI / 12) + 0.03;
      // collider of the gallery ring: pulled in so that its wedge corners stay inside r1 (the head room of the spiral stairs beside it)
      const rb = r1 <= 3 ? rOut * Math.cos(Math.PI / 12) : rOut, rcc = (r0 + rb) / 2, hzc = (rb - r0) / 2, hxc = rb * Math.tan(Math.PI / 12) + 0.03;
      S.polar(a, rcc, y0 + thick / 2, hxc, thick / 2, hzc, null, { vis: false });
      S.polar(a, rc, y0 + (thick - 0.03) / 2, hx, (thick - 0.03) / 2, hz, bodyCol, { hit: false });
      S.polar(a, rc, y1 - 0.015, hx, 0.015, hz, topCol, { hit: false });
    }
  }
}

/** One flight of spiral stairs: n solid steps, 15 degrees each, from angle aStart, from level yLow to yHigh. */
export function buildStairs(S, aStart, yLow, yHigh, n, r0 = 2.8, r1 = 3.6) {
  const rc = (r0 + r1) / 2, rise = (yHigh - yLow) / n, hx = rc * Math.tan(Math.PI / 24) + 0.04;
  for (let i = 0; i < n; i++) {
    const top = yLow + (i + 1) * rise, bot = yLow - 0.02;
    S.polar(aStart + (i + 0.5) * (TAU / 24), rc, (top + bot) / 2, hx, (top - bot) / 2, (r1 - r0) / 2, i % 2 ? COL.wood : COL.woodDk);
  }
}

/** Low rail along an arc at radius r from angle a0 to a1 (visual + collider, 1 m high). */
export function buildRail(S, y, r, a0, a1) {
  const n = Math.max(1, Math.round(Math.abs(a1 - a0) / (TAU / 24)));
  for (let i = 0; i < n; i++) {
    const a = a0 + ((i + 0.5) / n) * (a1 - a0);
    S.polar(a, r, y + 0.5, r * Math.tan(Math.abs(a1 - a0) / n / 2) + 0.03, 0.5, 0.025, COL.brass);
  }
}
