// Staudamm (Karte "gebirge"): ALL numbers of the dam event in one place. The map overrides single values with
// FEATURES.dam = { x, z, rot, len, height, valley: { path, halfWidth }, ... } (anything missing falls back to DAM).
// Frame of the dam: local +x runs along the wall (prop rotation `rot` as for every destruct prop), local +z is DOWNSTREAM.
import { MAP } from '../../config.js';
import { FEATURES, DAM as MAP_DAM, VALLEY, riverX } from '../../maps/active.js';

export const DAM = {
  x: 0, z: 0, rot: 0,                 // crest centre (world) and rotation
  len: 60, height: 16,                // wall length (valley width + abutments), height above the lowest ground under it
  crest: 3.2, base: 9.5,              // thickness at the top / at the foot (gravity dam, vertical lake side)
  rowH: 2.7, colW: 4,                 // block grid (rows x columns of concrete blocks, one collider each)
  sink: 0.8,                          // foundation depth below the lowest ground
  // ---- damage (structure damage of explosions: tank shell 1100, rocket 520, artillery 800, grenade 260)
  hp: 6600,                           // = 6 tank shells
  weaponK: { rpg: 5, artillery: 1.2 },// rocket x5 -> about 2.5 rockets; weapons not listed count 1
  bulletK: 0.02,                      // bullets / rams barely count
  // ---- timer: breaks by itself after this much running match time (not in sandbox)
  breakAfter: 480, warnBefore: 25,
  // ---- break
  breachW: 26, breachX: 0,            // width of the hole and its local centre (damage point moves it)
  openSecs: 1.8,                      // columns fall from the centre outwards within this time
  // ---- flood
  valley: { path: null, halfWidth: 24 },   // path: [[x,z],...] downstream of the wall (null = from the map's VALLEY along the river, else straight 170 m along local +z)
  flood: {
    delay: 2.0,                       // s between the break and the first rise
    secs: 60,                         // time until the last row has reached the target
    rise: 3.6,                        // target height above the valley floor (thalweg) in m ...
    top: null,                        // ... or an absolute target height (world Y); the map's VALLEY.floodLevel x levelFrac wins over `rise`
    levelFrac: 0.35,                  // share of VALLEY.floodLevel (the ceiling) the water reaches: bridge decks stay dry, the floor is wadeable, the river bed is deep
    front: 0.35,                      // part of `secs` the wave needs to run down the whole valley
    deep: 1.35,                       // depth in m from which water blocks (shallower = walkable + slow)
    rowStep: 4, crossStep: 2,         // mesh resolution
    navPeriod: 2, navStep: 0.12,      // navChanged at most every 2 s, only for rows whose water rose by this much (m)
    rescueAfter: 20, rescueSpeed: 5,  // s under deep water until the climb out starts, climb speed (m/s)
  },
};

let cache = null;
/**
 * The dam definition of the active map (null if the map has none). Resolved once, after applyMap().
 * Sources, later wins: DAM defaults above < map data (maps/<id>/dam.js: DAM, VALLEY via maps/active.js) < FEATURES.dam = { ... } (any key).
 */
export function damConfig() {
  if (cache) return cache;
  const md = MAP_DAM, f = FEATURES.dam;
  if (!md && !f) return null;
  const o = typeof f === 'object' ? f : {};
  const fromMap = md ? { x: md.x, z: md.z, rot: md.yaw || 0, len: md.length + 6, crestY: md.crestY, base: md.thickness, crest: Math.min(DAM.crest, md.thickness * 0.45) } : {};
  const c = { ...DAM, ...fromMap, ...o, weaponK: { ...DAM.weaponK, ...o.weaponK }, valley: { ...DAM.valley, ...o.valley }, flood: { ...DAM.flood, ...o.flood } };
  if (!c.valley.path) {
    const s = Math.sin(c.rot), co = Math.cos(c.rot), d0 = c.base / 2 + 2;
    if (VALLEY && md) {
      // follow the river centre line (flows toward +z) from the dam to the end of the valley
      const z1 = Math.min(VALLEY.zTo, MAP.size / 2 - 6), pts = [];
      for (let z = md.z + d0; z < z1; z += 20) pts.push([riverX(z), z]);
      pts.push([riverX(z1), z1]);
      c.valley.path = pts;
      if (o.valley?.halfWidth == null) c.valley.halfWidth = VALLEY.floorHalfWidth + 12;
      if (c.flood.top == null && o.flood?.rise == null) c.flood.top = VALLEY.floodLevel * c.flood.levelFrac;
    } else c.valley.path = [0, 1, 2, 3, 4].map((i) => { const d = d0 + i * 42; return [c.x + s * d, c.z + co * d]; });
  }
  cache = c;
  return c;
}
