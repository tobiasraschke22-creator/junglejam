// Altstadt lots: tiles every building cell of the 2 m grid (open.js) with houses. Rows of 10-16 m wide / deep lots; a lot with a
// street frontage and at least 10 x 10 m becomes an enterable 'orhouse' (door toward the street), everything else a solid 'orblock'.
// Storeys come from the district (the area around the Dachplatz is 3 storeys); neighbouring roofs of equal height get plank bridges.
import { N, H, KIND, buildGrid, isOpen, cellX } from './open.js';

const ROT = { '+z': 0, '+x': Math.PI / 2, '-z': Math.PI, '-x': -Math.PI / 2 };
export const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

export function buildLots(seed = 7) {
  const R = rng(seed), kind = buildGrid(), occ = new Uint8Array(N * N);
  const free = (i, j) => i >= 0 && j >= 0 && i < N && j < N && kind[j * N + i] === KIND.BUILD && !occ[j * N + i];
  const lots = [];
  // 1) rectangular blocks: guillotine split into 5-9 cell lots (no slivers when the block is >= 5 cells each way)
  const seen = new Uint8Array(N * N);
  for (let j0 = 0; j0 < N; j0++) for (let i0 = 0; i0 < N; i0++) {
    if (!free(i0, j0) || seen[j0 * N + i0]) continue;
    const comp = [], st = [[i0, j0]]; seen[j0 * N + i0] = 1;
    let mi = i0, Mi = i0, mj = j0, Mj = j0;
    while (st.length) {
      const [x, y] = st.pop(); comp.push([x, y]);
      mi = Math.min(mi, x); Mi = Math.max(Mi, x); mj = Math.min(mj, y); Mj = Math.max(Mj, y);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (free(x + a, y + b) && !seen[(y + b) * N + x + a]) { seen[(y + b) * N + x + a] = 1; st.push([x + a, y + b]); }
    }
    if (comp.length !== (Mi - mi + 1) * (Mj - mj + 1)) continue;
    const cut = (i, j, w, d) => {
      if (w <= 9 && d <= 9) { if (w >= 3 && d >= 3) lots.push({ i, j, wc: w, dc: d }); else lots.push({ i, j, wc: w, dc: d }); for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) occ[(j + b) * N + i + a] = 1; return; }
      const alongX = w >= d;
      const len = alongX ? w : d;
      let c = 5 + Math.floor(R() * Math.max(1, len - 9));      // first part 5 .. len-5 cells
      c = Math.max(5, Math.min(len - 5, c)); if (len < 10) c = len;
      if (alongX) { cut(i, j, c, d); cut(i + c, j, w - c, d); } else { cut(i, j, w, c); cut(i, j + c, w, d - c); }
    };
    cut(mi, mj, Mi - mi + 1, Mj - mj + 1);
  }
  // 2) everything else (L-shaped leftovers): greedy
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (!free(i, j)) continue;
    const runZ = (ci) => { let z = 0; while (z < 12 && free(ci, j + z)) z++; return z; };
    let rx = 0; while (rx < 12 && free(i + rx, j)) rx++;
    let best = null;
    for (let wc = Math.min(9, rx); wc >= Math.min(5, rx); wc--) {
      let dmin = 12; for (let k = 0; k < wc; k++) dmin = Math.min(dmin, runZ(i + k));
      const dz0 = runZ(i);
      for (let dc = Math.min(9, dmin); dc >= Math.min(5, dmin); dc--) {
        const sliver = (rem) => (rem > 0 && rem < 5 ? 1 : 0);
        const score = wc * dc - 90 * (sliver(rx - wc) + sliver(dz0 - dc)) - (wc === 5 || dc === 5 ? 0 : 0) + R() * 14;
        if (!best || score > best.score) best = { wc, dc, score };
      }
    }
    const wc = best ? best.wc : Math.max(1, rx), dc = best ? best.dc : Math.max(1, runZ(i));
    for (let b = 0; b < dc; b++) for (let a = 0; a < wc; a++) occ[(j + b) * N + i + a] = 1;
    lots.push({ i, j, wc, dc });
  }
  const sideOpen = (L, side) => {
    let n = 0, len = side === '+z' || side === '-z' ? L.wc : L.dc;
    for (let t = 0; t < len; t++) {
      const [ci, cj] = side === '+z' ? [L.i + t, L.j + L.dc] : side === '-z' ? [L.i + t, L.j - 1] : side === '+x' ? [L.i + L.wc, L.j + t] : [L.i - 1, L.j + t];
      if (ci >= 0 && cj >= 0 && ci < N && cj < N && isOpen(kind[cj * N + ci])) n++;
    }
    return n / len;
  };
  const houses = [], blocks = [];
  for (const L of lots) {
    const x0 = cellX(L.i), x1 = cellX(L.i + L.wc), z0 = cellX(L.j), z1 = cellX(L.j + L.dc), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const X = x1 - x0, Z = z1 - z0;
    let best = null, bf = 0.45;
    for (const s of ['+z', '-z', '+x', '-x']) {
      const f = sideOpen(L, s), ax = s === '+z' || s === '-z', ww = ax ? X : Z, dd = ax ? Z : X;
      if (ww >= 10 && dd >= 10 && f > bf + R() * 0.05) { bf = f; best = s; }
    }
    if (!best) for (const s of ['+z', '-z', '+x', '-x']) { const f = sideOpen(L, s); if (f > 0.45 && (!best || f > bf)) { bf = f; best = s; } }
    const alongX = best === '+z' || best === '-z';
    const w = alongX ? X : Z, d = alongX ? Z : X;
    const dist = Math.hypot(cx, cz - 40);
    const st = dist < 34 ? 3 : (Math.floor((cx + 80) / 26) + Math.floor((cz + 80) / 26)) % 3 === 0 ? 3 : 2;
    const tone = Math.floor(R() * 6);
    if (best && w >= 10 && d >= 10 && w <= 18 && d <= 18) houses.push({ type: 'orhouse', x: cx, z: cz, rot: ROT[best], w, d, storeys: st, tone, front: best, rect: [x0, x1, z0, z1], gaps: [], planks: [] });
    else blocks.push({ type: 'orblock', x: cx, z: cz, rot: 0, w: X, d: Z, storeys: 1 + Math.floor(R() * 3), tone, rect: [x0, x1, z0, z1] });
  }
  planks(houses, R);
  return { kind, houses, blocks, lots };
}

