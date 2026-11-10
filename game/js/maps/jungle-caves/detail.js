// Dschungel Höhlen detail (data for world/detail-kit.js): the massifs get moss stones, ferns and bushes at their foot, ferns and tufts
// on the mesa tops, and liana curtains down the cliff faces; forest-floor litter everywhere else. Cave interiors: see interior.js.
import { smoothstep } from '../../core/noise.js';
import { applyDetail, floorLayers } from '../../world/detail-kit.js';
import { MESA_H } from './layout.js';
import { SYSTEMS, caveSd, sdRect } from './terrain.js';

/** Distance outside the nearest massif (0 inside). */
const outside = (x, z) => Math.max(0, Math.min(...SYSTEMS.map((s) => sdRect(x, z, s.r.x0, s.r.x1, s.r.z0, s.r.z1))));
const foot = (x, z) => { const d = outside(x, z); return d > 0 ? 1 - smoothstep(1, 12, d) : 0; };
const top = (x, z) => (outside(x, z) === 0 ? 1 : 0);

const LAYERS = [
  ...floorLayers(1),
  { kind: 'rock', cell: 3.4, p: 0.8, mask: foot, scale: [0.4, 0.78], moss: 1, pd: 2.4 },
  { kind: 'fern', cell: 1.8, p: 0.85, mask: foot, scale: [1.0, 1.7] },
  { kind: 'bush', cell: 2.8, p: 0.95, mask: foot },
  { kind: 'broad', cell: 3.6, p: 0.9, mask: foot },
  { kind: 'fern', cell: 2.4, p: 0.7, mask: top, scale: [0.9, 1.5] },
  { kind: 'tuft', cell: 2.2, p: 0.8, mask: top },
  { kind: 'bush', cell: 3.8, p: 0.8, mask: top },
  { kind: 'rock', cell: 6, p: 0.5, mask: top, scale: [0.3, 0.7], moss: 1 },
];

/** Liana strands down the cliff faces of both massifs (not in the mouth trenches, not on the back ramps). */
function faces(e) {
  const out = [];
  for (const s of SYSTEMS) {
    const r = s.r;
    const rays = (from, to, mk) => { for (let t = from; t <= to; t += 3.4) mk(t + (e.rng() - 0.5) * 1.4); };
    const add = (x0, z0, dx, dz) => {
      const ray = [x0, z0, dx, dz, 5];
      if (caveSd(x0 + dx * 2, z0 + dz * 2) < 2.6) return;                                   // cave mouth / forecourt trench
      const topY = MESA_H - 0.25, bot = Math.max(e.hAt(x0, z0) + 0.3, topY - 7);
      if (topY - bot > 2) out.push({ x: x0, z: z0, top: topY, bot, ray });
    };
    rays(r.x0 + 3, r.x1 - 3, (x) => { add(x, r.z0 - 3.2, 0, 1); add(x, r.z1 + 3.2, 0, -1); });
    const inner = s.dir < 0 ? r.x1 : r.x0, outer = s.dir < 0 ? r.x0 : r.x1;
    rays(r.z0 + 3, r.z1 - 3, (z) => {
      add(inner - s.dir * 3.2, z, s.dir, 0);
      if (Math.abs(z) > 10) add(outer + s.dir * 3.2, z, -s.dir, 0);                        // back ramp |z| < 9 stays free
    });
  }
  return out;
}

export default (env) => applyDetail(env, LAYERS, faces);
