// Levolution (Berlin): the Fernsehturm on Alexanderplatz can be brought down once per round. Shared numbers.
export const TOWER = {
  x: -10, z: -70,                // base position (free spot on the square, clear of props)
  hp: 4500,                      // structure damage pool: ~5 tank shells, ~9 rockets, 1 artillery strike + 1 shell, ~18 grenades
  bulletK: 0.02,                 // bullets count barely
  stumpH: 15,                    // foundation that stays standing
  segLen: 16,                    // three shaft sections above the stump (15..63)
  collarTop: 63,
  sphereY: 70, sphereR: 7.2,
  mastY0: 77.2, mastTop: 100,
  fall: { x: -0.15, z: 0.99 },   // toppling direction: north, slightly west (over flag A, onto the Hinterhof houses)
};
/** Where the square tears open (sphere impact) and the U-Bahn tunnel below it. */
export const BREACH = { x: -17, z: -63, rf: 6.2, rc: 14, zScale: 0.72, floorY: -4.2 };
export const TUNNEL = {
  zc: -62, half: 4.0, floorY: -4.2, roofT: 0.55,
  west: [-38, -31], east: [3, 18],        // roofed stubs left and right of the open breach
};
export const TL = { sphereOff: 0.6, chainStart: 1.2, release: 3.4, end: 16 };   // seconds after the trigger
