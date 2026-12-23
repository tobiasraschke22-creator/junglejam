// Koralleninsel, Aufteilung: Team A im Süden, Team B im Norden, spiegelgleich an z = 0. Drei Punkte: Fischerdorf (Süd), Frachter und Hafen (Nord)
// (mit fünf verliefen sich die Bots). Aussichtspunkte: Küstenbatterie auf dem Ostkamm und Leuchtturm-Eiland. Wege: über den Damm durch den Frachter, über den Kamm, durchs flache Wasser im Westen.
import { mulberry32 } from '../../core/noise.js';
import { mirrorLine, spawnsFor } from '../variant.js';
import { BASES, BATTERY, GAP_X, ISLET, TOWNS, height, shore } from './terrain.js';

const S = 1.5708, V = TOWNS[0];
const CENTER = [[25, -118], [8, -98], [GAP_X, -78], [GAP_X, -40], [GAP_X, -9], [GAP_X, 0]];
const EAST = [[34, -122], [66, -98], [96, -66], [112, -34], [116, -12], [116, 0]];
const WEST = [[14, -122], [-10, -106], [V.x, V.z + 4], [-52, -92], [-84, -56], [-104, -22], [-106, -9], [-106, 0]];
export const LANES = Object.fromEntries(Object.entries({ center: CENTER, east: EAST, west: WEST }).map(([k, l]) => [k, [...l, ...mirrorLine(l).slice(1)]]));
const mz = (l) => [...l, ...l.map((p) => mirrorLine(p))];
export const CROSS_PATHS = [...mz([[[8, -98], [V.x, V.z + 4]], [[GAP_X, -78], [V.x, V.z + 4]], [[8, -98], [66, -98]]]), [[40, 0], [80, 0], [100, 0], [116, 0]]];

export const FLAGS = [
  { id: 'A', name: 'Fischerdorf', x: V.x, z: V.z + 4 }, { id: 'B', name: 'Frachter', x: GAP_X, z: 0 }, { id: 'C', name: 'Hafen', x: V.x, z: -V.z - 4 },
];
export const FRONTLINE = { posts: FLAGS.map(({ id, name, x, z }) => ({ id, name, x, z })) };

const wp = (id, x, z, weight = 1) => ({ id, x, z, weight });
export const WAYPOINTS = [
  ...FLAGS.map((f) => wp('flag' + f.id, f.x, f.z, 3)), wp('batterie', BATTERY.x - 5, 0, 1.5), wp('leuchtturm', ISLET.x + 6, 0), wp('bug', -40, 0), wp('heck', 40, 0, 1.5), wp('oststrand', 78, 0, 1.5),
  ...[-1, 1].flatMap((s) => [wp('damm' + s, GAP_X, 60 * s, 1.5), wp('kamm' + s, 100, 60 * s, 1.5), wp('wald' + s, 62, 102 * s), wp('dorf' + s, -48, 112 * s), wp('strand' + s, 12, 76 * s)]),
];

const bag = (x, z, rot = 0, len = 5) => ({ type: 'wall', x, z, rot, len, h: 1.2, material: 'sandbag' });
// Südhälfte; die Nordhälfte ist gespiegelt, im Dorf stehen dort Hafenschuppen und Container statt Hütten
const HALF = [
  { type: 'hut', x: 11, z: -132, rot: 0.3, w: 6, d: 5 }, { type: 'hut', x: 39, z: -134, rot: -0.3, w: 5, d: 5 }, { type: 'tower', x: 25, z: -112, rot: 0 },
  { type: 'crateStack', x: 19, z: -117, rot: 0.4 }, { type: 'crateStack', x: 31, z: -117, rot: -0.2 }, bag(12, -112, 0.3, 6), bag(38, -112, -0.3, 6),
  bag(GAP_X - 6, -70), bag(GAP_X + 7, -72), { type: 'crateStack', x: GAP_X - 2.6, z: -46, rot: 0.2 }, { type: 'crate', x: GAP_X + 2.6, z: -30, rot: 0.5 },
  bag(GAP_X - 5, -11, 0.1, 4), bag(GAP_X + 5, -10.5, -0.1, 4), { type: 'crate', x: 8, z: -9.5, rot: 0.4 }, { type: 'crateStack', x: 37, z: -7, rot: 0.8 },
  { type: 'bunker', x: 95, z: -52, rot: 2.7, w: 7, d: 5 }, bag(108, -22, 0.2, 6), bag(122, -20, -0.2, 6), { type: 'house2', x: 58, z: -112, rot: 0.2, w: 9, d: 7 },
  { type: 'fence', x: 47, z: -104, rot: 0.3, len: 7 }, { type: 'crate', x: 70, z: -92, rot: 0.6 }, bag(76, -9, S, 5), { type: 'crate', x: 80, z: -14, rot: 0.2 },
  bag(-101, -13, 0.5), bag(-118, -14, -0.4), { type: 'crateStack', x: -98, z: -5, rot: 0.3 },
  { type: 'coastgun', x: 122, z: -8.5, rot: -S },
];
const VILLAGE = [[-46, -106, 1.2, 6, 5], [-46, -84, 1.9, 5, 5], [-24, -112, -0.4, 6, 5], [-36, -116, 0.1, 5, 5], [-19, -95, -1.7, 5, 5]].map(([x, z, rot, w, d]) => ({ type: 'hut', x, z, rot, w, d }))
  .concat([{ type: 'fence', x: -52, z: -99, rot: S, len: 6 }, { type: 'crateStack', x: -29, z: -88, rot: 0.3 }, bag(-36, -82), { type: 'crate', x: -26, z: -103, rot: 0.8 }]);
