// Jungle map layout: bases, lanes, river, temple, props, spawns.
// Pure data + small geometry helpers. Shared by terrain, world, destruct and ai.
// Team A (blue) lives at negative z, team B (red) at positive z.

export let BASES = {
  A: { x: 0, z: -96, radius: 16, height: 3.0 },
  B: { x: 0, z: 96, radius: 16, height: 3.0 },
};

export let TEMPLE = { x: 0, z: 0, radius: 14, height: 4.5, rampRadius: 26 };
export let WEST_RUINS = { x: -55, z: 0, radius: 10, height: 2.5, rampRadius: 18 };

// River runs north-south along the east side. Centre line x(z):
export let RIVER = { baseX: 50, amp: 9, period: 22, halfWidth: 4.5, bankWidth: 6, bedY: -2.6 };
export function riverX(z) { return RIVER.baseX + RIVER.amp * Math.sin(z / RIVER.period); }
export function riverDist(x, z) { return Math.abs(x - riverX(z)); }

// Walkable lanes (polylines). Vegetation keeps them mostly clear, bots use them for routing.
export let LANES = {
  center: [[0, -88], [0, -60], [4, -40], [0, -26], [0, 0], [0, 26], [-4, 40], [0, 60], [0, 88]],
  west:   [[-8, -86], [-38, -64], [-55, -30], [-55, 0], [-55, 30], [-38, 64], [-8, 86]],
  east:   [[8, -86], [32, -62], [47, -40], [62, -16], [62, 16], [47, 40], [32, 62], [8, 86]],
};
export let CROSS_PATHS = [
  [[-55, 0], [-14, 0]],
  [[14, 0], [62, 0]],
  [[-38, -64], [0, -60], [32, -62]],
  [[-38, 64], [0, 60], [32, 62]],
];
export let ALL_PATHS = [...Object.values(LANES), ...CROSS_PATHS];

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  const qx = ax + dx * t - px, qz = az + dz * t - pz;
  return Math.sqrt(qx * qx + qz * qz);
}

/** Distance from (x,z) to the nearest lane/path. */
export function pathDist(x, z) {
  let best = Infinity;
  for (const p of ALL_PATHS) {
    for (let i = 0; i < p.length - 1; i++) {
      const d = segDist(x, z, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]);
      if (d < best) best = d;
    }
  }
  return best;
}

// Strategic points for AI (patrol goals / cover areas).
export let WAYPOINTS = [
  { id: 'temple', x: 0, z: 0, weight: 3 },
  { id: 'templeS', x: 0, z: -20, weight: 1 },
  { id: 'templeN', x: 0, z: 20, weight: 1 },
  { id: 'ruins', x: -55, z: 0, weight: 2 },
  { id: 'ruinsS', x: -52, z: -28, weight: 1 },
  { id: 'ruinsN', x: -52, z: 28, weight: 1 },
  { id: 'riverS', x: 58, z: -18, weight: 1.5 },
  { id: 'riverN', x: 58, z: 18, weight: 1.5 },
  { id: 'midS', x: 0, z: -58, weight: 1 },
  { id: 'midN', x: 0, z: 58, weight: 1 },
  { id: 'westS', x: -36, z: -62, weight: 1 },
  { id: 'westN', x: -36, z: 62, weight: 1 },
  { id: 'eastS', x: 32, z: -62, weight: 1 },
  { id: 'eastN', x: 32, z: 62, weight: 1 },
];

// Spawn points (y is resolved from terrain at runtime).
function ring(cx, cz, r, n, startAngle = 0) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = startAngle + (i / n) * Math.PI * 2;
    pts.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r });
  }
  return pts;
}
export let SPAWNS = {
  A: [...ring(0, -98, 5, 5, 0.3), ...ring(0, -98, 10, 7, 0.1)],
  B: [...ring(0, 98, 5, 5, 0.3), ...ring(0, 98, 10, 7, 0.1)],
};
/** Spawn yaw so a team faces the map centre (yaw 0 looks toward -z). */
export let SPAWN_YAW = { A: Math.PI, B: 0 };

