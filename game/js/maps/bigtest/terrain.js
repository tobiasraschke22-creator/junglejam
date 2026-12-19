// bigtest terrain (analytic, baked into the 2 m grid): wide hills, two north-south ridges (~120-180 m) with passes where the roads cross,
// a river valley in the middle with fords at the road crossings, flat pads for bases, flags and the two villages, a rim at the edge.
import { fbm2, smoothstep, lerp } from '../../core/noise.js';
import { pathDistIn } from '../paths.js';
import { SIZE, HALF, RIVER, FORD_Y, riverX, BASES, FLAGS, VILLAGES, RIDGES, ROADS, FORDS } from './plan.js';

/** Ground without pads and river bed. fine (0..1) scales the small noise, pd = distance to the nearest road (passes). */
function core(x, z, fine, pd) {
  let h = 26 + fbm2(x * 0.0011 + 5, z * 0.0011, 4, 911) * 46;
  if (fine) h += (fbm2(x * 0.006, z * 0.006, 3, 913) * 7 + fbm2(x * 0.03, z * 0.03, 2, 915) * 0.6) * fine;
  const pass = 1 - 0.78 * (1 - smoothstep(30, 170, pd));
  for (let i = 0; i < RIDGES.length; i++) {
    const R = RIDGES[i], d = Math.abs(x - R.cx - 70 * Math.sin(z / 260 + i));
    if (d > R.width) continue;
    const peaks = 0.75 + 0.45 * (fbm2(x * 0.004, z * 0.004, 3, 921 + i) * 0.5 + 0.5);
    h += R.height * peaks * pass * smoothstep(R.width, 0, d);
  }
  const rd = Math.abs(x - riverX(z));                     // river valley: floor 2 m, flanks rise with the distance
  const valley = 2 + 0.0007 * rd * rd;
  h = lerp(h, Math.min(h, valley), 1 - smoothstep(60, 340, rd));
  if (rd > 60 && h < 1.5) h = 1.5;                        // no stray lakes outside the valley
  const e = Math.max(Math.abs(x), Math.abs(z)) + fbm2(x * 0.01, z * 0.01, 2, 931) * 20;
  return h + smoothstep(HALF - 70, HALF - 6, e) * 45;    // rim
}

function roadGround(x, z) {
  const pd = pathDistIn(ROADS, x, z);
  let h = core(x, z, smoothstep(4, 30, pd), pd);
  if (pd < 16) {                                          // road bed: blurred ground so slopes become grades
    let s = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) s += core(x + i * 14, z + j * 14, 0, pd) * (i === 0 && j === 0 ? 3 : 1);
    h = lerp(h, s / 11 - 0.1, 1 - smoothstep(3, 16, pd));
  }
  return h;
}

// lattice cache (6 m, Catmull-Rom lookup): the 2 m bake costs ~1 s instead of ~20 s
const LAT = 6, LN = SIZE / LAT + 3;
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

const PADS = [];
const addPad = (x, z, r, ramp, lift = 0) => { PADS.push({ x, z, radius: r, rampRadius: r + ramp, height: core(x, z, 0, 999) + lift }); return PADS[PADS.length - 1].height; };
for (const k of ['A', 'B']) BASES[k].height = addPad(BASES[k].x, BASES[k].z, BASES[k].radius, 24, 0.3);
for (const f of FLAGS) addPad(f.x, f.z, 10, 12, 0.2);
for (const v of VILLAGES) addPad(v.x, v.z, v.r, 30, 0.2);
export const BIGTEST_PADS = PADS;

const fordWeight = (x, z) => { let w = 0; for (const f of FORDS) w = Math.max(w, 1 - smoothstep(18, 40, Math.hypot(x - f.x, z - f.z))); return w; };

export function bigtestHeight(x, z) {
  let h = ground(x, z);
  for (const p of PADS) {
    const dx = x - p.x, dz = z - p.z;
    if (dx * dx + dz * dz > p.rampRadius * p.rampRadius) continue;
    h = lerp(h, p.height, 1 - smoothstep(p.radius, p.rampRadius, Math.hypot(dx, dz)));
  }
  const rd = Math.abs(x - riverX(z));                     // river bed after the pads; shallow at the fords
  if (rd < RIVER.halfWidth + RIVER.bankWidth) h = lerp(h, lerp(RIVER.bedY, FORD_Y, fordWeight(x, z)), 1 - smoothstep(RIVER.halfWidth, RIVER.halfWidth + RIVER.bankWidth, rd));
  return h;
}

export const bigtestNoVeg = (x, z) => PADS.some((p) => Math.hypot(x - p.x, z - p.z) < p.radius + 1);
