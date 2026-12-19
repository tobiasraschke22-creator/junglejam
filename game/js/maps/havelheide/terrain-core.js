// Havelheide ground without pads and water beds (Bauplan 19 E5): rolling lowland with uplands, six hills, the Endmoraene, the plains around
// the airfields, the Havel valley and the canal valley, lakes, the Endmoraenen gorge and the plateau of the open-cast pit. Analytic, baked in a
// 6 m lattice by terrain.js. Water is at MAP.waterLevel = -1.2 everywhere, so all water lies in the low parts (valleys, kettle holes).
import { fbm2, smoothstep, lerp } from '../../core/noise.js';
import { nearestOn, ellipseE } from './geo.js';
import { HALF, riverX, CANAL, LAKES, GORGE, gorgeFloor, PEAKS, MORAINE, PIT, AIRFIELD_DEFS } from './plan.js';

/** Runway frames with sin/cos for the plain mask. */
export const FIELDS = AIRFIELD_DEFS.map((f) => ({ ...f, c: Math.cos(f.yaw), s: Math.sin(f.yaw) }));
const _n = { d: 0, x: 0, z: 0, t: 0, i: 0 };
/** Soft cap: h is cut down to v, but smoothly (never below v): the excess over v shrinks with smoothstep over k metres. */
const cap = (h, v, k) => { const ex = h - v; return ex <= 0 ? h : h - ex * smoothstep(0, k, ex); };

/** Distance from (x, z) to the nearest airfield strip rectangle. */
function stripDist(x, z) {
  let best = 1e9;
  for (const F of FIELDS) {
    const dx = x - F.x, dz = z - F.z, a = -(dx * F.s + dz * F.c), b = dx * F.c - dz * F.s;
    best = Math.min(best, Math.hypot(Math.max(0, Math.abs(a) - F.len / 2), Math.max(0, Math.abs(b) - F.width / 2)));
  }
  return best;
}

export function core(x, z, fine) {
  let h = 11 + fbm2(x * 0.0017 + 3, z * 0.0017 - 9, 3, 801) * 4.5;
  const rid = 1 - Math.abs(fbm2(x * 0.0013 + 21, z * 0.0013 - 14, 3, 871));                       // crest lines (ridged noise)
  h += smoothstep(-0.08, 0.55, fbm2(x * 0.0008 + 11, z * 0.0008 + 2, 3, 811)) * (14 + 34 * rid * rid * rid);   // uplands with ridges
  for (const P of PEAKS) { const d2 = ((x - P.x) ** 2 + (z - P.z) ** 2) / (P.r * P.r); if (d2 < 9) h += P.a * Math.exp(-d2 * 1.6); }
  const mz = MORAINE.z0 + 50 * Math.sin(x / 250), md = Math.abs(z - mz);                           // Endmoraenenwall
  if (md < MORAINE.w) h += MORAINE.a * (0.8 + 0.4 * fbm2(x * 0.004, z * 0.004, 2, 841)) * smoothstep(MORAINE.w, 0, md) * smoothstep(MORAINE.x0, MORAINE.x0 + 300, x) * (1 - smoothstep(MORAINE.x1 - 300, MORAINE.x1, x));
  if (fine) h += (fbm2(x * 0.006, z * 0.006, 3, 821) * 3.2 + fbm2(x * 0.03, z * 0.03, 2, 823) * 0.5) * fine;
  const pw = 1 - smoothstep(60, 360, stripDist(x, z));                                             // plains around the airfields
  if (pw > 0) h = lerp(h, 13 + fbm2(x * 0.002, z * 0.002, 2, 851) * 1.4, pw);
  const pe = ellipseE(PIT, x, z);                                                                  // plateau that holds the pit
  if (pe < 2.4) h = lerp(h, PIT.rim + fbm2(x * 0.01, z * 0.01, 2, 861) * 2, 1 - smoothstep(1.25, 2.3, pe));
  const rd = Math.abs(x - riverX(z));                                                              // river valley
  if (rd < 330) h = cap(h, 2.5 + 0.002 * Math.max(0, rd - 25) ** 2, 20);
  if (x > -40 && x < 1100 && z > -700 && z < -330) {                                               // canal valley
    const n = nearestOn(CANAL.line, CANAL.cum, x, z, _n);
    if (n.d < 300) h = cap(h, 2.8 + 0.0022 * Math.max(0, n.d - 14) ** 2, 20);
  }
  for (const L of LAKES) {                                                                         // lakes: shelving banks, 2.8 m deep
    if (Math.abs(x - L.x) > 3.4 * L.rx + 40 || Math.abs(z - L.z) > 3.4 * L.ry + 40) continue;
    const e = ellipseE(L, x, z);
    if (e > 3.2) continue;
    const shore = e < 1 ? -1.2 - 2.8 * (1 - e * e) : -1.2 + 1.1 * (e - 1);
    h = lerp(h, Math.min(h, shore), 1 - smoothstep(1.4, 3.2, e));
  }
  if (x > -950 && x < 150 && z > -1420 && z < -850) {                                              // Endmoraenen gorge
    const n = nearestOn(GORGE.line, GORGE.cum, x, z, _n);
    const dc = Math.hypot(n.x - GORGE.crossing.x, n.z - GORGE.crossing.z), land = 1 - smoothstep(12, 48, dc);   // crossing = natural land bridge
    if (n.d < 260 && land < 1) {
      const cd = n.d + fbm2(x * 0.05, z * 0.05, 2, 833) * 5, wall = gorgeFloor(n.t) + Math.max(0, cd - GORGE.halfFloor) * GORGE.slope;
      h = lerp(cap(h, wall, 10), h, land);
    }
  }
  const e = Math.max(Math.abs(x), Math.abs(z)) + fbm2(x * 0.01, z * 0.01, 2, 931) * 20;
  return h + smoothstep(HALF - 70, HALF - 6, e) * 45;                                              // rim
}

/** Open-cast pit: six terraces (flat ~55 % of each ring, risers ~25 degrees), lake floor at PIT.floor. Applied analytically after the lattice. */
export function pitAt(h, x, z) {
  const pd = ellipseE(PIT, x, z);
  if (pd >= 1.3) return h;
  let ph;
  if (pd >= 1) ph = PIT.rim;
  else {
    const u = Math.min(1, (1 - pd) / (1 - PIT.floorFrac)) * PIT.steps, k = Math.floor(u), f = u - k;
    const step = Math.min(PIT.steps, k + smoothstep(0.55, 1, f));
    ph = PIT.rim - (PIT.rim - PIT.floor) * step / PIT.steps;
  }
  return pd < 1 ? ph : lerp(ph, h, smoothstep(1, 1.3, pd));
}
