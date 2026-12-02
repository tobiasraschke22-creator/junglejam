// Altstadt street dressing: bazaar stalls and rugs, mosque court (fountain, arcades, minaret), Dachplatz, spawn courts, palms in the yards,
// gates over lanes, carts / crates / jerrycans along the walls (solid pieces only beside a wall, never twice in a row: lanes stay passable),
// cables across lanes. Pure data (prop records for destruct/b-or-*.js and the jungle tree / crate builders).
import { N, H, KIND, isOpen, cellX } from './open.js';
import { rng } from './lots.js';

const PI = Math.PI;
const mirror = (list) => list.flatMap((p) => [p, { ...p, x: -p.x, z: -p.z, rot: (p.rot || 0) + PI }]);

export function buildProps(kind, houses, blocks) {
  const R = rng(4242), out = [], solids = [];
  const add = (type, x, z, rot = 0, extra = {}) => out.push({ type, x, z, rot, ...extra });
  const k = (x, z) => { const i = Math.floor((x + H) / 2), j = Math.floor((z + H) / 2); return i < 0 || j < 0 || i >= N || j >= N ? 0 : kind[j * N + i]; };

  // ---- buildings
  for (const h of houses) out.push(h);
  for (const b of blocks) {
    const thin = Math.min(b.w, b.d) < 6;                       // slivers: rim walls / shop rows
    out.push({ ...b, storeys: thin ? (Math.max(Math.abs(b.x), Math.abs(b.z)) > 66 ? 2 : 1) : b.storeys, thin });
  }
  add('orblock', 0, -50, 0, { w: 36, d: 8, storeys: 2, tone: 3, dome: true });                       // prayer hall
  add('orminaret', 20, -52, 0, { h: 25 });

  // ---- bazaar (x -18..18, z -14..14): stalls face the two lanes through the middle
  for (const z of [6, 11.5, -6, -11.5]) for (const x of [-13, -7, 7, 13]) add('orstall', x, z, z > 0 ? PI : 0, { w: 3.2, d: 2.2 });
  for (let i = 0; i < 14; i++) add('orcarpet', (R() - 0.5) * 30, (R() - 0.5) * 24, Math.floor(R() * 4) * PI / 2, { c: Math.floor(R() * 6), w: 1.6 + R() * 1.4, d: 1.1 + R() * 0.9 });
  add('orcart', -4.5, 3.4, 0.3); add('orcart', 4.5, -3.4, PI + 0.2); add('orcans', 3.5, 4, 0, { n: 5 }); add('orcans', -3.5, -4, 1, { n: 4, pots: true });
  add('orwell', -9, 0, 0);

  // ---- mosque court (x -18..18, z -46..-34) + its mirror, the Dachplatz
  const court = [
    { type: 'orfountain', x: 0, z: -41, r: 2.4 },
    { type: 'orarcade', x: -15.4, z: -40, rot: PI / 2, len: 12 }, { type: 'orarcade', x: 15.4, z: -40, rot: -PI / 2, len: 12 },
    { type: 'tree', x: -11, z: -36, rot: 0 }, { type: 'tree', x: 11, z: -36, rot: 1 }, { type: 'tree', x: -11, z: -45, rot: 2 }, { type: 'tree', x: 11, z: -45, rot: 3 },
    ...[-8, -4, 4, 8].map((x, i) => ({ type: 'orcarpet', x, z: -37.5, rot: 0, c: i + 1, w: 1.5, d: 2.2 })),
    ...[-6, 6].map((x) => ({ type: 'orcarpet', x, z: -44, rot: 0, c: 3, w: 2, d: 1.4 })),
  ];
  out.push(...court);
  out.push({ type: 'orwell', x: 0, z: 44.5, rot: 0 }, { type: 'orstall', x: -14, z: 44, rot: PI, w: 3.2, d: 2.2 }, { type: 'orstall', x: 14, z: 44, rot: PI, w: 3.2, d: 2.2 },
    { type: 'orstall', x: -14, z: 36, rot: 0, w: 3.2, d: 2.2 }, { type: 'orstall', x: 14, z: 36, rot: 0, w: 3.2, d: 2.2 });
  for (const [x, z] of [[-9, 44], [9, 44], [-9, 36], [9, 36], [-16.5, 40], [16.5, 40]]) add('tree', x, z, x + z);
  for (const [x, z, c] of [[-5, 38, 0], [5, 42, 2], [-6, 42, 4], [6, 38, 1]]) add('orcarpet', x, z, 0.3, { c, w: 1.8, d: 1.2 });

  // ---- spawn courts: palms in the corners, stall + carpets on the edge, a cart (mirrored for team B)
  out.push(...mirror([
    { type: 'tree', x: -19.5, z: -68.5, rot: 0 }, { type: 'tree', x: 19.5, z: -68.5, rot: 1 }, { type: 'tree', x: -19.5, z: -59.5, rot: 2 }, { type: 'tree', x: 19.5, z: -59.5, rot: 3 },
    { type: 'orwell', x: 0, z: -69, rot: 0 }, { type: 'orstall', x: -12, z: -59.6, rot: PI, w: 3.2, d: 2.2 }, { type: 'orcart', x: 14, z: -59.8, rot: 0.2 },
    { type: 'orcarpet', x: -8, z: -66, rot: 0, c: 0, w: 2.4, d: 1.6 }, { type: 'orcarpet', x: 9, z: -62, rot: 0.4, c: 5, w: 2, d: 1.4 }, { type: 'crate', x: 20.5, z: -64, rot: 0.3 },
  ]));
  // ---- palms in the small yards
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (kind[j * N + i] !== KIND.YARD || (i % 3 !== 0 && R() > 0.25) || R() > 0.5) continue;
    add('tree', cellX(i) + 1 + (R() - 0.5), cellX(j) + 1 + (R() - 0.5), R() * 6); if (R() < 0.4) add('orcans', cellX(i) + 1.5, cellX(j) + 0.5, 0, { n: 3, pots: true });
  }
  // ---- gates over lanes (rot 0: the lane runs north-south, local x across it)
  for (const [x, z] of [[0, -24], [0, 24], [-24, -44], [24, 44], [-48, -24], [48, 24], [-48, 44], [48, -44]]) add('orgate', x, z, 0, { span: 4, top: 3 });
  // ---- carts / crates / jerrycans beside walls (solid pieces keep 3.5 m clear in front of every door side)
  const fronts = houses.map((h) => { const [x0, x1, z0, z1] = h.rect, e = 3.5; return h.front === '+z' ? [x0, x1, z1, z1 + e] : h.front === '-z' ? [x0, x1, z0 - e, z0] : h.front === '+x' ? [x1, x1 + e, z0, z1] : [x0 - e, x0, z0, z1]; });
  const atDoor = (x, z) => fronts.some((f) => x > f[0] - 1 && x < f[1] + 1 && z > f[2] - 1 && z < f[3] + 1);
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
    if (kind[j * N + i] !== KIND.LANE) continue;
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => kind[(j + b) * N + i + a] === 0);
    if (nb.length !== 1) continue;
    const [a, b] = nb[0], oa = kind[(j - b) * N + i - a];
    if (!isOpen(oa)) continue;
    const x = cellX(i) + 1 + a * 0.55, z = cellX(j) + 1 + b * 0.55, r = R();
    if (Math.abs(x) > 72 || Math.abs(z) > 72) continue;
    if (r < 0.025 && !atDoor(x, z) && !solids.some((s) => Math.hypot(s[0] - x, s[1] - z) < 6)) { solids.push([x, z]); if (R() < 0.5) add('orcart', x, z, a ? PI / 2 : 0); else add('crate', x, z, R() * 3); }
    else if (r < 0.06) add('orcans', x, z, 0, { n: 2 + Math.floor(R() * 4), pots: R() < 0.4 });
    else if (r < 0.1) add('orcarpet', x - a * 0.6, z - b * 0.6, a ? PI / 2 : 0, { c: Math.floor(R() * 6), w: 1.8, d: 1.0 });
  }
  // ---- cables across lanes / alleys at 4.5-6.5 m
  let nCab = 0;
  for (let j = 1; j < N - 1 && nCab < 46; j++) for (let i = 1; i < N - 1; i++) {
    if (kind[j * N + i] !== KIND.LANE || kind[j * N + i - 1] !== 0 || R() > 0.16) continue;
    let w = 1; while (i + w < N && kind[j * N + i + w] === KIND.LANE) w++;
    if (kind[j * N + i + w] !== 0 || w > 2) continue;
    const y = 4.5 + R() * 2, xl = cellX(i) - 0.2, xr = cellX(i + w) + 0.2, z = cellX(j) + 1;
    add('orcable', 0, 0, 0, { ax: xl, az: z, bx: xr, bz: z, y }); nCab++;
  }
  return out;
}