/** Plank bridges between equal-height roofs across a 2 or 4 m gap (landing on odd coordinates = AI cell centres). */
function planks(houses, R) {
  const odd = (v) => 2 * Math.floor(v / 2) + 1;
  for (let a = 0; a < houses.length; a++) for (let b = a + 1; b < houses.length; b++) {
    const A = houses[a], B = houses[b];
    if (A.storeys !== B.storeys || A.planks.length > 3 || B.gaps.length > 4 || A.gaps.length > 4) continue;
    for (const ax of ['x', 'z']) {
      const [lo, hi] = ax === 'x' ? [0, 1] : [2, 3], [plo, phi] = ax === 'x' ? [2, 3] : [0, 1];
      for (const [P, Q] of [[A, B], [B, A]]) {
        const gap = Q.rect[lo] - P.rect[hi];
        if (gap !== 2 && gap !== 4) continue;
        const o0 = Math.max(P.rect[plo], Q.rect[plo]) + 2, o1 = Math.min(P.rect[phi], Q.rect[phi]) - 2;
        if (o1 - o0 < 1.5 || R() > (gap === 2 ? 0.92 : 0.6)) continue;
        const c = odd(o0 + R() * (o1 - o0));
        if (c < o0 - 0.5 || c > o1 + 0.5) continue;
        const e0 = P.rect[hi], e1 = Q.rect[lo];
        const pt = (e) => (ax === 'x' ? { x: e, z: c } : { x: c, z: e });
        P.gaps.push(pt(e0)); Q.gaps.push(pt(e1));
        const d0 = ax === 'x' ? { x: e0 - 0.8, z: c } : { x: c, z: e0 - 0.8 }, d1 = ax === 'x' ? { x: e1 + 0.8, z: c } : { x: c, z: e1 + 0.8 };
        P.planks.push({ ax: d0.x, az: d0.z, bx: d1.x, bz: d1.z });
      }
    }
  }
}
export { H };
