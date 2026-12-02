// Altstadt ground plan on a 2 m grid (74 x 74 cells = 148 x 148 m, origin -74). Every house face lies on an even coordinate, so the AI
// nav cells (centres at odd coordinates) see lanes of exactly 2 / 4 m as clean one / two cell corridors.
// The south half (team A, z < 0) is painted in 4 m blocks + 2 m alleys; the north half is its point mirror (x,z -> -x,-z).
export const N = 74, H = 74;
export const KIND = { BUILD: 0, LANE: 1, MOSQUE: 2, DACH: 3, BASAR: 4, SPAWN_A: 5, SPAWN_B: 6, YARD: 7, RESERVED: 8 };
const MIRROR = { 0: 0, 1: 1, 2: 3, 3: 2, 4: 4, 5: 6, 6: 5, 7: 7, 8: 0 };

// [kind, c0, c1, r0, r1] in 4 m blocks (c: x from -74, r: z from -74), south half
const PAINT = [
  [5, 13, 23, 1, 3],                                       // spawn court A (Karawanserei)  x -22..22, z -70..-58
  [1, 1, 35, 4, 4], [1, 1, 35, 10, 10], [1, 1, 35, 14, 14],  // east-west lanes z -58..-54, -34..-30, -18..-14
  [1, 12, 12, 4, 18], [1, 6, 6, 1, 18],                    // north-south lanes x -26..-22 and x -50..-46
  [1, 18, 18, 10, 18],                                     // main axis x -2..2 (basar to the lane at z -34)
  [8, 14, 22, 5, 6], [8, 23, 23, 5, 5],                    // prayer hall + minaret footprint
  [2, 14, 22, 7, 9],                                       // mosque court x -18..18, z -46..-34
  [4, 14, 22, 15, 18],                                     // bazaar (continues mirrored to z +14)
  [7, 8, 9, 7, 8],                                         // palm yard
  [7, 28, 29, 12, 13],                                     // second yard
];
// alleys (2 m wide), world rectangles [x0, x1, z0, z1] of the south half
const ALLEYS = [
  [-38, -36, -38, -34], [-46, -42, -44, -42],              // yard 1: south link to the lane, west link to the lane
  [26, 38, -24, -22], [42, 44, -34, -26],                  // yard 2: west link, south link
  [-34, -30, -70, -58], [30, 34, -70, -58],                // alleys beside the spawn court
  [-62, -60, -54, -34], [60, 62, -54, -34],                // long through-alleys in the outer blocks
  [-38, -36, -30, -18], [36, 38, -30, -18],
];

export function buildGrid() {
  const kind = new Uint8Array(N * N);
  const put = (k, i0, i1, j0, j1) => { for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (i >= 0 && j >= 0 && i < N && j < N) kind[j * N + i] = k; };
  const paint = (k, c0, c1, r0, r1) => {
    put(k, 2 * c0, 2 * c1 + 1, 2 * r0, 2 * r1 + 1);
    if (MIRROR[k]) put(MIRROR[k], 2 * (36 - c1), 2 * (36 - c0) + 1, 2 * (36 - r1), 2 * (36 - r0) + 1);
  };
  for (const [k, c0, c1, r0, r1] of PAINT) paint(k, c0, c1, r0, r1);
  const cell = (v) => (v + H) / 2;
  for (const [x0, x1, z0, z1] of ALLEYS) {
    put(1, cell(x0), cell(x1) - 1, cell(z0), cell(z1) - 1);
    put(1, cell(-x1), cell(-x0) - 1, cell(-z1), cell(-z0) - 1);
  }
  carve(kind);
  return kind;
}

/** Cut 2 / 4 m alleys through every block that is deeper than 6 cells (12 m) from the nearest open cell, so every lot gets a frontage. */
function carve(kind) {
  let seed = 91;
  const R = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const open = (i, j) => i < 0 || j < 0 || i >= N || j >= N ? false : kind[j * N + i] !== 0 && kind[j * N + i] !== 8;
  for (let it = 0; it < 80; it++) {
    const dist = new Int16Array(N * N).fill(99), q = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (open(i, j)) { dist[j * N + i] = 0; q.push(j * N + i); }
    for (let h = 0; h < q.length; h++) {
      const c = q[h], i = c % N, j = (c / N) | 0;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= N || y >= N || dist[y * N + x] <= dist[c] + 1) continue; dist[y * N + x] = dist[c] + 1; q.push(y * N + x); }
    }
    let bi = -1, bd = 4;
    for (let c = 0; c < N * N; c++) if (kind[c] === 0 && dist[c] > bd) { bd = dist[c]; bi = c; }
    if (bi < 0) break;
    const ci = bi % N, cj = (bi / N) | 0, wide = R() < 0.3 ? 2 : 1;
    const reach = (a, b) => { let n = 0, x = ci, y = cj; while (x > 1 && y > 1 && x < N - 2 && y < N - 2 && !open(x, y)) { x += a; y += b; n++; } return open(x, y) ? n : 99; };
    const ex = reach(1, 0) + reach(-1, 0), ez = reach(0, 1) + reach(0, -1), alongX = ex < ez || (ex === ez && R() < 0.5);
    for (const [a, b] of alongX ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]]) {
      let x = ci, y = cj;
      while (x > 1 && y > 1 && x < N - 2 && y < N - 2 && !open(x, y) || (x === ci && y === cj)) {
        for (let w = 0; w < wide; w++) { const xx = alongX ? x : x + w, yy = alongX ? y + w : y; if (xx < N - 1 && yy < N - 1 && kind[yy * N + xx] === 0) kind[yy * N + xx] = 1; }
        x += a; y += b;
      }
    }
  }
}

export const at = (kind, x, z) => { const i = Math.floor((x + H) / 2), j = Math.floor((z + H) / 2); return i < 0 || j < 0 || i >= N || j >= N ? KIND.BUILD : kind[j * N + i]; };
export const isOpen = (k) => k >= 1 && k <= 7;
export const cellX = (i) => -H + 2 * i;
