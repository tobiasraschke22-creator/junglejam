// Neonviertel: street props (U-Bahn hall, Hochbahn, lamps, parked cars, street kitchens, vending machines, lantern strings,
// cable bundles over the streets, steam gullies, yard gates and cover). Pure data; builders live in destruct/b-neon-*.js and b-city-*.js.
import { BUILDINGS } from './plan.js';

export const STREET_PROPS = [];
const add = (type, x, z, rot = 0, extra = {}) => STREET_PROPS.push({ type, x, z, rot, ...extra });
const PI = Math.PI;
let seed = 777;
const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const CARS = [0x1b1b22, 0x7a1f3d, 0x203f6b, 0xd8d8de, 0x2a6b63, 0xb8a03a, 0x55206b, 0x8a8f99];
let ci = 0;
const car = (x, z, rot) => add('car', x, z, rot, { color: CARS[ci++ % CARS.length] });

// ---- the two big structures
add('nmetro', 0, 0);
add('nviaduct', 0, 0);
for (const [x, z, rot, y] of [[-9.9, -5, PI / 2], [-9.9, 5, PI / 2], [9.9, -5, -PI / 2], [9.9, 5, -PI / 2], [-5, 9.9, PI], [5, 9.9, PI], [-5, -9.9, 0], [5, -9.9, 0]].map((a) => [...a, -1.3])) {
  add('nband', x, z, rot, { y, w: 3.4, h: 0.6, c1: (x + z + 8) % 2 ? 1 : 0, c2: 5 });                   // station name boards in the hall
}
for (const [x, z, rot] of [[-9.4, -7.5, PI / 2], [-9.4, 7.5, PI / 2], [9.4, -7.5, -PI / 2], [9.4, 7.5, -PI / 2]]) add('nvend', x, z, rot, { c: 1 });

// ---- street lamps (cones + pools at night) along the avenue footways and the cross streets
for (let z = -70; z <= 70; z += 20) { if (Math.abs(z) < 14) continue; add('lamp', 6.2, z, 0); add('lamp', -6.2, z + 10, PI); }
for (let x = -68; x <= 68; x += 20) { if (Math.abs(x) < 14) continue; add('lamp', x, 5.8, 0); add('lamp', x + 10, -5.8, PI); }

// ---- parked cars (cover) in the avenue and the streets, four-fold mirrored
for (const [x, z, rot] of [[3.4, -52, PI / 2], [-3.4, -22, PI / 2], [3.2, -38, PI / 2], [-3.2, -60, PI / 2], [23, -2, 0], [-19, 2, 0], [54, 2.2, 0], [41.2, -48, PI / 2], [38.8, -20, PI / 2], [-40.5, 30, PI / 2], [15, 40.5, 0], [-27, 38.8, 0], [58, -40.4, 0], [-48, -38.8, 0]]) {
  car(x, z, rot); if (Math.abs(x) < 30 || Math.abs(z) > 30) car(-x, -z, rot + PI);
}

// ---- market: street kitchens on both avenue footways (south half) and in the alleys
for (const z of [-20, -27, -34, -41, -48, -56]) { add('nstall', 6.7, z, -PI / 2, { w: 2.6 }); add('nstall', -6.7, z - 3, PI / 2, { w: 2.6 }); }
for (const z of [20, 52]) add('nstall', 6.7, z, -PI / 2, { w: 2.4 });
for (const [x, z, r] of [[-30, -38.6, 0], [30, -41.4, PI], [-52, 38.6, PI], [52, -41.4, PI], [-24, 41.4, 0], [24, -38.6, 0]]) add('nstall', x, z, r, { w: 2.4 });

// ---- vending machines on the side walls of the blocks (no doors there)
BUILDINGS.forEach((b, i) => {
  for (const side of [1, -1]) {
    if (R() > 0.6) continue;
    const lz = (R() - 0.5) * (b.d - 5), c = Math.cos(b.rot), s = Math.sin(b.rot), lx = side * (b.w / 2 + 0.5);
    add('nvend', b.x + lx * c + lz * s, b.z - lx * s + lz * c, b.rot + side * PI / 2, { c: i });
  }
});

// ---- lantern strings and cable bundles across the alleys / avenue
for (const sx of [-1, 1]) for (const x of [12, 19, 26, 33, 48, 56, 64]) {
  add('nlantern', 0, 0, 0, { ax: sx * x, ay: 4.6, az: 37.3, bx: sx * x + 1, by: 4.9, bz: 42.7, n: 6 });
  add('nlantern', 0, 0, 0, { ax: sx * x, ay: 4.6, az: -37.3, bx: sx * x + 1, by: 4.9, bz: -42.7, n: 6 });
}
for (const z of [-56, -48, -40, -32, -24, -16]) add('nlantern', 0, 0, 0, { ax: -7.9, ay: 5.2, az: z, bx: 7.9, by: 5.4, bz: z + 0.6, n: 11 });
for (const sz of [-1, 1]) for (const z of [10, 22, 30, 46, 52, 64, 70]) add('ncable', 0, 0, 0, { ax: -7.9, ay: 9.5 + R() * 3, az: sz * z, bx: 7.9, by: 9 + R() * 3, bz: sz * z + 1, n: 3 });
for (const sx of [-1, 1]) for (const z of [-66, -58, -50, -34, -20, -12, 12, 20, 34, 50, 58, 66]) add('ncable', 0, 0, 0, { ax: sx * 37.2, ay: 6.5 + R() * 4, az: z, bx: sx * 42.8, by: 7 + R() * 4, bz: z + 1.5, n: 2 + (z & 1) });
for (const sx of [-1, 1]) for (const x of [10, 20, 30, 46, 56, 70]) { add('ncable', 0, 0, 0, { ax: sx * x, ay: 7 + R() * 3, az: -7.2, bx: sx * x + 1, by: 7.5 + R() * 3, bz: 7.2, n: 3 }); }

// ---- steam gullies
for (const [x, z] of [[2.4, -12], [-2.6, -44], [2, -66], [-2, 46], [40, -10], [-40.5, 12], [40, 60], [-40, -62], [0, 40.5], [14, 2], [-18, -2], [30, -40.5]]) add('nsteam', x, z);

// ---- yard gates (2 m gap) closing the yards toward the avenue, jersey barriers as cover in the alleys
for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
  for (const z of [20, 24]) add('wall', sx * 9.2, sz * z, PI / 2, { len: 2, h: 2.6, material: 'concrete' });
  add('wall', sx * 40, sz * 20, 0.15, { len: 3.4, h: 1.1, material: 'concrete' }); add('wall', sx * 40, sz * 58, -0.2, { len: 3.4, h: 1.1, material: 'concrete' });
  add('bins', sx * 22, sz * 22, 0, { n: 3 }); add('skip', sx * 55, sz * 22, 0.1); add('bins', sx * 30, sz * 58, PI, { n: 4 });
  add('crateStack', sx * 20, sz * 46, 0.5); add('crateStack', sx * 12, sz * 66, 1.1);
}

// ---- billboards on the base plazas (the first thing a team sees)
for (const sx of [-1, 1]) { add('nbill', sx * 9, -72.2, 0, { y: 0, w: 5.5, h: 2.2, c1: sx > 0 ? 0 : 1, c2: 5 }); add('nbill', sx * 9, 72.2, PI, { y: 0, w: 5.5, h: 2.2, c1: sx > 0 ? 1 : 0, c2: 2 }); }
