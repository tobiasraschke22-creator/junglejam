// Frontlinie Nord, ground plan (pure data, no geometry). Concept and zone sketch: CONCEPT.md in this folder.
// 960 x 960 m (about 15 x the jungle). x runs west -> east: team A (Jaguare, blue) camps in the west on farmland, team B (Kobras, red)
// in the east behind the small town. A river winds from north to south through the middle; mountains close the north and south edge.
// Lanes, bases, posts and the river are point-symmetric (x, z) -> (-x, -z); the character of the two halves is not (farmland vs. town).
export const SIZE = 960;

/** River centre x(z) = 44 sin(z / 150): one S-curve over the map (x = 0 at z = 0). Bed -2.8, water level -1.2 (config MAP). */
export const RIVER = { baseX: 0, amp: 44, period: 150, halfWidth: 8, bankWidth: 12, bedY: -2.8 };
/** Ford bed height (water 0.15 m deep: wadable, vehicles may cross). */
export const FORD_Y = -1.35;

export const BASES = {
  A: { x: -392, z: -24, radius: 24, height: 0 },   // height 0 = filled in by terrain.js from the local ground
  B: { x: 392, z: 24, radius: 24, height: 0 },
};

/** The 3 posts (Stuetzpunkte); the Frontlinie mode takes them in this order: west, middle, east. Conquest uses the same list. */
export const FLAGS = [
  { id: 'A', name: 'Weidenhof', x: -215, z: 30 },
  { id: 'B', name: 'Flussmühle', x: -26, z: 0 },
  { id: 'C', name: 'Marktplatz', x: 215, z: -30 },
];

/** River crossings along z: bridges (timber road bridges, extras.js) and fords (shallow bed, terrain.js). */
export const BRIDGES = [{ id: 'nord', z: -250 }, { id: 'mitte', z: 0 }, { id: 'sued', z: 250 }];
export const FORDS = [{ id: 'nordfurt', z: -125 }, { id: 'suedfurt', z: 125 }];

/** Helicopter pads (flat 9 m discs, vehicles are placed later): one at each base and one forward pad per team. yaw faces the map centre. */
export const HELI_PADS = [
  { team: 'A', id: 'basis', x: -392, z: -72, yaw: -Math.PI / 2 }, { team: 'A', id: 'vorn', x: -262, z: -34, yaw: -Math.PI / 2 },
  { team: 'B', id: 'basis', x: 392, z: 72, yaw: Math.PI / 2 }, { team: 'B', id: 'vorn', x: 292, z: 62, yaw: Math.PI / 2 },
];

/** Zones (soft masks in terrain.js): the town block, forest ellipses (the mirrored ones are added by terrain.js) and the farmland rest. */
export const TOWN = { x0: 150, x1: 335, z0: -165, z1: 175, soft: 30 };
export const FORESTS = [
  { x: -30, z: -215, rx: 190, rz: 75 }, { x: 260, z: -255, rx: 120, rz: 60 }, { x: -300, z: 150, rx: 55, rz: 50 },
  { x: -300, z: -250, rx: 70, rz: 40 }, { x: -150, z: -60, rx: 40, rz: 45 },
];

const rot = (pts) => pts.map(([x, z]) => [-x, -z]);

/** Lane polylines (bots route along them, the terrain flattens them into roads). center = straight over the middle bridge. */
const NORTH = [[-392, -24], [-350, -90], [-300, -150], [-240, -200], [-170, -232], [-100, -244], [-44, -250], [30, -238], [110, -210], [180, -170], [240, -110], [300, -50], [350, -4], [392, 24]];
const MAIN_A = [[-392, -24], [-340, -12], [-280, 10], [-215, 30], [-150, 26], [-90, 14], [-45, 4], [0, 0]];
// The AI knows the lane names west / center / east only: here west = north route, center = main road, east = south route.
export const LANES = {
  center: [...MAIN_A, ...rot(MAIN_A).reverse().slice(1)],
  west: NORTH,
  east: rot(NORTH).reverse(),
};
const FORD_N = [[-240, -200], [-190, -170], [-120, -150], [-60, -135], [-33, -125], [20, -120], [80, -135], [140, -160], [180, -170]];
const LINK_W = [[-215, 30], [-230, -60], [-210, -130], [-190, -170]];
const LINK_T = [[150, -26], [190, -60], [240, -110]];
export const CROSS_PATHS = [FORD_N, rot(FORD_N), LINK_W, rot(LINK_W), LINK_T, rot(LINK_T)];

/** Mountain ridges as soft bands (terrain.js): north and south edge, east and west rim (the rim is lower around the bases). */
export const MOUNTAIN = { startZ: 330, fullZ: 410, rimStart: 425, rimFull: 465 };
