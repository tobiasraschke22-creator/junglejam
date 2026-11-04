// Shared constants and collider helpers of the navigation grid (nav-grid.js, nav-edges.js, nav-queries.js).
import { PLAYER } from '../config.js';
import { MAP_ID } from '../world/layout.js';

export const CELL = 2;
export const CITY = MAP_ID === 'berlin';
export const K = CITY ? 32 : 4;           // surfaces per cell (the city has storeys + stair flights stacked in one column)
export const STEP = 0.47;                 // max step up while walking (physics stepHeight 0.45)
export const LOW = 0.45;                  // colliders lower than this above a surface are walked over
export const HEAD = PLAYER.height;        // needed headroom
export const NB = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [-1, 1], [1, -1]];   // d ^ 1 is the opposite
export const SQRT2 = Math.SQRT2;

export const cTop = (c) => (c.kind === 'box' ? c.cy + c.hy : c.y1);
export const cBot = (c) => (c.kind === 'box' ? c.cy - c.hy : c.y0);
export function footDist(c, x, z) {
  const dx = x - c.cx, dz = z - c.cz;       // sqrt instead of Math.hypot: the hot loop of the edge walks (hypot is ~10x slower)
  if (c.kind === 'cyl') return Math.max(0, Math.sqrt(dx * dx + dz * dz) - c.r);
  const lx = Math.abs(dx * c.cos - dz * c.sin) - c.hx, lz = Math.abs(dx * c.sin + dz * c.cos) - c.hz;
  const ex = lx > 0 ? lx : 0, ez = lz > 0 ? lz : 0;
  return Math.sqrt(ex * ex + ez * ez);
}
