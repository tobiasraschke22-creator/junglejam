// Cloth of the Gebirge (baked into the vegetation tile meshes, same material = no extra draw call, sways in the wind): prayer-flag-like
// strings of plain coloured pennants, laundry lines between houses, striped stall awnings. Coloured through the vertex tint of the
// opaque 'rock' atlas cell (grey, so tints above 1 give bright flat colours). Positions from maps/gebirge/decor-*.js.
import { card } from './plants.js';
import { PRAYER } from '../maps/gebirge/decor-land.js';
import { LAUNDRY, STALLS } from '../maps/gebirge/decor-village.js';

const UP = [0, 1, 0];
const PENNANT = [[0.3, 0.9, 2.4], [2.0, 2.0, 1.9], [2.4, 0.5, 0.4], [0.6, 1.8, 0.6], [2.4, 1.9, 0.4]];
const WASH = [[2.0, 1.95, 1.8], [0.5, 0.7, 1.5], [1.9, 1.4, 0.7], [1.6, 0.6, 0.5], [0.9, 1.6, 1.3]];

/** String between two points with sag; `each(x, y, z, dirX, dirZ, i)` is called for every hanging piece. */
function along(a, b, step, sag, each) {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(2, Math.floor(len / step)), dx = (b[0] - a[0]) / len, dz = (b[2] - a[2]) / len;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    each(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t, dx, dz, i);
  }
}

/** Adds all cloth. B(x, z) returns the MeshBuilder of the tile at (x, z); hAt(x, z) = terrain height. Returns the number of cards. */
export function addCloth(B, hAt) {
  let n = 0;
  const put = (b, x, y, z, ax, az, hw, hh, tint, sway) => { card(b, 'rock', x, y, z, [ax, 0, az], UP, hw, hh, [-az, 0, ax], tint, sway, 1); n++; };
  for (const s of PRAYER) {
    const len = Math.hypot(s.b[0] - s.a[0], s.b[2] - s.a[2]), b = B((s.a[0] + s.b[0]) / 2, (s.a[2] + s.b[2]) / 2);
    along(s.a, s.b, 0.62, Math.min(1.2, len * 0.06), (x, y, z, dx, dz, i) => put(b, x, y - 0.24, z, dx, dz, 0.27, 0.24, PENNANT[i % 5], 0.16));
    const m = 6;                                                   // the string itself: a thin dark cord of narrow cards
    along(s.a, s.b, len / m, Math.min(1.2, len * 0.06), (x, y, z, dx, dz) => put(b, x, y, z, dx, dz, len / m / 2 + 0.05, 0.015, [0.6, 0.55, 0.5], 0.05));
  }
  for (const s of LAUNDRY) {
    const b = B((s.a[0] + s.b[0]) / 2, (s.a[2] + s.b[2]) / 2);
    along(s.a, s.b, 1.15, s.sag, (x, y, z, dx, dz, i) => put(b, x, y - s.drop * 0.4, z, dx, dz, 0.32 + (i % 3) * 0.08, s.drop * 0.4, WASH[(i * 2 + 1) % 5], 0.2));
  }
  for (const s of STALLS) {
    const c = Math.cos(s.yaw), sn = Math.sin(s.yaw), b = B(s.x, s.z);
    const base = Math.max(...[[-1.6, -1.1], [1.6, 1.1], [-1.6, 1.1], [1.6, -1.1]].map(([lx, lz]) => hAt(s.x + lx * c + lz * sn, s.z - lx * sn + lz * c)));
    const t = 0.31, u = [sn * Math.cos(t), -Math.sin(t), c * Math.cos(t)];
    for (let i = 0; i < 4; i++) {                                  // four stripes, two colours
      const lx = -1.5 + 0.8 * (i + 0.5), col = (i % 2 ? s.c2 : s.c1).map((v) => v * 2.3);
      card(b, 'rock', s.x + lx * c, base + 2.45, s.z - lx * sn, [c, 0, -sn], u, 0.4, 1.2, [0, 1, 0], col, 0.05, 1); n++;
    }
  }
  return n;
}