const HARBOUR = [
  { type: 'house2', x: -46, z: 108, rot: 1.9, w: 9, d: 7 }, { type: 'barn', x: -22, z: 114, rot: 0.1, w: 9, d: 7 },
  { type: 'cargo', x: -45, z: 83, rot: 0.1, color: 0, open: true }, { type: 'cargo', x: -23, z: 93, rot: S, color: 1, stack: 2 }, { type: 'cargo', x: -36, z: 117, rot: 0.05, color: 2, open: true },
  { type: 'cargo', x: -52, z: 97, rot: S, color: 3 }, { type: 'crateStack', x: -29, z: 88, rot: 0.3 }, bag(-36, 82), { type: 'crate', x: -27, z: 104, rot: 0.8 },
];
const MID = [
  { type: 'frachter', x: 0, z: 0, rot: 0 }, { type: 'silo', look: 'leuchtturm', x: ISLET.x - 6, z: 0, rot: 0 }, { type: 'house2', x: ISLET.x - 2, z: -15, rot: 0.2, w: 8, d: 6 },
  { type: 'cargo', x: ISLET.x, z: 14, rot: 0.4, color: 1, open: true }, { type: 'bunker', x: 129, z: 0, rot: S, w: 7, d: 5 }, { type: 'cargo', x: 45, z: 5, rot: 0.5, color: 0, open: true },
  { type: 'crateStack', x: 111, z: 6, rot: 0.4 }, { type: 'crateStack', x: 111, z: -6, rot: -0.4 },
];
const SOLID = [...HALF, ...HALF.map((p) => ({ ...p, z: -p.z, rot: p.type === 'coastgun' ? p.rot : Math.PI - (p.rot || 0) })), ...VILLAGE, ...HARBOUR, ...MID];

/** Palmen am Strand: auf dem Saum zwischen Wasser und Wald, mit Abstand zu Wegen und Bauten. */
function palms() {
  const rnd = mulberry32(8128), out = [], paths = [...Object.values(LANES), ...CROSS_PATHS], far = (x, z, r) => paths.every((l) => l.every((p, i) => {
    if (!i) return true;
    const [ax, az] = l[i - 1], dx = p[0] - ax, dz = p[1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - ax - dx * t, z - az - dz * t) > r;
  }));
  for (let i = 0; i < 6000 && out.length < 74; i++) {
    const x = (rnd() - 0.55) * 300, z = (rnd() - 0.5) * 330, s = shore(x, z), h = height(x, z);
    if (s < 5 || s > 17 || h < -0.5 || !far(x, z, 4) || Math.hypot(x - BASES.A.x, Math.abs(z) + BASES.A.z) < 22) continue;
    if (SOLID.some((p) => Math.hypot(p.x - x, p.z - z) < (p.type === 'frachter' ? 42 : 7)) || out.some((p) => Math.hypot(p.x - x, p.z - z) < 6)) continue;
    out.push({ type: 'tree', x, z, rot: rnd() * 6.28 });
  }
  return out;
}
export const PROPS = [...SOLID, ...palms()];
export const SPAWNS = spawnsFor(BASES.A, BASES.B);
export const WALKWAYS = [{ pts: [[-28, -84], [-28, -53]], width: 2.2, lift: 0.3, rails: false }, { pts: [[-28, 84], [-28, 53]], width: 2.6, lift: 0.3, rails: false }];
/** Boote je Seite: am Steg in der Lagune und an der Außenküste. */
export const BOATS = Object.fromEntries([['A', -1], ['B', 1]].map(([k, s]) => [k, [{ x: -23.5, z: 49 * s, yaw: s > 0 ? 0.6 : 2.5 }, { x: -94, z: 118 * s, yaw: s > 0 ? 0.8 : 2.3 }]]));
