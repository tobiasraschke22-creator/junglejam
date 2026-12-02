// Neonviertel: ground plan (roads, squares), the sunken U-Bahn hall with its four stair channels, the Hochbahn deck and
// the terrain height. Pure data + math (no three.js). Playable area 148 x 148 m (SIZE 160, physics limit 74).
// Axes: team A in the south (z < 0), team B in the north; the avenue (x = 0) runs along the attack axis.
import { R, rectDist, sstep } from '../citykit.js';

export const SIZE = 160;
export const LIMIT = 76;
export const FLOOR = -3.7;                       // hall floor (terrain), street = 0
export const SLAB_TOP = 0.04;                    // roof slab of the hall (walkable plaza), flush with the street

export const ROADS = [
  { ...R(-5, 5, -76, 76), name: 'Hochbahn-Allee', ax: 'z' },
  { ...R(-76, 76, -4, 4), name: 'Markt-Querstrasse', ax: 'x' },
  { ...R(37, 43, -76, 76), name: 'Laternengasse Ost', ax: 'z' }, { ...R(-43, -37, -76, 76), name: 'Laternengasse West', ax: 'z' },
  { ...R(-76, 76, 37, 43), name: 'Nudelgasse Nord', ax: 'x' }, { ...R(-76, 76, -43, -37), name: 'Nudelgasse Sued', ax: 'x' },
];
export const SQUARES = [
  { ...R(-11, 11, -11, 11), name: 'Lotosplatz', cx: 0, cz: 0 },
  { ...R(-16, 16, 58, 76), name: 'Basis Nord', cx: 0, cz: 67 }, { ...R(-16, 16, -76, -58), name: 'Basis Sued', cx: 0, cz: -67 },
  { ...R(8, 37, 19, 25), name: 'Hof Ost' }, { ...R(-37, -8, 19, 25), name: 'Hof West' },
  { ...R(8, 37, -25, -19), name: 'Hof Ost S' }, { ...R(-37, -8, -25, -19), name: 'Hof West S' },
  { ...R(43, 74, 19, 25), name: 'Hof Aussen O' }, { ...R(-74, -43, 19, 25), name: 'Hof Aussen W' },
  { ...R(43, 74, -25, -19), name: 'Hof Aussen OS' }, { ...R(-74, -43, -25, -19), name: 'Hof Aussen WS' },
  { ...R(16, 37, 55, 61), name: 'Hof Tief O' }, { ...R(-37, -16, 55, 61), name: 'Hof Tief W' },
  { ...R(16, 37, -61, -55), name: 'Hof Tief OS' }, { ...R(-37, -16, -61, -55), name: 'Hof Tief WS' },
  { ...R(43, 74, 55, 61), name: 'Hof Tief AO' }, { ...R(-74, -43, 55, 61), name: 'Hof Tief AW' },
  { ...R(43, 74, -61, -55), name: 'Hof Tief AOS' }, { ...R(-74, -43, -61, -55), name: 'Hof Tief AWS' },
];

// ---- sunken hall (Bahnsteig) + four stair channels (9 treads of 0.4 x 0.7 m, leaving 0.1 m to the street)
export const HALL = R(-10, 10, -10, 10);
export const SLAB = R(-11, 11, -11, 11);         // roof slab over the hall (the plaza)
export const CH_W = 1.5, CH_LEN = 16.9;          // channel half width, far end (from the centre)
export const CHANNELS = [
  { id: 'N', ...R(-CH_W, CH_W, 10, CH_LEN), dx: 0, dz: 1 }, { id: 'S', ...R(-CH_W, CH_W, -CH_LEN, -10), dx: 0, dz: -1 },
  { id: 'E', ...R(10, CH_LEN, -CH_W, CH_W), dx: 1, dz: 0 }, { id: 'W', ...R(-CH_LEN, -10, -CH_W, CH_W), dx: -1, dz: 0 },
];
const PIT = [HALL, ...CHANNELS];

// ---- Hochbahn: deck over the avenue (north half) with a stairwell hole at z 24.8..27 and two terminus stairs from the plaza
export const DECK = { y: 6.4, x0: -4.5, x1: 4.5, z0: 13.6, z1: 74, hole: { x0: -1.5, x1: 1.5, z0: 24.8, z1: 29.8 }, thick: 0.5 };
export const DECK_STAIRS = [                      // [x centre, z of the first tread, direction] terminus stairs rise toward +z
  { id: 'W', x: -4.25, z: 2.5 }, { id: 'E', x: 4.25, z: 2.5 },
];

/** Depth factor 0..1 of the U-Bahn pit at (x, z): 1 inside hall / channels, falling to 0 over 0.9 m. */
export function pitMask(x, z) {
  let d = 1e9;
  for (const r of PIT) { const v = rectDist(r, x, z); if (v < d) d = v; }
  return d >= 0.9 ? 0 : 1 - sstep(0, 0.9, Math.max(d, 0));
}

export function neonHeight(roads) {
  roads = [...roads, R(-11, 11, -11, 11)];   // the plaza is painted as cobbles but flat like a road (slab over the hall)
  const roadDist = (x, z) => { let d = 1e9; for (const r of roads) d = Math.min(d, rectDist(r, x, z)); return d; };
  return (x, z) => {
    let h = 0.12 * sstep(0.0, 0.9, roadDist(x, z));
    h += 0.012 * Math.sin(x * 0.31 + z * 0.17) * Math.cos(z * 0.23 - x * 0.11);
    const m = pitMask(x, z);
    if (m > 0) h += (FLOOR - h) * m;
    const edge = Math.max(Math.abs(x), Math.abs(z));
    h += sstep(LIMIT - 1.5, LIMIT + 4, edge) * 6;
    return h;
  };
}
