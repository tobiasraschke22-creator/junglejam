// Frontlinie Nord gravel yards and paths (E4): a gravel apron around every building and a 2.6 m wide gravel path from each door to the
// nearest road. Pure data + gravelAt(x, z) (0..1) for the ground colour (surface.js) and the plant keep-out (index.js). Lookup grid, 16 m cells.
import { smoothstep } from '../../core/noise.js';
import { BUILDINGS } from './buildings.js';
import { loc, toLocal, nearestRoadPoint } from './detail-geo.js';

const CELL = 16;
export const PATHS = [];                 // [ax, az, bx, bz]
const grid = new Map();
const put = (cx, cz, e) => { const k = cx * 4096 + cz; (grid.get(k) || grid.set(k, new Set()).get(k)).add(e); };

for (const b of BUILDINGS) {
  const [dx, dz] = loc(b, 0, b.d / 2 + 1.2), [rx, rz, dist] = nearestRoadPoint(dx, dz);
  if (dist > 2.5 && dist < 70) PATHS.push([dx, dz, rx, rz]);
  const r = Math.hypot(b.w, b.d) / 2 + 6;                                              // apron: every cell near the building
  for (let x = b.x - r; x <= b.x + r + CELL; x += CELL) for (let z = b.z - r; z <= b.z + r + CELL; z += CELL) put(Math.floor(x / CELL), Math.floor(z / CELL), b);
}
for (const p of PATHS) {
  const n = Math.ceil(Math.hypot(p[2] - p[0], p[3] - p[1]) / 4);
  for (let i = 0; i <= n; i++) {
    const x = p[0] + ((p[2] - p[0]) * i) / n, z = p[1] + ((p[3] - p[1]) * i) / n, cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) put(cx + a, cz + c, p);
  }
}

function segDist(px, pz, [ax, az, bx, bz]) {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(ax + dx * t - px, az + dz * t - pz);
}

/** 0..1 gravel weight at (x, z): apron rectangle (building + 1.4 m, 3.2 m more in front of the door) or path strip. */
export function gravelAt(x, z) {
  const cell = grid.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL));
  if (!cell) return 0;
  let g = 0;
  for (const e of cell) {
    if (Array.isArray(e)) { g = Math.max(g, 1 - smoothstep(1.0, 1.8, segDist(x, z, e))); continue; }
    const [lx, lz] = toLocal(e, x, z), du = Math.max(Math.abs(lx) - (e.w / 2 + 1.4), 0), dv = Math.max(Math.abs(lz - 0.9) - (e.d / 2 + 2.3), 0);
    g = Math.max(g, 1 - smoothstep(0, 1.3, Math.hypot(du, dv)));
  }
  return g;
}