// ---------------------------------------------------------------------------
// Props. Built by js/destruct (all of these are destructible).
// type: crate | crateStack | barrel | hut | wall | fence | tree | tower
// rot: yaw in radians. material for walls: 'stone' | 'wood' | 'sandbag'
// Positions are listed for team A's half (z < 0) and mirrored for team B.
// ---------------------------------------------------------------------------
const HALF = [
  // Base A
  { type: 'hut', x: -11, z: -92, rot: 0.2, w: 6, d: 5 },
  { type: 'hut', x: 12, z: -94, rot: -0.3, w: 5, d: 5 },
  { type: 'tower', x: 0, z: -84, rot: 0 },
  { type: 'crateStack', x: -5, z: -86, rot: 0.4 },
  { type: 'crateStack', x: 6, z: -87, rot: -0.2 },
  { type: 'wall', x: -14, z: -80, rot: 0.3, len: 6, h: 1.3, material: 'sandbag' },
  { type: 'wall', x: 14, z: -80, rot: -0.3, len: 6, h: 1.3, material: 'sandbag' },
  { type: 'barrel', x: 9, z: -89, rot: 0 },
  { type: 'barrel', x: -8, z: -97, rot: 0 },
  // Centre lane approach
  { type: 'wall', x: -3, z: -50, rot: 0, len: 5, h: 1.2, material: 'sandbag' },
  { type: 'crate', x: 5, z: -46, rot: 0.6 },
  { type: 'crateStack', x: -6, z: -38, rot: 0.1 },
  { type: 'fence', x: 8, z: -32, rot: 1.2, len: 7 },
  { type: 'barrel', x: -4, z: -34, rot: 0 },
  // Temple surroundings (south side)
  { type: 'wall', x: -10, z: -16, rot: 0, len: 7, h: 2.2, material: 'stone' },
  { type: 'wall', x: 10, z: -16, rot: 0, len: 7, h: 2.2, material: 'stone' },
  { type: 'wall', x: -17, z: -6, rot: Math.PI / 2, len: 6, h: 2.0, material: 'stone' },
  { type: 'wall', x: 17, z: -6, rot: Math.PI / 2, len: 6, h: 2.0, material: 'stone' },
  { type: 'crate', x: -4, z: -12, rot: 0.3 },
  { type: 'crate', x: 6, z: -11, rot: -0.5 },
  // West lane + ruins
  { type: 'hut', x: -44, z: -55, rot: 0.9, w: 5, d: 4 },
  { type: 'fence', x: -30, z: -66, rot: -0.6, len: 8 },
  { type: 'crateStack', x: -50, z: -40, rot: 0.3 },
  { type: 'wall', x: -60, z: -14, rot: 0.1, len: 6, h: 2.4, material: 'stone' },
  { type: 'wall', x: -48, z: -10, rot: -0.2, len: 5, h: 1.8, material: 'stone' },
  { type: 'wall', x: -64, z: -4, rot: Math.PI / 2, len: 5, h: 2.6, material: 'stone' },
  { type: 'barrel', x: -52, z: -22, rot: 0 },
  // East lane + river
  { type: 'hut', x: 28, z: -56, rot: -0.7, w: 5, d: 5 },
  { type: 'crateStack', x: 40, z: -46, rot: 0.5 },
  { type: 'fence', x: 66, z: -24, rot: 1.4, len: 7 },
  { type: 'wall', x: 60, z: -8, rot: 0.2, len: 5, h: 1.3, material: 'sandbag' },
  { type: 'crate', x: 68, z: -12, rot: 0.1 },
  { type: 'barrel', x: 44, z: -30, rot: 0 },
  // Destructible palms / jungle trees near lanes
  { type: 'tree', x: -14, z: -70, rot: 0 },
  { type: 'tree', x: 16, z: -68, rot: 1 },
  { type: 'tree', x: -26, z: -44, rot: 2 },
  { type: 'tree', x: 22, z: -36, rot: 3 },
  { type: 'tree', x: -40, z: -22, rot: 4 },
  { type: 'tree', x: 36, z: -20, rot: 5 },
  { type: 'tree', x: -20, z: -24, rot: 0.5 },
  { type: 'tree', x: 72, z: -40, rot: 1.5 },
  { type: 'tree', x: -68, z: -36, rot: 2.5 },
  // Large multi-storey structures (built by js/destruct; vegetation keeps clear by w/d)
  { type: 'house2', x: -30, z: -36, rot: 0.35, w: 9, d: 7 },
  { type: 'bunker', x: 18, z: -44, rot: -0.25, w: 7, d: 5 },
  // Water tower at each base (topples when its legs break, tank bursts)
  { type: 'watertower', x: 17, z: -104, rot: 0.3 },
  // Propane gas tanks (vent and rocket around when shot, then explode)
  { type: 'gastank', x: -9, z: -90, rot: 0.4 },
  { type: 'gastank', x: 13, z: -88, rot: 1.2 },
  { type: 'gastank', x: -41, z: -53, rot: 0 },
  { type: 'gastank', x: 26, z: -54, rot: 2 },
  { type: 'gastank', x: -27, z: -33, rot: 0.8 },
  { type: 'gastank', x: 15, z: -41, rot: 0.1 },
  // Extra explosive barrels near cover (chain reactions)
  { type: 'barrel', x: -11.5, z: -48, rot: 0 },
  { type: 'barrel', x: -12.6, z: -48.6, rot: 0 },
  { type: 'barrel', x: 7, z: -14, rot: 0 },
  { type: 'barrel', x: -46, z: -54, rot: 0 },
  { type: 'barrel', x: -45, z: -56.5, rot: 0 },
  { type: 'barrel', x: 30, z: -52, rot: 0 },
  { type: 'barrel', x: 61, z: -10, rot: 0 },
  { type: 'barrel', x: -58, z: -12, rot: 0 },
];

