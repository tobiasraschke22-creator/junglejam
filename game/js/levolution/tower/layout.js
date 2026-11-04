// Fernsehturm interior: shared numbers. Local coordinates: origin = foot of the tower (terrain height at the axis),
// y up, polar angle a: (x, z) = r * (sin a, cos a), a = 0 points to +z = the Alexanderplatz side (entrance, lift doors).
import { radiusAt } from '../tower-geo.js';

export const WALL = 0.3;                                            // thickness of the concrete shell
export const innerR = (y) => radiusAt(Math.min(Math.max(y, 0), 63)) - WALL;

/** Floor heights (top surfaces). The plinth cap of the outer shell lies at 0.6, so the lobby floor sits just above it. */
export const LV = { lobby: 0.63, s1: 4.5, l1: 4.8, s2: 9.0, l2: 9.3, roof: 14.4, top: 67.9, ceil: 72.3 };

/** Lift housing: octagonal-ish tube around the cabin (apothem inner / outer), front wall with the door at a = 0. */
export const HOUSE = { ain: 1.3, aout: 1.7, door: 0.55 };
/** Cabin: clear half sizes, outer = + 0.04 wall. */
export const CAB = { h: 2.35, hx: 0.84, hz: 0.84, door: 0.5 };

/** Lathe sectors of the foundation stump (14) and its rings: the interior skin and the window holes follow them. */
export const SEC = 14;
export const ROWS = [0, 2, 4, 6, 8, 10, 12, 14, 15];
export const DOOR_SEC = 3;                                           // sector centred on +z
/** Polar angle (a) of the centre of lathe sector j. */
export const secPolar = (j) => Math.PI / 2 - ((j + 0.5) / SEC) * Math.PI * 2;

/** Window / door holes in the shell: "sector,row". Rows 0,1 = door (0..4 m); row 3 = 6..8 m; rows 5,6 = 10..14 m. */
export const HOLES = new Set();
HOLES.add(DOOR_SEC + ',0'); HOLES.add(DOOR_SEC + ',1');
for (const j of [0, 2, 4, 6, 8, 10, 12]) HOLES.add(j + ',3');
for (const j of [1, 3, 5, 7, 9, 11, 13]) { HOLES.add(j + ',5'); HOLES.add(j + ',6'); }

// colours (linear-ish, baked into vertex colours)
export const COL = {
  concrete: [0.62, 0.61, 0.58], concreteDk: [0.46, 0.45, 0.43], plaster: [0.84, 0.8, 0.7], stone: [0.5, 0.49, 0.47],
  floorA: [0.62, 0.56, 0.46], floorB: [0.42, 0.37, 0.31], carpet: [0.5, 0.2, 0.18], wood: [0.5, 0.33, 0.18], woodDk: [0.3, 0.19, 0.1],
  brass: [0.82, 0.62, 0.22], steel: [0.72, 0.74, 0.76], dark: [0.12, 0.13, 0.15], board: [0.2, 0.36, 0.55], boardB: [0.72, 0.6, 0.25],
  lamp: [1.0, 0.94, 0.78], glassFrame: [0.18, 0.19, 0.21], seat: [0.15, 0.3, 0.42], red: [0.7, 0.14, 0.1],
};
