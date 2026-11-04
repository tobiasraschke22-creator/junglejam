// Open windows of the tower: the player can walk (or jump) out of them and glide down with the parachute.
// Foundation: windows that can be reached from a floor or from the stairs (levels.js) are opened in the collider shell
// and get a ledge up to the sill. Observation sphere: every fourth window ring segment has no glass and a
// low sill. All other windows keep their see-through, solid glass.
import { innerR, LV, ROWS, SEC, HOLES, secPolar, COL } from './layout.js';
import { A0 } from './levels.js';

const TAU = Math.PI * 2;

const RISE = (LV.l2 - LV.l1) / 12;                // second stair flight (levels.js): 12 steps of 15 degrees from A0 + PI

/** Top of the second-flight stair step next to angle a, or 0 if the stairs are not there. */
function stairTop(a) {
  const d = ((((a - A0 - Math.PI) % TAU) + TAU) % TAU);
  return d < Math.PI ? LV.l1 + (Math.floor(d / (TAU / 24)) + 1) * RISE : 0;
}

/** Window rows that are open in sector j: [{ y0, y1, level, top }].
 *  Level 1 (row 3, sill 6.0): only where a stair step reaches the sill (landing block from the stairs to the sill).
 *  Level 2 (rows 5-6, sill 10.0): wherever the outer floor half of l2 (wedges k < 6) lies behind the window. */
export function openWindows(j) {
  const out = [], a = secPolar(j);
  const top = stairTop(a);
  if (HOLES.has(j + ',3') && top >= ROWS[3] - 0.4 && top <= ROWS[3] + 0.05) out.push({ y0: ROWS[3], y1: ROWS[4], level: 1, top });
  const k = Math.floor((((a - A0) % TAU) + TAU) % TAU / (TAU / 12));
  if (HOLES.has(j + ',5') && HOLES.has(j + ',6') && k < 6) out.push({ y0: ROWS[5], y1: ROWS[7], level: 2, top: LV.l2 + 0.4 });
  return out;
}

/** Vertical spans [y0, y1] in sector j whose wall collider is left out. */
export const openSpans = (j) => openWindows(j).map((w) => [w.y0, w.y1]);

/** Ledge inside the wall niche up to the sill: level 1 = landing block flush with the stair step (r 3.5 .. wall),
 *  level 2 = one 0.4 m step (the sill is then 0.3 m higher; both within the 0.45 m step height). */
export function buildWindowSteps(S) {
  for (let j = 0; j < SEC; j++) {
    for (const w of openWindows(j)) {
      const a = secPolar(j), floor = w.level === 1 ? LV.l1 : LV.l2, rin = innerR(w.y0 - 1) + 0.12, r0 = w.level === 1 ? 3.5 : rin - 0.5;
      S.polar(a, (r0 + rin) / 2, (floor + w.top) / 2, 0.85, (w.top - floor) / 2, (rin - r0) / 2, COL.concreteDk, { data: { material: 'stone' } });
    }
  }
}

/** Observation level: ring segment k of 16 has no glass pane (an exit). */
export const sphereOpen = (k) => k % 4 === 2;
