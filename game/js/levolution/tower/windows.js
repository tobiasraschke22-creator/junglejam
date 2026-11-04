// Open windows of the tower: the player can walk (or jump) out of them and glide down with the parachute.
// Foundation: every window that has a floor behind it (levels.js) is opened in the collider shell and gets a little
// stair of two ledges to climb onto the sill. Observation sphere: every fourth window ring segment has no glass and a
// low sill. All other windows keep their see-through, solid glass.
import { innerR, LV, ROWS, SEC, HOLES, secPolar, COL } from './layout.js';
import { A0 } from './levels.js';

const TAU = Math.PI * 2;

/** Is there an upper floor (l1: outer half k >= 6, l2: outer half k < 6, see levels.js) behind the sector at angle a? */
function floorAt(a, level) {
  const k = Math.floor((((a - A0) % TAU) + TAU) % TAU / (TAU / 12));
  return level === 1 ? k >= 6 : k < 6;
}

/** Window rows that are open in sector j: [{ row, y0, y1, level }] (row 3 = first floor, rows 5-6 = second floor). */
export function openWindows(j) {
  const out = [], a = secPolar(j);
  if (HOLES.has(j + ',3') && floorAt(a, 1)) out.push({ y0: ROWS[3], y1: ROWS[4], level: 1 });
  if (HOLES.has(j + ',5') && HOLES.has(j + ',6') && floorAt(a, 2)) out.push({ y0: ROWS[5], y1: ROWS[7], level: 2 });
  return out;
}

/** Vertical spans [y0, y1] in sector j whose wall collider is left out. */
export const openSpans = (j) => openWindows(j).map((w) => [w.y0, w.y1]);

/** Ledges inside the wall niche: floor -> +0.4 -> +0.8 (first floor), floor -> +0.4 (second floor); sill steps are <= 0.45 m. */
export function buildWindowSteps(S) {
  for (let j = 0; j < SEC; j++) {
    for (const w of openWindows(j)) {
      const a = secPolar(j), floor = w.level === 1 ? LV.l1 : LV.l2, rin = innerR(w.y0 - 1) + 0.12;   // reaches into the wall
      const tiers = w.level === 1 ? [[0.4, 0.9], [0.8, 0.45]] : [[0.4, 0.5]];
      for (const [h, depth] of tiers) S.polar(a, rin - depth / 2, floor + h / 2, 0.95, h / 2, depth / 2, COL.concreteDk, { data: { material: 'stone' } });
    }
  }
}

/** Observation level: ring segment k of 16 has no glass pane (an exit). */
export const sphereOpen = (k) => k % 4 === 2;