// Centre-line props (not mirrored).
const CENTER = [
  { type: 'wall', x: -36, z: 0, rot: Math.PI / 2, len: 6, h: 1.3, material: 'sandbag' },
  { type: 'wall', x: 36, z: 0, rot: Math.PI / 2, len: 6, h: 1.3, material: 'sandbag' },
  { type: 'crateStack', x: -24, z: 3, rot: 0.2 },
  { type: 'crateStack', x: 26, z: -3, rot: -0.4 },
  { type: 'wall', x: -55, z: 6, rot: 0, len: 4, h: 2.0, material: 'stone' },
  { type: 'barrel', x: 30, z: 4, rot: 0 },
  { type: 'barrel', x: -30, z: -4, rot: 0 },
];

function mirror(p) {
  return { ...p, z: -p.z, rot: Math.PI - p.rot };
}

export let PROPS = [...HALF, ...HALF.map(mirror), ...CENTER];

// ---------------------------------------------------------------------------
// Map switching. The jungle data above is the default; another map replaces these live
// bindings via applyMap(def) BEFORE the height grid and the world are built (main.js).
// def may contain any of the exported names above plus:
//   id, height(x, z) (custom terrain height), FLAGS (conquest flags [{id, name, x, z}]).
// ---------------------------------------------------------------------------
export let MAP_ID = 'jungle';
export let MAP_HEIGHT = null;
export let FLAGS = [
  { id: 'A', name: 'Ruinen', x: -55, z: 0 },
  { id: 'B', name: 'Tempel', x: 0, z: 0 },
  { id: 'C', name: 'Fluss', x: riverX(0) + 10, z: 0 },
];

export function applyMap(def) {
  if (!def) return;
  MAP_ID = def.id || MAP_ID;
  if (def.height) MAP_HEIGHT = def.height;
  if (def.BASES) BASES = def.BASES;
  if (def.TEMPLE) TEMPLE = def.TEMPLE;
  if (def.WEST_RUINS) WEST_RUINS = def.WEST_RUINS;
  if (def.RIVER) RIVER = def.RIVER;
  if (def.LANES) LANES = def.LANES;
  if (def.CROSS_PATHS) CROSS_PATHS = def.CROSS_PATHS;
  if (def.LANES || def.CROSS_PATHS) ALL_PATHS = [...Object.values(LANES), ...CROSS_PATHS];
  if (def.WAYPOINTS) WAYPOINTS = def.WAYPOINTS;
  if (def.SPAWNS) SPAWNS = def.SPAWNS;
  if (def.SPAWN_YAW) SPAWN_YAW = def.SPAWN_YAW;
  if (def.PROPS) PROPS = def.PROPS;
  if (def.FLAGS) FLAGS = def.FLAGS;
}
