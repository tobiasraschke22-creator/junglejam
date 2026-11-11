// Frontlinie Nord structures built into the world (world/index.js, before the vegetation): three timber road bridges over the river
// (along x at the BRIDGES z values) and wooden marker posts at the two fords. Same ExtraKit as the Gebirge bridge (2 meshes in all).
import { ExtraKit } from '../../world/extras-kit.js';
import { RIVER, BRIDGES, FORDS } from './plan.js';

const riverX = (z) => RIVER.baseX + RIVER.amp * Math.sin(z / RIVER.period);
const WD = [0.95, 0.82, 0.68], RAIL = [0.85, 0.72, 0.6];

/** Timber bridge: plank deck 6 m wide, solid rails (cover), pylons every 3.6 m, pier cylinders in the water and on the banks, 0.3 m steps. */
function bridge(k, z0) {
  const x0 = riverX(z0), half = RIVER.halfWidth + RIVER.bankWidth + 4;
  const top = Math.max(k.h(x0 - half, z0), k.h(x0 + half, z0)) + 0.3;                 // deck top 0.3 m above the higher bank
  k.box('wood', x0, top - 0.3, z0, half, 0.3, 3.0, 0, { tint: WD });
  for (const s of [-1, 1]) {
    k.box('wood', x0, top + 0.5, z0 + s * 2.85, half, 0.5, 0.12, 0, { tint: RAIL });
    for (let i = -6; i <= 6; i++) k.cyl('wood', x0 + i * 3.6, top, z0 + s * 2.85, top + 1.15, 0.1, { sides: 6, noCol: true });
  }
  for (const px of [-RIVER.halfWidth - 3, 0, RIVER.halfWidth + 3, -half + 2, half - 2]) {
    for (const s of [-1, 1]) k.cyl('stone', x0 + px, k.h(x0 + px, z0) - 1, z0 + s * 2.2, top - 0.58, 0.7, { tint: [0.9, 0.85, 0.75], sides: 8 });
  }
  for (const e of [-1, 1]) {                                                          // step from the deck down to the ground
    const sx = x0 + e * (half + 1.1), ground = k.h(sx, z0), stepTop = top - 0.3;
    if (stepTop > ground + 0.02) k.box('wood', sx, (stepTop + ground - 0.4) / 2, z0, 0.55, (stepTop - ground + 0.4) / 2, 3.0, 0, { tint: WD });
  }
  for (let d = -half; d <= half; d += 6) k.keep(x0 + d, z0, 4);
}

/** Ford marker: two slim wooden posts at each bank edge, 3 m apart along the river (visual only, no collision). */
function ford(k, z0) {
  const x0 = riverX(z0), edge = RIVER.halfWidth + 3;
  for (const e of [-1, 1]) for (const dz of [-4, 4]) {
    const x = x0 + e * edge, z = z0 + dz, y = k.h(x, z);
    k.cyl('wood', x, y - 0.2, z, y + 1.5, 0.12, { sides: 6, noCol: true, tint: WD });
    k.keep(x, z, 2.5);
  }
}

export function buildExtras(ctx, mats) {
  const k = new ExtraKit(ctx, mats);
  for (const b of BRIDGES) bridge(k, b.z);
  for (const f of FORDS) ford(k, f.z);
  return k.finish();
}
