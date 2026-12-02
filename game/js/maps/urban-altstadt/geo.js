// Altstadt ground: flat packed sand (height 0.12), cobbled plazas / courts, berm outside the walls. Plazas and lanes come from the 2 m grid
// of open.js (merged into rectangles for the ground painter). Playable area 148 x 148 m (SIZE 160, physics limit 74).
import { N, H, KIND, buildGrid } from './open.js';
import { R, sstep } from '../citykit.js';

export const SIZE = 160;
export const LIMIT = 76;
const kind = buildGrid();

/** Rectangles of all cells with kind in `set`, merged per row run then vertically (world coordinates). */
function rects(set) {
  const out = [], used = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (used[j * N + i] || !set.includes(kind[j * N + i])) continue;
    let w = 1; while (i + w < N && !used[j * N + i + w] && set.includes(kind[j * N + i + w])) w++;
    let h = 1;
    for (; j + h < N; h++) { let ok = true; for (let a = 0; a < w; a++) if (used[(j + h) * N + i + a] || !set.includes(kind[(j + h) * N + i + a])) { ok = false; break; } if (!ok) break; }
    for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) used[(j + b) * N + i + a] = 1;
    out.push(R(-H + 2 * i, -H + 2 * (i + w), -H + 2 * j, -H + 2 * (j + h)));
  }
  return out;
}
export const SQUARES = rects([KIND.MOSQUE, KIND.DACH, KIND.SPAWN_A, KIND.SPAWN_B]).map((r, k) => ({ ...r, name: 'Platz ' + k, cx: (r.x0 + r.x1) / 2, cz: (r.z0 + r.z1) / 2 }));
export const DIRT = rects([KIND.LANE, KIND.YARD, KIND.BASAR]);
export const ROADS = [];

export function altstadtHeight() {
  return (x, z) => {
    const edge = Math.max(Math.abs(x), Math.abs(z));
    return 0.12 + sstep(LIMIT - 2, LIMIT + 4, edge) * 6;
  };
}
export { kind };
