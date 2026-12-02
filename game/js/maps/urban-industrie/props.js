// Industriestadt props: wrecks, sandbag positions, barbed wire, rail yard with wagons, factory hall + chimneys, rubble with smoke.
import { createPlan } from '../citykit.js';
import { BUILDINGS } from './plan.js';
import { MOUNDS } from './terrain.js';

const P = createPlan();
const { add } = P;
const sand = (x, z, rot, len = 5, h = 1.2) => add('wall', x, z, rot, { len, h, material: 'sandbag' });
const conc = (x, z, rot, len = 6) => add('concrete', x, z, rot, { len });
const H2 = Math.PI / 2;

// ---- Werkplatz (centre): burnt-out cars and a bus, sandbag nests, barriers, wire, toppled lamps, bare trees
add('wreck', -14, 5, 0.4); add('wreck', 9, -9, 2.3, { smoke: true }); add('wreck', 20, -3, 0.15, { bus: true }); add('wreck', -28, 9, 1.1, { tilt: 0.25 }); add('wreck', 40, -9, 2.8);
sand(-8, 8, 0); sand(8, -8, 0); sand(-24, -6, H2); sand(26, 3, H2); sand(4, 4, 0.7, 4); sand(-4, -4, 0.7, 4);
conc(-4, -12, 0); conc(12, 11, 1.2); conc(-30, 2, H2, 5); conc(42, -3, H2, 4);
add('wire', -26, -10, 0.1, { len: 10 }); add('wire', 28, 9, 3.0, { len: 10 }); add('wire', -6, 13, 0, { len: 8 }); add('wire', 8, -13, 0, { len: 8 });
add('lampdown', -12, -12, 0.7); add('lampdown', 30, -11, 2.0); add('lampdown', -40, 11, 1.3);
for (const [x, z] of [[-42, 10], [44, -11], [-24, -12.5], [14, 12.5], [-3, -12.8], [24, 12]]) add('deadtree', x, z, x);
for (const [x, z] of [[-46, -12], [46, 12], [-46, 12], [46, -12]]) add('lamp', x, z, x > 0 ? Math.PI : 0);

// ---- streets
add('wreck', -58, -34, 0); add('wreck', -30, -36, 3.1, { smoke: true }); add('wreck', 22, -32, 0.2, { tilt: 0.3 }); add('wreck', 62, -35, 1.5);
add('wreck', -40, 34, 0.1); add('wreck', 34, 36, 3.0, { bus: true }); add('wreck', 62, 33, 1.2, { tilt: -0.2 }); add('wreck', -66, 34, 1.6);
sand(-3.4, -27, H2, 3, 1.3); sand(3.4, -27, H2, 3, 1.3); sand(-3.4, 27, H2, 3, 1.3); sand(3.4, 27, H2, 3, 1.3);
sand(-46, -34, 0, 6); sand(46, 34, 0, 6); conc(-18, -32, 0, 5); conc(14, 36, 0, 5); conc(54, -31, 0, 4); conc(-54, 36, 0, 4);
for (const x of [-66, -42, -18, 6, 30, 54]) { add('lamp', x, -38.7, 0); add('lamp', x + 12, 38.7, Math.PI); }
add('lampdown', -52, -30.5, 0.1); add('lampdown', 18, 30.5, 3.2);
add('wreck', -68, -14, 1.57); add('wreck', -68, 16, 1.5, { tilt: 0.2 }); add('wreck', 68, 10, 1.6); add('wreck', 68, -18, 1.5, { smoke: true });
add('wire', -68, 0, H2, { len: 6 }); add('wire', 68, -4, H2, { len: 6 }); sand(-68, -24, 0, 5); sand(68, 22, 0, 5);
for (const [x, z] of [[-66, -24], [-70, 22], [66, -28], [70, 14], [-46, -33], [58, 31]]) add('deadtree', x, z, x + z);

// ---- rail yard: three tracks, wagons, platform with canopy, wire fences that channel the way from the Ladehof
for (const z of [-58, -52, -46]) add('track', 0, z, 0, { len: 146 });
for (const [x, z, k, t] of [[-58, -58, 'box'], [-42, -58, 'tank'], [-14, -58, 'open'], [14, -58, 'box'], [42, -58, 'tank'], [60, -58, 'box', 0.08],
  [-34, -52, 'box'], [22, -52, 'open'], [50, -52, 'box', 0.12], [-52, -46, 'tank'], [-26, -46, 'box'], [58, -46, 'open', -0.1]]) add('wagon', x, z, 0, { kind: k, tilt: t || 0 });
add('platform', 30, -41.8, 0, { len: 40 });
add('wire', -40, -61, 0, { len: 14 }); add('wire', 40, -61, 0, { len: 14 }); conc(-20, -60.5, 0, 5); conc(20, -60.5, 0, 5);
add('wreck', -66, -42, 0.3); add('wreck', 6, -41, 2.9, { tilt: 0.2 }); add('lampdown', -12, -43, 1.9);
for (const [x, z] of [[-30, -64], [-12, -48], [36, -55], [-60, -52], [66, -48]]) add('deadtree', x, z, x);
// Ladehof (team A spawn): sandbag line, containers
sand(-14, -66.5, 0, 6); sand(14, -66.5, 0, 6); sand(0, -63.5, 0, 4);
add('container', -40, -68, 0, { stack: 2 }); add('container', 40, -68, 0, { stack: 1 }); add('container', -60, -64, H2, { stack: 2 }); add('pipes', -52, -70, 0); add('skip', 52, -66, 0.2);

// ---- factory: hall, two chimneys (the east one falls in the map event), yard of team B
add('factory', -28, 56, 0);
add('chimney', 10, 56, 0); add('chimney', -53, 56, 0, { smoke: true });
add('wreck', 14, 44, 0.4); add('wreck', 16, 64, 2.2); add('wreck', 56, 44, 1.0, { smoke: true }); add('wreck', -40, 40, 3.0, { tilt: 0.2 });
sand(30, 58.6, 0, 5); sand(46, 58.6, 0, 5); conc(36, 72, 0, 6); conc(24, 58, 0, 4); conc(-30, 40, 0, 6);
add('container', 62, 66, 0, { stack: 2 }); add('container', 62, 52, H2, { stack: 1 }); add('container', 8, 70, 0, { stack: 1 }); add('pipes', 4, 64, 0); add('skip', 2, 44, 0.3);
add('wire', -6, 41, 0, { len: 10 }); add('wire', -50, 46, H2, { len: 8 }); add('wire', -50, 66, H2, { len: 8 });
add('lampdown', 18, 52, 0.5); add('lampdown', -46, 40, 1.4);
for (const [x, z] of [[-56, 46], [-52, 66], [-62, 72], [26, 70], [66, 46], [6, 50]]) add('deadtree', x, z, x + z);

// ---- rubble on every mound (+ smoke columns on the marked ones)
for (const [x, z, r, h, smoke] of MOUNDS) add('shards', x, z, 0, { r, n: 20, height: h * 0.55, smoke: !!smoke });
add('shards', -44, -55, 0, { r: 3.5, n: 10 }); add('shards', 34, -50, 0, { r: 3, n: 8 }); add('shards', -52, 62, 0, { r: 4, n: 10, height: 0.4, smoke: true });
export const PROPS = [...BUILDINGS, ...P.props];
