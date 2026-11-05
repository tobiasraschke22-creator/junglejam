// Gebirge terrain height (analytic): rolling hills, mountain ridges with passes, a wide river valley with a gorge at the dam,
// the dry reservoir bowl, terraces for bases / villages / flags, smoothed roads and a high mountain wall at the map edge.
// gebirgeHeight(x, z) is baked into the 1 m height grid by world/terrain-height.js.
import { fbm2, smoothstep, lerp } from '../../core/noise.js';
import { riverXOf, pathDistIn } from '../paths.js';
import { SIZE, RIVER, BASES, FLAGS, VILLAGES, RIDGES, PASSES, LANES, CROSS_PATHS } from './plan.js';
import { DAM, RESERVOIR as RES } from './dam.js';

const HALF = SIZE / 2;
const ROADS = [...Object.values(LANES), ...CROSS_PATHS];
const RIDGE_PTS = RIDGES.map((r) => [r.pts]);

/** Ground without roads and terraces. fine (0..1) scales the small-scale noise: 0 near roads (smooth grades) and for the terrace heights. */
function core(x, z, fine) {
  let h = 11 + fbm2(x * 0.006, z * 0.006, 4, 211) * 21;
  if (fine) h += (fbm2(x * 0.026 + 5, z * 0.026, 3, 213) * 4.5 + fbm2(x * 0.1, z * 0.1, 2, 215) * 0.5) * fine;

  // ridges (mountain chains) with saddles at the passes
  let ridge = 0;
  for (let i = 0; i < RIDGES.length; i++) {
    const R = RIDGES[i], d = pathDistIn(RIDGE_PTS[i], x, z);
    if (d > R.w) continue;
    const t = Math.pow(1 - smoothstep(0, R.w, d), 1.25);
    const peaks = 0.62 + 0.38 * (1 - Math.abs(fbm2(x * 0.017, z * 0.017, 3, 251)) * 2.2);
    let pass = 1;
    for (const p of PASSES) pass = Math.min(pass, 0.14 + 0.86 * smoothstep(p.r * 0.35, p.r * 1.7, Math.hypot(x - p.x, z - p.z)));
    let v = R.peak * t * Math.max(0.35, peaks) * pass;
    if (fine) v += (fbm2(x * 0.05, z * 0.05, 3, 261) * 8 + fbm2(x * 0.13, z * 0.13, 2, 263) * 2.5) * t * pass * fine;   // crags
    if (v > ridge) ridge = v;
  }
  h += ridge;

  // river valley: wide floor with soft flanks, narrow gorge around the dam
  const rd = Math.abs(x - riverXOf(RIVER, z));
  const gorge = z > RES.cz + 10 && z < DAM.z + 70 ? 1 - smoothstep(6, 34, Math.abs(z - (DAM.z + 8))) : 0;
  const valley = 1.8 + (0.0018 + 0.0105 * gorge) * rd * rd + fbm2(x * 0.05, z * 0.05, 2, 221) * 0.5 * fine;
  h = lerp(h, Math.min(h, valley), 1 - smoothstep(30 - 12 * gorge, 140 - 75 * gorge, rd));

  // reservoir bowl north of the dam
  const ed = Math.hypot((x - RES.cx) / RES.rx, (z - RES.cz) / RES.rz);
  if (ed < 1.1) h = lerp(h, RES.floorY + 5.8 * ed * ed + fbm2(x * 0.06, z * 0.06, 2, 231) * 0.4 * fine, 1 - smoothstep(0.78, 1.1, ed));

  // mountain wall at the map edge
  const e = Math.max(Math.abs(x), Math.abs(z)) + fbm2(x * 0.02, z * 0.02, 3, 273) * 22;   // wobbly edge: no square frame
  h += smoothstep(HALF - 40, HALF - 4, e) * (46 + fbm2(x * 0.03, z * 0.03, 3, 271) * 18);
  return h;
}

/** Terraces: flat pads for bases, villages and flags (height = local ground). */
const PADS = [];
function addPad(x, z, r, ramp, lift = 0) { PADS.push({ x, z, radius: r, rampRadius: r + ramp, height: core(x, z, 0) + lift }); }
for (const k of ['A', 'B']) { addPad(BASES[k].x, BASES[k].z, BASES[k].radius, 16, 0.3); BASES[k].height = PADS[PADS.length - 1].height; }
for (const v of VILLAGES) addPad(v.x, v.z, v.r, 12, 0.2);
for (const f of FLAGS) addPad(f.x, f.z, 7, 9, 0.2);
export const GEB_PADS = PADS;

export function gebirgeHeight(x, z) {
  // roads follow a smooth ground profile: small-scale bumps and crags fade out toward the road (gentle grades, no cuts)
  const pd = pathDistIn(ROADS, x, z);
  let h = core(x, z, smoothstep(4, 26, pd));
  if (pd < 16) {                                             // road bed: blur the ground over 14 m so slopes along the road become grades
    let s = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) s += core(x + i * 14, z + j * 14, 0) * (i === 0 && j === 0 ? 3 : 1);
    h = lerp(h, s / 11 - 0.1, 1 - smoothstep(3, 16, pd));
  }
  for (const p of PADS) {
    const dx = x - p.x, dz = z - p.z;
    if (dx * dx + dz * dz > p.rampRadius * p.rampRadius) continue;
    h = lerp(h, p.height, 1 - smoothstep(p.radius, p.rampRadius, Math.hypot(dx, dz)));
  }
  // river bed (carved after the terraces so no pad can fill the water)
  const rd = Math.abs(x - riverXOf(RIVER, z));
  if (rd < RIVER.halfWidth + RIVER.bankWidth) h = lerp(h, RIVER.bedY, 1 - smoothstep(RIVER.halfWidth, RIVER.halfWidth + RIVER.bankWidth, rd));
  return h > 52 ? 52 + (h - 52) * 0.5 : h;      // soft ceiling: the highest peaks stay below ~70 m
}

/** Ground cover hook (world/terrain.js classify): bare rock high up, trodden earth on village terraces. */
export function gebirgeSurface(x, z, h) {
  const rock = smoothstep(26, 40, h + fbm2(x * 0.09, z * 0.09, 2, 281) * 5);
  let dirt = smoothstep(0.35, 0.7, fbm2(x * 0.045 + 8, z * 0.045 - 2, 3, 291)) * 0.55;   // bare earth patches in the steppe
  for (const v of VILLAGES) dirt = Math.max(dirt, (1 - smoothstep(v.r - 6, v.r + 2, Math.hypot(x - v.x, z - v.z))) * 0.75);
  return { rock, dirt, soil: 0.12 };
}

/** No plants on terraces, base grounds, the dam site and flag spots. */
export function gebirgeNoVeg(x, z) {
  for (const v of VILLAGES) if (Math.hypot(x - v.x, z - v.z) < v.r - 1) return true;
  for (const k of ['A', 'B']) if (Math.hypot(x - BASES[k].x, z - BASES[k].z) < BASES[k].radius + 2) return true;
  return Math.abs(x - DAM.x) < 32 && Math.abs(z - DAM.z) < 8;
}
