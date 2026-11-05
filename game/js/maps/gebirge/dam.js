// Gebirge dam, reservoir and valley layout (pure data, no geometry). The dam itself is built later (js/levolution/, ausbaustufe 10 E3/E4);
// terrain.js already shapes the gorge (abutment hills left and right of the gap) and the reservoir basin north of it.
// Axes: the river runs north -> south; the dam closes the gorge along the x axis at z = DAM.z. y = world height (water level -1.2).
export const DAM = {
  x: -32, z: -118,        // centre of the crest (river centre x at z = -118)
  yaw: 0,                 // wall axis along x
  length: 46,             // gap between the abutment hills (x from -55 to -9)
  thickness: 7,           // wall depth along z
  baseY: -2.6,            // river bed
  crestY: 11,             // top of the wall (the abutment hills are 14-26 m high there)
  west: { x: -55, z: -121 }, east: { x: -9, z: -121 },   // abutment contact points
};

/** Dry reservoir bowl north of the dam (walkable meadow with the river in it). A lake would fill it up to `level`. */
export const RESERVOIR = {
  cx: -26, cz: -168, rx: 32, rz: 50,   // ellipse
  floorY: -0.3,                         // lowest dry ground
  level: 5.0,                           // brim height a lake could reach without spilling (rims are 8-17 m above the floor)
};

/** River valley below the dam, for the flood: centre line from the dam to the south edge, flat floor half width, flood ceiling. */
export const VALLEY = {
  zFrom: -118, zTo: 234,
  floorHalfWidth: 28,     // flat valley floor (m from the river centre) at 1.8 .. 4 m above the water
  floodLevel: 6.0,        // water height at which the whole floor is under water
  villagesBelow: ['staudorf', 'brueckeW', 'brueckeO', 'muehle'],
  flags: ['A', 'C', 'E'],  // conquest flag ids standing in the flood zone
};
