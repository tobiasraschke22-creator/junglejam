// The foundation of the Fernsehturm as a building: lobby (desk, boards, benches), lift housing, two upper floors
// (spiral stairs, gallery ring, window strips), roof deck. S = lit solids (visual + collider), X = exterior group.
import { innerR, LV, HOUSE, COL } from './layout.js';
import { buildHousing, buildSlab, buildStairs, buildRail } from './housing.js';

const TAU = Math.PI * 2;
export const A0 = 1.2217;                       // stairs start (70 degrees, east side, right of the entrance)
const WOOD = { material: 'wood' };

function floorPattern(B) {
  const y = LV.lobby + 0.008, rings = [1.75, 2.65, 3.5, innerR(1) + 0.1], seg = 28;
  const P = (r, k) => [Math.sin((k / seg) * TAU) * r, y, Math.cos((k / seg) * TAU) * r];
  for (let i = 0; i < 3; i++) {
    for (let k = 0; k < seg; k++) {
      const col = (k + i) % 2 ? COL.floorA : COL.floorB;
      B.quadFacing(P(rings[i], k), P(rings[i], k + 1), P(rings[i + 1], k + 1), P(rings[i + 1], k), [0, y + 1, 0], col, y, y);
    }
  }
}

/** Floor-plan board; dir = -1 faces the axis (wall boards), +1 faces away from it (boards on the housing). */
function board(B, a, y, r, w = 0.55, h = 0.5, dir = -1) {
  const sx = Math.sin(a), sz = Math.cos(a), at = (d) => [sx * (r + dir * d), sz * (r + dir * d)];
  const f = at(0), s1 = at(0.02), s2 = at(0.04);
  B.box(f[0], y, f[1], w + 0.04, h + 0.04, 0.02, COL.dark, a);                                    // frame
  B.box(s1[0], y, s1[1], w, h, 0.02, COL.board, a);                                              // plan sheet
  B.box(s2[0], y - 0.05, s2[1], w * 0.62, h * 0.5, 0.01, COL.boardB, a);                         // plan sketch
  B.box(s2[0], y + h * 0.7, s2[1], w * 0.8, 0.05, 0.01, COL.lamp, a);                            // title bar
}

export function lamps(B, y, r, n) {
  for (let k = 0; k < n; k++) B.box(Math.sin((k / n) * TAU) * r, y, Math.cos((k / n) * TAU) * r, 0.32, 0.02, 0.32, COL.lamp, (k / n) * TAU);
}

export function buildLevels(S, B, X) {
  const { lobby, l1, l2 } = LV;
  floorPattern(B);
  buildHousing(S, B, lobby, 15, true);
  // floors: gallery ring around the housing on every level, outer half only where the stairs do not climb
  const all = () => true, h1 = (k) => k < 6, h2 = (k) => k >= 6;
  buildSlab(S, X, l1, 0.3, A0, [{ r0: 1.75, r1: 2.8, keep: all }, { r0: 2.8, r1: 9, keep: h2 }], COL.carpet);
  buildSlab(S, X, l2, 0.3, A0, [{ r0: 1.75, r1: 2.8, keep: all }, { r0: 2.8, r1: 9, keep: h1 }], COL.floorA);
  buildSlab(S, X, 15, 0.6, A0, [{ r0: 1.75, r1: 9, keep: all }], COL.concreteDk);
  buildStairs(S, A0, lobby, l1, 12);
  buildStairs(S, A0 + Math.PI, l1, l2, 12);
  buildRail(S, l1, 2.78, A0, A0 + Math.PI - 0.5236);                                            // stairwell edges (open near the landings)
  buildRail(S, l2, 2.78, A0 + Math.PI, A0 + TAU - 0.5236);

  // lobby furniture
  S.polar(-1.05, 3.05, lobby + 0.5, 0.95, 0.5, 0.34, COL.woodDk, { data: WOOD });               // reception desk
  B.box(Math.sin(-1.05) * 3.05, lobby + 1.03, Math.cos(-1.05) * 3.05, 1.0, 0.03, 0.4, COL.floorA, -1.05);
  B.box(Math.sin(-1.05) * 3.05, lobby + 1.12, Math.cos(-1.05) * 3.05, 0.22, 0.06, 0.12, COL.dark, -1.05);   // terminal
  for (const a of [0.7, -1.9]) S.polar(a, 3.75, lobby + 0.24, 0.75, 0.24, 0.22, COL.seat, { data: WOOD });
  const wr = innerR(2.5) - 0.02;
  for (const a of [-0.5, 0.5, 0.7, -1.9]) board(B, a, a === 0.7 || a === -1.9 ? 1.9 : 2.3, wr);
  lamps(B, LV.s1 - 0.03, 2.3, 8);
  // upper floors: boards on the housing, ceiling lamps, a bench in the gallery
  const hr = HOUSE.aout + 0.03;
  for (const a of [1.2, 2.4, 3.6, 4.8]) {
    board(B, a, l1 + 1.7, hr, 0.45, 0.4, 1);
    board(B, a + 0.6, l2 + 1.7, hr, 0.45, 0.4, 1);
  }
  lamps(B, 9.0 - 0.03, 2.3, 8); lamps(B, 14.4 - 0.03, 2.3, 8);
  S.polar(2.0, 2.4, l1 + 0.22, 0.7, 0.22, 0.2, COL.seat, { data: WOOD });
}
