// Havelheide settlement areas (Bauplan 19 E6 b): every place that houses, landmarks or structures stand on. Pure data (no terrain import),
// so the vegetation (E6 a: forest.js / veg.js) can keep these areas free: `inSettlement(x, z, margin)` is true inside any of them.
// Circles { id, kind, x, z, r }: r = the built-over radius (the terrain pad around it is flat to r and blends out beyond).
// kind: village | site | apron | turbine | pylon | conveyor | lock. `park: true` = a green (manor park, village green) where
// trees MAY be planted by the vegetation (lindens / birches), the rest is cleared.
import { VILLAGES, SITES, APRON, TURBINES, CONVEYOR, POWER_LINE } from './sites.js';

export const AREAS = [];
const add = (id, kind, x, z, r, extra = {}) => AREAS.push({ id, kind, x, z, r, ...extra });

for (const v of VILLAGES) add(v.id, 'village', v.x, v.z, v.r + 3);
for (const [id, s] of Object.entries(SITES)) {
  if (!s.pad || APRON.some((a) => a.id === id)) continue;
  add(id, id === 'schleuse' ? 'lock' : 'site', s.x, s.z, s.pad[0] + 3, id === 'gutshof' ? { park: true } : {});
}
for (const a of APRON) add(a.id, 'apron', a.x, a.z, a.kind === 'tower' ? 17 : 27);
TURBINES.forEach(([x, z], i) => add('wind' + i, 'turbine', x, z, 12));
/** High-voltage pylons about every 170 m along POWER_LINE ([x, z] list, in line order; hv-power.js draws them). */
export const PYLONS = [];
for (let i = 0; i < POWER_LINE.length - 1; i++) {
  const [ax, az] = POWER_LINE[i], [bx, bz] = POWER_LINE[i + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 170));
  for (let k = i === 0 ? 0 : 1; k <= n; k++) {
    const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n;
    PYLONS.push([x, z]); add(`pylon${i}-${k}`, 'pylon', x, z, 6);
  }
}
for (const u of [0, 0.25, 0.5, 0.75, 1]) add('conv' + u, 'conveyor', CONVEYOR.from[0] + (CONVEYOR.to[0] - CONVEYOR.from[0]) * u, CONVEYOR.from[1] + (CONVEYOR.to[1] - CONVEYOR.from[1]) * u, 9);

/** First area containing (x, z) (grown by `margin` m), or null. */
export function settlementAt(x, z, margin = 0) {
  for (const a of AREAS) { const r = a.r + margin; if ((x - a.x) * (x - a.x) + (z - a.z) * (z - a.z) < r * r) return a; }
  return null;
}
export const inSettlement = (x, z, margin = 0) => settlementAt(x, z, margin) !== null;
