// Frontlinie Nord terrain height (analytic, baked into the 1 m grid by world/terrain-height.js): gently rolling farmland in the west,
// flat town ground in the east, forest hills, a wide river valley with fords, mountains along the north and south edge and a rim wall.
import { fbm2, smoothstep, lerp } from '../../core/noise.js';
import { riverXOf, pathDistIn } from '../paths.js';
import { SIZE, RIVER, FORD_Y, BASES, FLAGS, HELI_PADS, LANES, CROSS_PATHS } from './plan.js';
import { townMask, forestMask, mountainMask, fordWeight, HALF } from './zones.js';

const ROADS = [...Object.values(LANES), ...CROSS_PATHS];

/** Ground without roads, terraces and river bed. fine (0..1) scales the small-scale noise (0 near roads and for terrace heights). */
function core(x, z, fine) {
  const town = townMask(x, z), forest = forestMask(x, z), mtn = mountainMask(x, z);
  let h = 9 + fbm2(x * 0.004 + 3, z * 0.004, 3, 411) * 4;
  const rough = lerp(lerp(3.2, 0.9, town), 6, forest);
  if (fine) h += (fbm2(x * 0.012, z * 0.012, 3, 413) * rough + fbm2(x * 0.05, z * 0.05, 2, 415) * 0.35 * (1 - town)) * fine;
  h += forest * (5 + (fbm2(x * 0.009 - 4, z * 0.009, 3, 417) * 0.5 + 0.5) * 14);   // forest hills

  // river valley: wide floor with soft flanks, farmland slopes down to it
  const rd = Math.abs(x - riverXOf(RIVER, z));
  const valley = 1.9 + 0.0016 * rd * rd + fbm2(x * 0.05, z * 0.05, 2, 421) * 0.4 * fine;
  h = lerp(h, Math.min(h, valley), 1 - smoothstep(30, 120, rd));

  // mountains along the north / south edge and the rim
  const peaks = 0.55 + 0.45 * (1 - Math.abs(fbm2(x * 0.011, z * 0.011, 3, 431)) * 2);
  h += mtn * (20 + 36 * peaks) + (fine ? mtn * fbm2(x * 0.05, z * 0.05, 3, 433) * 7 * fine : 0);
  const e = Math.max(Math.abs(x), Math.abs(z)) + fbm2(x * 0.02, z * 0.02, 3, 273) * 18;   // wobbly edge: no square frame
  h += smoothstep(HALF - 36, HALF - 4, e) * (30 + fbm2(x * 0.03, z * 0.03, 3, 271) * 12);
  return h;
}

/** Terraces: flat pads for bases, posts and helicopter pads (height = local ground). */
const PADS = [];
function addPad(x, z, r, ramp, lift = 0) { PADS.push({ x, z, radius: r, rampRadius: r + ramp, height: core(x, z, 0) + lift }); }
for (const k of ['A', 'B']) { addPad(BASES[k].x, BASES[k].z, BASES[k].radius, 18, 0.3); BASES[k].height = PADS[PADS.length - 1].height; }
for (const f of FLAGS) addPad(f.x, f.z, 9, 10, 0.2);
for (const p of HELI_PADS) addPad(p.x, p.z, 9, 8, 0.2);
export const FN_PADS = PADS;

/** Ground with roads (no pads, no river bed). Expensive, so it is sampled once on a 3 m lattice and interpolated (see ground()). */
function roadGround(x, z) {
  // roads follow a smooth ground profile: bumps fade out toward the road (gentle grades, no cuts)
  const pd = pathDistIn(ROADS, x, z);
  let h = core(x, z, smoothstep(4, 26, pd));
  if (pd < 14) {                                              // road bed: blur the ground over 12 m so slopes along the road become grades
    let s = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) s += core(x + i * 12, z + j * 12, 0) * (i === 0 && j === 0 ? 3 : 1);
    h = lerp(h, s / 11 - 0.1, 1 - smoothstep(3, 14, pd));
  }
  return h;
}

// lattice cache: (size / LAT + 1)^2 samples of roadGround, bicubic (Catmull-Rom) lookup -> the 1 m grid bake costs ~0.1 s instead of ~5 s
const LAT = 3, LN = SIZE / LAT + 3;
let lattice = null;
function ground(x, z) {
  if (!lattice) {
    lattice = new Float32Array(LN * LN);
    for (let j = 0; j < LN; j++) for (let i = 0; i < LN; i++) lattice[j * LN + i] = roadGround((i - 1) * LAT - HALF, (j - 1) * LAT - HALF);
  }
  const fx = (x + HALF) / LAT + 1, fz = (z + HALF) / LAT + 1;
  const i0 = Math.max(1, Math.min(LN - 3, Math.floor(fx))), j0 = Math.max(1, Math.min(LN - 3, Math.floor(fz)));
  const tx = Math.max(0, Math.min(1, fx - i0)), tz = Math.max(0, Math.min(1, fz - j0));
  const w = (t) => [(-t * t * t + 2 * t * t - t) / 2, (3 * t * t * t - 5 * t * t + 2) / 2, (-3 * t * t * t + 4 * t * t + t) / 2, (t * t * t - t * t) / 2];
  const wx = w(tx), wz = w(tz);
  let h = 0;
  for (let b = 0; b < 4; b++) {
    const row = (j0 - 1 + b) * LN + i0 - 1;
    h += wz[b] * (wx[0] * lattice[row] + wx[1] * lattice[row + 1] + wx[2] * lattice[row + 2] + wx[3] * lattice[row + 3]);
  }
  return h;
}

export function frontlineNordHeight(x, z) {
  let h = ground(x, z);
  for (const p of PADS) {
    const dx = x - p.x, dz = z - p.z;
    if (dx * dx + dz * dz > p.rampRadius * p.rampRadius) continue;
    h = lerp(h, p.height, 1 - smoothstep(p.radius, p.rampRadius, Math.hypot(dx, dz)));
  }
  // river bed (carved after the terraces so no pad can fill the water); the bed rises to FORD_Y at the fords
  const rd = Math.abs(x - riverXOf(RIVER, z));
  if (rd < RIVER.halfWidth + RIVER.bankWidth) {
    const bed = lerp(RIVER.bedY, FORD_Y, fordWeight(z));
    h = lerp(h, bed, 1 - smoothstep(RIVER.halfWidth, RIVER.halfWidth + RIVER.bankWidth, rd));
  }
  return h > 62 ? 62 + (h - 62) * 0.5 : h;      // soft ceiling
}

/** No plants on terraces, base grounds, post and heli pads. */
export function frontlineNordNoVeg(x, z) {
  for (const p of PADS) if (Math.hypot(x - p.x, z - p.z) < p.radius + 1) return true;
  return false;
}
export { SIZE };
