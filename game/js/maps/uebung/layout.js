// Übungsgelände: Schießbahn nach Norden (+z), Trümmerhof im Westen (-x, vom Stand aus rechts), Parcours im Osten (links), dahinter gegnerische Fahrzeuge zum Beschießen.
// Reine Daten; Ziele, Zeitnahme und Anzeige: gameplay/range.js.
import { spawnsFor } from '../variant.js';

export const LINE_Z = -44;                       // Schützenstand
export const PAD_R = 86, GROUND = 2;
/** Ziele [x, Entfernung vom Stand, seitlicher Weg in m (0 = fest)]. */
export const TARGETS = [
  [-9, 10, 0], [-6.5, 10, 0], [-9.5, 25, 0], [-5.5, 25, 0], [-9, 50, 0], [-6, 50, 0], [-7.5, 100, 0], [-3, 100, 0],
  [2.5, 20, 5], [5, 45, 7],
  [-40, 55, 0], [-34, 62, 0], [-44, 72, 0], [-33, 77, 0], [-38, 42, 0],                                             // im Trümmerhof (zwischen und hinter Deckung)
];
export const MARKS = [10, 25, 50, 100];
/** Parcours: Mitte x, halbe Breite, Start und Ziel (z), Zwischenpunkte, die der Reihe nach berührt sein müssen. */
export const COURSE = { x: 33, w: 2.6, start: -40, end: 14, checks: [-31, -22, -11, 0, 8] };

const BASES = { A: { x: 0, z: -60, radius: 12, height: GROUND }, B: { x: 60, z: 40, radius: 12, height: GROUND } };
const wall = (x, z, len, h, material, rot = 0) => ({ type: 'wall', x, z, rot, len, h, material });

const PROPS = [
  wall(-10, LINE_Z, 2.6, 0.95, 'sandbag'), wall(-6.4, LINE_Z, 2.6, 0.95, 'sandbag'), wall(-2.8, LINE_Z, 2.6, 0.95, 'sandbag'),
  wall(2.8, LINE_Z, 2.6, 0.95, 'sandbag'), wall(6.4, LINE_Z, 2.6, 0.95, 'sandbag'),
  // Trümmerhof: alles zum Kaputtmachen
  { type: 'house2', x: -44, z: 6, rot: 0, w: 8, d: 6 }, { type: 'bunker', x: -30, z: 6, rot: 0, w: 7, d: 5 }, { type: 'hut', x: -30, z: 24, rot: 0.2, w: 5, d: 5 },
  { type: 'tower', x: -48, z: 22, rot: 0 }, { type: 'adobe', x: -38, z: 40, rot: 0, w: 7, d: 6 },
  wall(-40, 14, 6, 1.6, 'stone'), wall(-34, 16, 4, 1.4, 'adobe', 0.5), wall(-38, -4, 5, 1.2, 'sandbag'), wall(-45, 30, 5, 1.6, 'wood', 0.3),
  { type: 'crateStack', x: -36, z: 22, rot: 0.3 }, { type: 'crate', x: -42, z: 20, rot: 0.6 }, { type: 'crateStack', x: -47, z: -5, rot: -0.2 },
  // Weg zu den Fahrzeugen
  wall(48, 22, 5, 1.2, 'sandbag', 0.8), { type: 'crateStack', x: 52, z: 28, rot: 0.4 },
  ...[[-20, -66], [20, -66], [-60, -30], [62, -20], [-64, 40], [40, 60], [-20, 72], [24, 74]].map(([x, z], i) => ({ type: 'tree', x, z, rot: i })),
];

export const RANGE_LAYOUT = {
  BASES, PROPS, SPAWNS: { ...spawnsFor(BASES.A, BASES.B), A: [{ x: -7.6, z: -48 }, { x: 0, z: -48 }, { x: 7.6, z: -48 }] },
  LANES: { center: [[0, -60], [0, 50]], west: [[-2, -58], [-24, -30], [-38, 10]], east: [[2, -58], [22, -44], [50, 20], [60, 40]] }, CROSS_PATHS: [],
  WAYPOINTS: [{ id: 'stand', x: 0, z: -48, weight: 1 }, { id: 'hof', x: -38, z: 10, weight: 1 }, { id: 'park', x: 56, z: 30, weight: 1 }],
  FLAGS: [{ id: 'A', name: 'Schützenstand', x: 0, z: -50 }],
};
