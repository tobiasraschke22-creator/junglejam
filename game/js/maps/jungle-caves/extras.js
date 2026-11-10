// Dschungel Höhlen structures: the stone roof of every cave room (one slab per room, from the room's ceiling height up to the mesa top,
// static box collider + mesh with a visible dark underside) and the portal blocks at the mouths. Nothing destructible here.
import { ExtraKit } from '../../world/extras-kit.js';
import { G0, MESA_H, ROOF_Y } from './layout.js';
import { SYSTEMS, caveSd } from './terrain.js';
import { buildInterior } from './interior.js';

const SIDE = 0.8;                                          // slabs reach this far into the cave walls (seals the gap to the terrain)

/**
 * Invisible walls just outside the mesa edge (the capsule physics creeps up any slope below ~6 m/m, a 6.5 m cliff is not enough).
 * Open: the cave mouths and the back ramp (|z| < 7.5 on the outer side).
 */
function cliffWalls(k, s) {
  const r = s.r, off = 0.5, lo = G0 - 1.5, top = MESA_H + 0.2, cy = (lo + top) / 2, hy = (top - lo) / 2;
  const open = (x, z, outer) => caveSd(x, z) < 0.6 || (outer && Math.abs(z) < 7.5);
  const edges = [   // [fixed coordinate, along-axis range, axis of the run, outer?]
    { fix: r.z0 - off, a0: r.x0, a1: r.x1, alongX: true }, { fix: r.z1 + off, a0: r.x0, a1: r.x1, alongX: true },
    { fix: r.x0 - off, a0: r.z0, a1: r.z1, alongX: false, outer: s.dir < 0 }, { fix: r.x1 + off, a0: r.z0, a1: r.z1, alongX: false, outer: s.dir > 0 },
  ];
  for (const e of edges) {
    let start = null;
    const flush = (end) => {
      if (start === null || end - start < 0.5) { start = null; return; }
      const mid = (start + end) / 2, hx = (end - start) / 2 + 0.3;
      if (e.alongX) k.wall(mid, cy, e.fix, hx, hy, 0.4, 0); else k.wall(e.fix, cy, mid, hx, hy, 0.4, Math.PI / 2);
      start = null;
    };
    for (let t = e.a0 - 0.5; t <= e.a1 + 0.5; t += 0.5) {
      const x = e.alongX ? t : e.fix, z = e.alongX ? e.fix : t;
      if (open(x, z, e.outer)) flush(t); else if (start === null) start = t;
    }
    flush(e.a1 + 0.5);
  }
}

export function buildExtras(ctx, mats) {
  const k = new ExtraKit(ctx, mats);
  let i = 0;
  for (const s of SYSTEMS) {
    for (const [c0, c1, z0, z1] of s.caves) {
      const xa = Math.max(c0, s.r.x0), xb = Math.min(c1, s.r.x1);          // only the part inside the mesa is roofed
      if (xb - xa < 1) continue;
      const ea = xa === c0 ? SIDE : 0, eb = xb === c1 ? SIDE : 0;           // the facade end (mouth) stays flush with the mesa edge
      const top = MESA_H + 0.02 + (i++) * 0.004, hy = (top - ROOF_Y) / 2;  // tiny height steps: overlapping slabs never z-fight
      k.box('stone', (xa - ea + xb + eb) / 2, ROOF_Y + hy, (z0 + z1) / 2, (xb - xa + ea + eb) / 2, hy, (z1 - z0) / 2 + SIDE, 0,
        { tint: [0.5, 0.5, 0.46], topTint: [0.78, 0.8, 0.72], bottom: true });
    }
    cliffWalls(k, s);
    for (const c of s.caves) for (let x = c[0]; x <= c[1]; x += 4) for (let z = c[2]; z <= c[3]; z += 4) k.keep(x, z, 3.5);
  }
  buildInterior(k);
  return k.finish();
}
