// Gebirge ground plan (pure data): size, river, bases, flags, villages, lanes, ridges and passes.
// 480 x 480 m (about 4.2 x the playable jungle area). Team A (blue) lives in the north-west corner, team B (red) in the south-east
// corner; the map is point-symmetric (x, z) -> (-x, -z) except for the dam / reservoir in the north (dam.js).
export const SIZE = 480;

/** River centre x(z) = 32 sin(z / 75): an S-curve through the long central valley (dam at its north bend, see dam.js). */
export const RIVER = { baseX: 0, amp: 32, period: 75, halfWidth: 5, bankWidth: 9, bedY: -2.6 };

export const BASES = {
  A: { x: -100, z: -195, radius: 20, height: 0 },   // height 0 = filled in by terrain.js from the local ground
  B: { x: 100, z: 195, radius: 20, height: 0 },
};

/** Conquest flags (5, shader arrays hold 5). */
export const FLAGS = [
  { id: 'A', name: 'Staudamm', x: -44, z: -94 },
  { id: 'B', name: 'Westdorf', x: -122, z: -22 },
  { id: 'C', name: 'Talbrücke', x: 0, z: 0 },
  { id: 'D', name: 'Ostdorf', x: 122, z: 22 },
  { id: 'E', name: 'Mühle', x: 62, z: 92 },
];

/** Villages: pad (terrace) radius r, houses are placed by villages.js. n = number of compounds. */
export const VILLAGES = [
  { id: 'westdorf', x: -122, z: -22, r: 24, n: 9, rot: 0.3 },
  { id: 'ostdorf', x: 122, z: 22, r: 24, n: 9, rot: 0.3 + Math.PI },
  { id: 'nordhang', x: -122, z: -132, r: 17, n: 5, rot: -0.4 },
  { id: 'suedhang', x: 122, z: 132, r: 17, n: 5, rot: -0.4 + Math.PI },
  { id: 'staudorf', x: -54, z: -62, r: 16, n: 5, rot: 0.9 },
  { id: 'muehle', x: 54, z: 62, r: 16, n: 5, rot: 0.9 + Math.PI },
  { id: 'brueckeW', x: -34, z: 26, r: 14, n: 3, rot: 0.2 },
  { id: 'brueckeO', x: 34, z: -26, r: 14, n: 3, rot: 0.2 + Math.PI },
];

/** Ridges: polyline, half width (m), peak height above the ground (m). Passes (saddles) cut them where roads cross. */
export const RIDGES = [
  { pts: [[-72, -140], [-84, -100], [-82, -40], [-86, 40], [-80, 100], [-62, 128]], w: 24, peak: 40 },   // Westkamm
  { pts: [[72, 140], [84, 100], [82, 40], [86, -40], [80, -100], [62, -128]], w: 24, peak: 40 },          // Ostkamm
  { pts: [[-80, -127], [-55, -121]], w: 20, peak: 26 },                                      // dam: west abutment hill
  { pts: [[-9, -121], [20, -123], [62, -128]], w: 20, peak: 26 },                                         // dam: east abutment hill
  { pts: [[-55, -121], [-62, -160], [-58, -205]], w: 14, peak: 17 },                                       // reservoir west rim
  { pts: [[-9, -121], [6, -160], [14, -205]], w: 14, peak: 17 },                                          // reservoir east rim
  { pts: [[-198, -130], [-194, 0], [-198, 130]], w: 38, peak: 62 },                                        // west edge massif
  { pts: [[198, 130], [194, 0], [198, -130]], w: 38, peak: 62 },                                           // east edge massif
  { pts: [[140, -178], [182, -150]], w: 38, peak: 52 },                                                    // north-east massif
  { pts: [[-140, 178], [-182, 150]], w: 38, peak: 52 },                                                   // south-west massif
  { pts: [[-150, -170], [-175, -150]], w: 24, peak: 30 },                                                  // north-west shoulder (behind base A)
  { pts: [[150, 170], [175, 150]], w: 24, peak: 30 },                                                      // south-east shoulder (behind base B)
];
export const PASSES = [
  { x: -83, z: -90, r: 15 }, { x: -88, z: 40, r: 15 }, { x: 83, z: 90, r: 15 }, { x: 88, z: -40, r: 15 },   // Westkamm / Ostkamm
  { x: -61, z: -172, r: 12 }, { x: 8, z: -176, r: 12 },                                                   // reservoir rims (road A -> east lane)
];

/** Lane polylines (bots route along them, the terrain flattens them into roads). */
export const LANES = {
  west: [[-100, -190], [-112, -150], [-125, -100], [-132, -60], [-122, -22], [-118, 20], [-112, 70], [-100, 120], [-70, 158], [-20, 176], [40, 182], [95, 190]],
  center: [[-100, -190], [-106, -150], [-112, -112], [-104, -94], [-86, -88], [-70, -76], [-54, -64], [-44, -40], [-30, -30], [-12, -10], [0, 0], [12, 10], [30, 30], [44, 40], [54, 64], [70, 76], [86, 88], [104, 94], [112, 112], [106, 150], [100, 190]],
  east: [[-100, -190], [-61, -172], [-26, -190], [8, -176], [50, -160], [100, -140], [125, -100], [128, -60], [122, -22], [122, 22], [118, 60], [112, 110], [100, 150], [100, 190]],
};
export const CROSS_PATHS = [
  [[-125, -100], [-104, -92], [-86, -88]],      // west lane -> centre valley over the north Westkamm pass
  [[-54, -64], [-46, -80], [-44, -94]],         // Staudorf -> Staudamm flag
  [[-122, 40], [-88, 40], [-50, 42], [-30, 30]], // west lane -> centre over the south Westkamm pass
  [[125, 100], [104, 92], [86, 88]],            // east lane -> centre valley over the south Ostkamm pass
  [[54, 64], [46, 80], [44, 94]],               // Muehle village -> Muehle flag
  [[122, -40], [88, -40], [50, -42], [30, -30]], // east lane -> centre over the north Ostkamm pass
  [[-122, -22], [-100, -22], [-86, -30]],        // Westdorf stub toward the ridge
  [[122, 22], [100, 22], [86, 30]],              // Ostdorf stub toward the ridge
];
