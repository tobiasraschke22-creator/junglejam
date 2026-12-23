// Industriestadt plan (ruined industrial town, 160 x 160 m, playable +-74 m): roads, squares, rail bed, buildings.
// Team A (Jaguare) starts in the south (rail yard), team B (Kobras) in the north (factory yard). Centre = Werkplatz between four slab blocks.
import { R, bld } from '../citykit.js';

export const ROADS = [
  { ...R(-74, 74, -38, -30), name: 'Werkstrasse', ax: 'x' }, { ...R(-74, 74, 30, 38), name: 'Hallenstrasse', ax: 'x' },
  { ...R(-4, 4, -30, -14), name: 'Mittelstrasse Sued', ax: 'z' }, { ...R(-4, 4, 14, 30), name: 'Mittelstrasse Nord', ax: 'z' },
  { ...R(-72, -64, -30, 30), name: 'Westgasse', ax: 'z' }, { ...R(64, 72, -30, 30), name: 'Ostgasse', ax: 'z' },
];
export const SQUARES = [
  { ...R(-48, 48, -14, 14), name: 'Werkplatz', cx: 0, cz: 0 }, { ...R(-8, 60, 40, 72), name: 'Fabrikhof', cx: 26, cz: 56 },
  { ...R(-30, 30, -74, -64), name: 'Ladehof', cx: 0, cz: -69 }, { ...R(-50, -8, 38, 42), name: 'Hallenvorplatz' },
];
export const DIRT = [R(-74, 74, -62, -44), R(-74, -48, 40, 74)];      // rail bed (gravel), waste ground west of the hall

// verblichene Werksfarben je Block: Ocker, Graugrün, Ziegelrot, Taubenblau, Beton
const PAINT = [[1.5, 1.25, 0.85], [1.05, 1.3, 1.1], [1.5, 0.95, 0.78], [1.0, 1.2, 1.4], [1.3, 1.26, 1.18]];
let n = 0;
const rb = (b, ruin) => ({ ...b, type: 'ruinblock', ruin, pal: PAINT[n++ % PAINT.length] });
// storeys are 0-based, `at` = position along the side (0..1), len in metres; { floor: k, fx, fz, rx, rz } = hole in the slab below storey k
export const BUILDINGS = [
  rb(bld(-44, -10, -30, -16, '+z', 'plattenbau', 4), [{ side: 'F', k0: 1, k1: 2, at: 0.7, len: 8 }, { side: 'E', k0: 2, k1: 3, at: 0.5, len: 5 }, { floor: 4, fx: 0.7, fz: 0.5, rx: 3, rz: 2.5 }, { floor: 3, fx: 0.7, fz: 0.5, rx: 2.5, rz: 2 }]),
  rb(bld(10, 44, -30, -16, '+z', 'plattenbau', 3), [{ side: 'F', k0: 0, k1: 1, at: 0.8, len: 6 }, { side: 'F', k0: 1, k1: 2, at: 0.35, len: 8 }, { side: 'W', k0: 0, k1: 2, at: 0.5, len: 5 }]),
  rb(bld(-44, -10, 16, 30, '-z', 'plattenbau', 4), [{ side: 'F', k0: 1, k1: 3, at: 0.55, len: 9 }, { side: 'W', k0: 2, k1: 3, at: 0.5, len: 5 }, { floor: 3, fx: 0.65, fz: 0.5, rx: 3, rz: 2.5 }]),
  rb(bld(10, 44, 16, 30, '-z', 'plattenbau', 4), [{ side: 'F', k0: 2, k1: 3, at: 0.3, len: 7 }, { side: 'B', k0: 1, k1: 2, at: 0.7, len: 6 }, { floor: 4, fx: 0.6, fz: 0.5, rx: 3.5, rz: 3 }]),
  rb(bld(-62, -48, -14, 14, '+x', 'plattenbau', 4), [{ side: 'F', k0: 0, k1: 2, at: 0.5, len: 9 }, { side: 'B', k0: 2, k1: 3, at: 0.3, len: 6 }, { floor: 2, fx: 0.7, fz: 0.5, rx: 3, rz: 2.5 }]),
  rb(bld(48, 62, -14, 14, '-x', 'plattenbau', 3), [{ side: 'B', k0: 1, k1: 2, at: 0.5, len: 8 }, { side: 'F', k0: 2, k1: 2, at: 0.3, len: 5 }, { floor: 3, fx: 0.6, fz: 0.5, rx: 3, rz: 2.5 }]),
  rb(bld(22, 50, 42, 56, '-z', 'plattenbau', 3), [{ side: 'F', k0: 1, k1: 2, at: 0.6, len: 7 }, { side: 'E', k0: 1, k1: 2, at: 0.5, len: 5 }, { floor: 3, fx: 0.7, fz: 0.5, rx: 3.5, rz: 2.5 }]),
  rb(bld(-72, -58, 44, 68, '+x', 'altbau', 3), [{ side: 'F', k0: 0, k1: 1, at: 0.5, len: 7 }, { side: 'B', k0: 1, k1: 2, at: 0.3, len: 8 }, { floor: 3, fx: 0.6, fz: 0.5, rx: 3, rz: 2.5 }]),
];
