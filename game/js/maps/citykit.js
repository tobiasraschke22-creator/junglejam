// Shared building blocks for the Berlin-family maps (berlin, berlin-hof, -park, -site, -winter, -spree):
// plan helpers (buildings from world rectangles, symmetric placement), terrain height from a road list,
// and cityMap(), which fills every field applyMap() needs so a variant only states what is different.
// Pure data + math, no three.js. Layout rule: team A is at the negative end of its spawn axis (see each map).

export const LIMIT = 114;                 // playable half size
export const R = (x0, x1, z0, z1, extra) => ({ x0, x1, z0, z1, ...extra });
export const sstep = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Signed distance (m) to a rectangle: < 0 inside. */
export function rectDist(r, x, z) {
  const dx = Math.max(r.x0 - x, x - r.x1), dz = Math.max(r.z0 - z, z - r.z1);
  return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
}

/** Apartment block from a world rectangle; `front` = direction the front facade (shop doors) looks: '+z' '-z' '+x' '-x'. */
export function bld(x0, x1, z0, z1, front, style, floors) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, X = x1 - x0, Z = z1 - z0;
  const rot = { '+z': 0, '+x': Math.PI / 2, '-z': Math.PI, '-x': -Math.PI / 2 }[front];
  const alongX = front === '+z' || front === '-z';
  return { type: 'apt', x: cx, z: cz, rot, w: alongX ? X : Z, d: alongX ? Z : X, floors, style, front };
}
const FLIP = { '+z': '-z', '-z': '+z', '+x': '-x', '-x': '+x' };
/** Same block in all mirror images (mx: x -> -x, mz: z -> -z). Fronts turn with the mirror. */
export function bldSym(x0, x1, z0, z1, front, style, floors, { mx = true, mz = true } = {}) {
  const out = [bld(x0, x1, z0, z1, front, style, floors)];
  const fx = (f) => (f === '+x' || f === '-x' ? FLIP[f] : f), fz = (f) => (f === '+z' || f === '-z' ? FLIP[f] : f);
  if (mx) out.push(bld(-x1, -x0, z0, z1, fx(front), style, floors));
  if (mz) out.push(bld(x0, x1, -z1, -z0, fz(front), style, floors));
  if (mx && mz) out.push(bld(-x1, -x0, -z1, -z0, fz(fx(front)), style, floors));
  return out;
}

/** Plan collector: add(type,x,z,rot,extra); sym() places a prop in the mirror images (rot follows the mirror). */
export function createPlan() {
  const props = [];
  const add = (type, x, z, rot = 0, extra = {}) => { props.push({ type, x, z, rot, ...extra }); };
  // rot is a yaw. Props with a front / back (local z: benches, bus stops): mirroring x turns it to -rot, mirroring z to PI - rot.
  // arm: true = props whose local +x is asymmetric (lamp arm, crane jib): x -> PI - rot, z -> -rot.
  const sym = (type, x, z, rot = 0, extra = {}, { mx = true, mz = true, arm = false } = {}) => {
    const rx = arm ? Math.PI - rot : -rot, rz = arm ? -rot : Math.PI - rot, rb = arm ? Math.PI + rot : rot - Math.PI;
    add(type, x, z, rot, extra);
    if (mx) add(type, -x, z, rx, extra);
    if (mz) add(type, x, -z, rz, extra);
    if (mx && mz) add(type, -x, -z, rb, extra);
  };
  /** Props along a straight line, `step` metres apart (inclusive ends). */
  const line = (type, x0, z0, x1, z1, step, rot = 0, extra = {}) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step));
    for (let i = 0; i <= n; i++) add(type, x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, rot, extra);
  };
  return { props, add, sym, line };
}

/** Spawn grid [{x,z}] of nx * nz points over a rectangle. */
export function spawnGrid(x0, x1, z0, z1, nx, nz) {
  const out = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) out.push({ x: x0 + ((x1 - x0) * i) / Math.max(1, nx - 1), z: z0 + ((z1 - z0) * j) / Math.max(1, nz - 1) });
  return out;
}

/**
 * Terrain height of a city map: flat roads, footways 12 cm higher (kerb), a berm at the rim, `extra(x, z)` for
 * map features (mounds, pits, canal ...), added on top of the ground.
 */
export function makeHeight(roads, extra = null) {
  const roadDist = (x, z) => { let d = 1e9; for (const r of roads) d = Math.min(d, rectDist(r, x, z)); return d; };
  return (x, z) => {
    let h = 0.12 * sstep(0.0, 0.9, roadDist(x, z));
    h += 0.015 * Math.sin(x * 0.31 + z * 0.17) * Math.cos(z * 0.23 - x * 0.11);
    if (extra) h += extra(x, z);
    const edge = Math.max(Math.abs(x), Math.abs(z));
    h += sstep(LIMIT - 1.5, LIMIT + 4, edge) * 6;
    return h;
  };
}

const NONE = { x: 0, z: 0, radius: 0, height: 0, rampRadius: 0 };
/**
 * Complete map definition for applyMap(). Given: id, label, description, CITY (ground plan), PROPS, WAYPOINTS, LANES,
 * CROSS_PATHS, FLAGS (max 3: the flag shaders hold three), SPAWNS, SPAWN_YAW, height, optional BASES, RIVER, FEATURES.
 */
export function cityMap(d) {
  return {
    family: 'berlin', FEATURES: {}, CROSS_PATHS: [], LANES: {},
    BASES: { A: { x: 0, z: -96, radius: 16, height: 0 }, B: { x: 0, z: 96, radius: 16, height: 0 } },
    TEMPLE: NONE, WEST_RUINS: NONE,
    RIVER: { baseX: 10000, amp: 0, period: 1, halfWidth: 0, bankWidth: 0, bedY: -2.6 },
    ...d,
    CITY: { UBAHN: [], LIMIT, marks: 'dash', lawn: [], dirt: [], dirtTint: [1, 1, 1], snow: 0, skyline: true, ...d.CITY },
  };
}
