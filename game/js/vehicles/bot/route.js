// Bot driving: coarse route finder for vehicles (Ausbaustufe 8, E1 + E4). 5 m cells, A* over cells a vehicle may stand
// on (slope, water depth <= 1 m, map edge, big fixed props), then string pulling. The result is a list of waypoints;
// steer.js follows them and handles everything small (trees in the way, other vehicles, craters) on the fly.
import { MAP } from '../../config.js';
import { SPEC, groundOk } from './terrain.js';

const CS = 5;
const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
const grids = {};                                   // kind -> { n, blocked, builtAt }
let dirtyAt = 0;

/** Craters / flood / destroyed props change what is driveable: rebuild grids on next use (at most every 15 s). */
export function markRouteDirty(t) { dirtyAt = t; }

function build(ctx, kind) {
  const spec = SPEC[kind], ph = ctx.physics, n = Math.ceil(MAP.size / CS), half = MAP.size / 2;
  const blocked = new Uint8Array(n * n);
  for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) if (!groundOk(ctx, spec, -half + (ix + 0.5) * CS, -half + (iz + 0.5) * CS)) blocked[iz * n + ix] = 1;
  const m = spec.halfW;
  for (const c of ph.colliders) {
    if (!c.active) continue;
    const d = c.data;
    if (d && (d.vehicle || d.rbBody && !d.static)) continue;
    if (d && spec.crush && d.destructible && spec.crush.has(d.material)) continue;
    const b = ph.bounds(c);
    if (b.maxY < ph.heightAt((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2) + 0.45 || b.maxX - b.minX > 60 && b.maxZ - b.minZ > 60) continue;
    const x0 = Math.max(0, Math.floor((b.minX - m + half) / CS)), x1 = Math.min(n - 1, Math.floor((b.maxX + m + half) / CS));
    const z0 = Math.max(0, Math.floor((b.minZ - m + half) / CS)), z1 = Math.min(n - 1, Math.floor((b.maxZ + m + half) / CS));
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
      // only cells whose centre lies within reach of the box (a 5 m cell is a coarse unit: be generous but not total)
      const cx = -half + (ix + 0.5) * CS, cz = -half + (iz + 0.5) * CS;
      if (cx > b.minX - m - 1.5 && cx < b.maxX + m + 1.5 && cz > b.minZ - m - 1.5 && cz < b.maxZ + m + 1.5) blocked[iz * n + ix] = 1;
    }
  }
  return { n, blocked, builtAt: ctx.time };
}

function gridFor(ctx, kind) {
  let g = grids[kind];
  if (!g || (dirtyAt > g.builtAt && ctx.time - g.builtAt > 15)) g = grids[kind] = build(ctx, kind);
  return g;
}

/** Nearest free cell index to (x,z) within r cells, or -1. */
function nearestFree(g, ix, iz, r) {
  for (let k = 0; k <= r; k++) for (let dz = -k; dz <= k; dz++) for (let dx = -k; dx <= k; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== k) continue;
    const x = ix + dx, z = iz + dz;
    if (x >= 0 && z >= 0 && x < g.n && z < g.n && !g.blocked[z * g.n + x]) return z * g.n + x;
  }
  return -1;
}

/**
 * Waypoints [[x,z], ...] from (sx,sz) to (gx,gz) for a vehicle kind ('jeep' | 'tank'), or null when the goal cannot
 * be reached on driveable ground. The last waypoint is the (possibly snapped) goal.
 */
export function findRoute(ctx, kind, sx, sz, gx, gz) {
  const g = gridFor(ctx, kind), n = g.n, half = MAP.size / 2;
  const cell = (x, z) => [Math.max(0, Math.min(n - 1, Math.floor((x + half) / CS))), Math.max(0, Math.min(n - 1, Math.floor((z + half) / CS)))];
  const [six, siz] = cell(sx, sz), [gix, giz] = cell(gx, gz);
  const s = nearestFree(g, six, siz, 3), t = nearestFree(g, gix, giz, 5);
  if (s < 0 || t < 0) return null;
  const N = n * n, gS = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const heap = [[0, s]];                                          // [f, idx] binary min-heap
  const push = (f, i) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { let l = 2 * k + 1, r = l + 1, m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  gS[s] = 0;
  const tx = t % n, tz = (t / n) | 0;
  while (heap.length) {
    const [, u] = pop();
    if (closed[u]) continue;
    closed[u] = 1;
    if (u === t) break;
    const ux = u % n, uz = (u / n) | 0;
    for (const [dx, dz, w] of NB) {
      const x = ux + dx, z = uz + dz;
      if (x < 0 || z < 0 || x >= n || z >= n) continue;
      const v = z * n + x;
      if (g.blocked[v] || closed[v]) continue;
      if (dx && dz && (g.blocked[uz * n + x] || g.blocked[z * n + ux])) continue;          // no cutting corners
      const c = gS[u] + w;
      if (c < gS[v]) { gS[v] = c; from[v] = u; push(c + Math.hypot(x - tx, z - tz), v); }
    }
  }
  if (!closed[t]) return null;
  const cells = [];
  for (let c = t; c !== -1; c = from[c]) cells.push(c);
  cells.reverse();
  const pts = cells.map((c) => [-half + ((c % n) + 0.5) * CS, -half + (((c / n) | 0) + 0.5) * CS]);
  // string pulling: keep a point only when the straight line from the last kept point to the next one is blocked
  const open = (a, b) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let d = CS * 0.5; d < len; d += CS * 0.5) {
      const [ix, iz] = cell(a[0] + (b[0] - a[0]) * d / len, a[1] + (b[1] - a[1]) * d / len);
      if (g.blocked[iz * n + ix]) return false;
    }
    return true;
  };
  const out = [];
  let last = pts[0], i = 1;
  while (i < pts.length) {
    let j = pts.length - 1;
    while (j > i && !open(last, pts[j])) j--;
    out.push(pts[j]); last = pts[j]; i = j + 1;
  }
  if (!out.length) out.push(pts[pts.length - 1]);
  return out;
}
