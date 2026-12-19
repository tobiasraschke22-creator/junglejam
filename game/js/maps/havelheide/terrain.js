// Havelheide terrain (Bauplan 19 E5): terrain-core.js baked into a 6 m lattice (Catmull-Rom lookup, the 2 m grid bake takes ~1-2 s), then the
// open-cast pit, flat pads (bases, flags, villages, sites), the levelled runways and the water beds (river, canal) with shallow crossings.
import { smoothstep, lerp } from '../../core/noise.js';
import { pathDistIn } from '../paths.js';
import { flatLevel, levelAirfields, airfieldNoVeg } from '../airfield.js';
import { nearestOn } from './geo.js';
import { SIZE, HALF, RIVER, riverX, CANAL, BASES, FLAGS, CROSSINGS, AIRFIELD_DEFS, PIT } from './plan.js';
import { ROADS, RAILS } from './roads.js';
import { VILLAGES, SITES } from './sites.js';
import { core, pitAt } from './terrain-core.js';
import { ellipseE } from './geo.js';

export const AIRFIELDS = AIRFIELD_DEFS.map((f) => ({ ...f }));
const GRADE_LINES = [...ROADS, ...RAILS];

function roadGround(x, z) {
  const pd = pathDistIn(GRADE_LINES, x, z);
  let h = core(x, z, smoothstep(4, 30, pd));
  if (pd < 16) {                                                         // road bed: blurred ground, slopes become grades
    let s = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) s += core(x + i * 14, z + j * 14, 0) * (i === 0 && j === 0 ? 3 : 1);
    h = lerp(h, s / 11 - 0.1, 1 - smoothstep(3, 16, pd));
  }
  return h;
}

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
/** Pad height = mean of the lattice-free ground over the pad disc (centre + two rings), so a pad on a slope cuts and fills evenly. */
function padLevel(x, z, r) {
  let s = core(x, z, 0), n = 1;
  for (let k = 0; k < 8; k++) for (const f of [0.5, 1]) { const a = k * Math.PI / 4 + f; s += pitAt(core(x + Math.cos(a) * r * f, z + Math.sin(a) * r * f, 0), x + Math.cos(a) * r * f, z + Math.sin(a) * r * f); n++; }
  return s / n;
}
const addPad = (x, z, r, ramp, lift = 0) => { const p = { x, z, radius: r, rampRadius: r + ramp, height: padLevel(x, z, r) + lift }; PADS.push(p); return p.height; };
for (const k of ['A', 'B']) BASES[k].height = addPad(BASES[k].x, BASES[k].z, BASES[k].radius, 24, 0.3);
for (const f of FLAGS) addPad(f.x, f.z, 8, 34, 0.2);
for (const v of VILLAGES) addPad(v.x, v.z, v.r, 40, 0.2);
for (const s of Object.values(SITES)) if (s.pad) addPad(s.x, s.z, s.pad[0], s.pad[1], 0.2);
export const HAVEL_PADS = PADS;
for (const F of AIRFIELDS) F.height = flatLevel(F, (x, z) => core(x, z, 0));

const RIVER_X = CROSSINGS.filter((c) => c.over === 'river'), CANAL_X = CROSSINGS.filter((c) => c.over === 'canal');
/** Bed height at (x, z) for a water body: `bed` carved, raised to the crossing bed near its crossings. */
function bedAt(bed, list, x, z) {
  let w = 0, cb = bed;
  for (const c of list) {
    const d = Math.hypot(x - c.x, z - c.z);
    if (d > 36) continue;
    const k = 1 - smoothstep(14, 36, d);
    if (k > w) { w = k; cb = c.bed; }
  }
  return lerp(bed, cb, w);
}
const _c = {};

export function havelHeight(x, z) {
  let h = pitAt(ground(x, z), x, z);
  for (const p of PADS) {
    const dx = x - p.x, dz = z - p.z;
    if (dx * dx + dz * dz > p.rampRadius * p.rampRadius) continue;
    h = lerp(h, p.height, 1 - smoothstep(p.radius, p.rampRadius, Math.hypot(dx, dz)));
  }
  h = levelAirfields(h, x, z, AIRFIELDS);
  const rd = Math.abs(x - riverX(z)), rw = RIVER.halfWidth + RIVER.bankWidth;
  if (rd < rw) h = lerp(h, bedAt(RIVER.bedY, RIVER_X, x, z), 1 - smoothstep(RIVER.halfWidth, rw, rd));
  if (x > -30 && x < 1040 && z > -640 && z < -360) {
    // bank widens near a canal bridge so that vehicles (jeep: normal.y >= 0.84) can use the approach
    let kc = 0;
    for (const c of CANAL_X) kc = Math.max(kc, 1 - smoothstep(40, 90, Math.hypot(x - c.x, z - c.z)));
    const n = nearestOn(CANAL.line, CANAL.cum, x, z, _c), cw = CANAL.halfWidth + CANAL.bankWidth + 14 * kc;
    if (n.d < cw) h = lerp(h, bedAt(CANAL.bedY, CANAL_X, x, z), 1 - smoothstep(CANAL.halfWidth, cw, n.d));
  }
  return h;
}

/** No plants on pads, runways, the pit, the canal bank and flag spots. */
export function havelNoVeg(x, z) {
  for (const p of PADS) if ((x - p.x) ** 2 + (z - p.z) ** 2 < (p.radius + 1) ** 2) return true;
  if (airfieldNoVeg(AIRFIELDS, x, z)) return true;
  return ellipseE(PIT, x, z) < 1.05;
}
