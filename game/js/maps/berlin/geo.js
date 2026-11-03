// Berlin map: ground plan as plain rectangles (roads, squares, courtyards) + terrain height.
// Shared by the layout (props, nav hints) and the world builder (ground painting).
// Coordinates: metres, map centre (0,0), team A south (z < 0), team B north (z > 0).

export const LIMIT = 114;           // playable half size

const R = (x0, x1, z0, z1) => ({ x0, x1, z0, z1 });

/** Asphalt roadways (8 m wide, kerb + 3 m footway on both sides come from the ground painter). */
export const ROADS = [
  { ...R(56, 64, -124, 124), name: 'Ostallee', ax: 'z' },
  { ...R(-64, -56, -124, 124), name: 'Westallee', ax: 'z' },
  { ...R(-56, 56, 26, 34), name: 'Querstrasse N', ax: 'x' },
  { ...R(-56, 56, -34, -26), name: 'Querstrasse S', ax: 'x' },
];

/** Cobbled / paved open areas. */
export const SQUARES = [
  { ...R(-40, 40, -76, -37), name: 'Alexanderplatz', cx: 0, cz: -56 },
  { ...R(-40, 40, 37, 76), name: 'Brunnenplatz', cx: 0, cz: 56 },
  { ...R(-40, 40, -124, -88), name: 'Vorplatz S', cx: 0, cz: -100 },
  { ...R(-40, 40, 88, 124), name: 'Vorplatz N', cx: 0, cz: 100 },
  { ...R(-9, 9, -90, -74), name: 'Zufahrt S' },
  { ...R(-9, 9, 74, 90), name: 'Zufahrt N' },
  { ...R(-9, 9, -9, 9), name: 'Hinterhof' },
  { ...R(-39, -23, -23, 23), name: 'Promenade W' },
  { ...R(23, 39, -23, 23), name: 'Promenade O' },
];

/** U-Bahn entrances: ramp runs from (x,z) along direction dir (+1/-1 on z) down by `depth`, then a flat pad. */
export const UBAHN = [
  { x: -31, z: -17, dir: 1, ramp: 8, pad: 7, w: 5, depth: 1.05 },
  { x: 31, z: 17, dir: -1, ramp: 8, pad: 7, w: 5, depth: 1.05 },
];

const sstep = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Signed distance (m) to a rectangle: < 0 inside. */
export function rectDist(r, x, z) {
  const dx = Math.max(r.x0 - x, x - r.x1), dz = Math.max(r.z0 - z, z - r.z1);
  return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
}
export function roadDist(x, z) {
  let d = 1e9;
  for (const r of ROADS) d = Math.min(d, rectDist(r, x, z));
  return d;
}
export const inRect = (r, x, z, m = 0) => x >= r.x0 - m && x <= r.x1 + m && z >= r.z0 - m && z <= r.z1 + m;

/** Depth of the U-Bahn cut at (x,z): 0 .. depth (positive = down). */
export function ubahnDepth(x, z) {
  let best = 0;
  for (const u of UBAHN) {
    const t = (z - u.z) * u.dir;                       // distance along the ramp
    const side = 1 - sstep(u.w / 2 - 0.2, u.w / 2 + 0.9, Math.abs(x - u.x));
    if (side <= 0 || t < -1) continue;
    const prof = Math.min(1, Math.max(0, t) / u.ramp);
    const end = 1 - sstep(u.ramp + u.pad, u.ramp + u.pad + 1.2, t);
    best = Math.max(best, u.depth * prof * side * end);
  }
  return best;
}

/** Terrain height of the city: flat roads, footways 12 cm higher (kerb), sunken U-Bahn ramps, a berm at the rim. */
export function cityHeight(x, z) {
  const rd = roadDist(x, z);
  let h = 0.12 * sstep(0.0, 0.9, rd);
  h += 0.015 * Math.sin(x * 0.31 + z * 0.17) * Math.cos(z * 0.23 - x * 0.11);
  h -= ubahnDepth(x, z);
  const edge = Math.max(Math.abs(x), Math.abs(z));
  h += sstep(LIMIT - 1.5, LIMIT + 4, edge) * 6;
  return h;
}
