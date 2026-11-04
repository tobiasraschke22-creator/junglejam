// The lift shaft above the foundation (y 15..63): inner concrete skin (so the shaft is not see-through from inside),
// light strips, and hollow collider rings that replace the solid shaft cylinder (the cabin rides through them).
import { radiusAt } from '../tower-geo.js';
import { innerR, SEC, COL } from './layout.js';

const TAU = Math.PI * 2;
const YS = [15, 27.5, 40, 50.75, 61.5, 63];

export function buildShaftSkin(B, U) {
  const P = (j, y) => { const r = innerR(y), a = (j / SEC) * TAU; return [r * Math.cos(a), y, r * Math.sin(a)]; };
  for (let i = 0; i < YS.length - 1; i++) {
    for (let j = 0; j < SEC; j++) {
      B.quadFacing(P(j, YS[i]), P(j + 1, YS[i]), P(j + 1, YS[i + 1]), P(j, YS[i + 1]), [0, (YS[i] + YS[i + 1]) / 2, 0],
        j % 2 ? COL.concrete : COL.concreteDk, 15, 63);
    }
  }
  // lamp strips on four sides every 6 m: they streak past the cabin window
  for (let y = 18; y < 61; y += 6) {
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + 0.4, r = innerR(y) - 0.06;
      U.box(Math.sin(a) * r, y, Math.cos(a) * r, 0.08, 0.5, 0.03, COL.lamp, a);
    }
  }
}

/** Hollow rings (12 boxes each, 8 m high) – the cabin and its passenger move inside, bullets / shells still hit them. */
export function buildShaftSolids(S, wallData) {
  const SUBS = [15, 23, 31, 39, 47, 55, 63], N = 12, tn = Math.tan(Math.PI / N);
  for (let k = 0; k < SUBS.length - 1; k++) {
    const y0 = SUBS[k], y1 = SUBS[k + 1];
    const rOut = Math.max(radiusAt(y0), radiusAt(y1)) + 0.05;
    const rIn = Math.min(innerR(y0), innerR(y1), y0 < 61.5 && y1 > 61.5 ? innerR(61.5) : 99);
    for (let j = 0; j < N; j++) {
      S.polar((j / N) * TAU, (rIn + rOut) / 2, (y0 + y1) / 2, rOut * tn + 0.03, (y1 - y0) / 2, (rOut - rIn) / 2, null, { vis: false, data: wallData });
    }
  }
}
