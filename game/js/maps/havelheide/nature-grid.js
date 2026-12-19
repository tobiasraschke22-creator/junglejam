// Havelheide nature, part 1 (Bauplan 19 E6a): fast distance lookups for the forest / field model. The streamed forest asks "how far is the
// nearest road?" for thousands of spots per tile, so the polyline distance is baked once into a 6 m raster (distance is 1-Lipschitz: the
// bilinear lookup is off by at most ~3 m). Also: distance to the power line / conveyor strips and a cheap pad / site clearance factor.
import { smoothstep } from '../../core/noise.js';
import { pathDistIn } from '../paths.js';
import { SIZE, HALF } from './plan.js';
import { ROADS, RAILS, TRAILS } from './roads.js';
import { POWER_LINE, CONVEYOR } from './sites.js';
import { AREAS } from './settlements.js';
import { HAVEL_PADS } from './terrain.js';

const CELL = 6, N = Math.round(SIZE / CELL) + 1;
const POWER = [POWER_LINE], BELT = [[CONVEYOR.from, CONVEYOR.to]];
let roadD = null, clearD = null;

function bake() {
  roadD = new Float32Array(N * N); clearD = new Float32Array(N * N);
  const stripes = [...TRAILS, ...POWER, ...BELT];
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = i * CELL - HALF, z = j * CELL - HALF;
      const r = pathDistIn(ROADS, x, z), t = pathDistIn(RAILS, x, z) - 3, s = pathDistIn(stripes, x, z) - 2;
      roadD[j * N + i] = r; clearD[j * N + i] = Math.min(r, t, s);
    }
  }
}

function look(a, x, z) {
  const fx = Math.min(N - 1.001, Math.max(0, (x + HALF) / CELL)), fz = Math.min(N - 1.001, Math.max(0, (z + HALF) / CELL));
  const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j, o = j * N + i;
  return (a[o] * (1 - tx) + a[o + 1] * tx) * (1 - tz) + (a[o + N] * (1 - tx) + a[o + N + 1] * tx) * tz;
}
/** Distance to the nearest road / lane / cross road (m). */
export const roadDist = (x, z) => look(roadD || (bake(), roadD), x, z);
/** Distance to the nearest road, track bed (rails minus 3 m), fire break, power-line or conveyor strip (m): plants keep >= 6 m from this. */
export const clearDist = (x, z) => look(clearD || (bake(), clearD), x, z);

/**
 * Open ground around everything built: 0 = built / levelled area, 1 = free. Pads (bases, flags, villages, sites) and the settlement areas of
 * part (b) (settlements.js: villages, manor, station, barracks, apron buildings, wind turbines, pylons, conveyor) keep `margin` m (villages,
 * sites, aprons) or 6 m (turbines, pylons, conveyor) free of plants; runways get a wide safety apron.
 */
export function openness(x, z, margin, airfields) {
  let k = 1;
  for (const p of HAVEL_PADS) {
    const d2 = (x - p.x) ** 2 + (z - p.z) ** 2, r = p.radius + margin;
    if (d2 < (r + 30) * (r + 30)) k = Math.min(k, smoothstep(r - 6, r + 30, Math.sqrt(d2)));
  }
  for (const a of AREAS) {
    const r = a.r + (a.kind === 'turbine' || a.kind === 'pylon' || a.kind === 'conveyor' ? 6 : margin), d2 = (x - a.x) ** 2 + (z - a.z) ** 2;
    if (d2 < (r + 24) * (r + 24)) k = Math.min(k, smoothstep(r - 4, r + 22, Math.sqrt(d2)));
  }
  for (const F of airfields) {
    const dx = x - F.x, dz = z - F.z, a = -(dx * Math.sin(F.yaw) + dz * Math.cos(F.yaw)), b = dx * Math.cos(F.yaw) - dz * Math.sin(F.yaw);
    k = Math.min(k, smoothstep(0, 40, Math.hypot(Math.max(0, Math.abs(a) - F.len / 2), Math.max(0, Math.abs(b) - F.width / 2)) - 8));
  }
  return k;
}
