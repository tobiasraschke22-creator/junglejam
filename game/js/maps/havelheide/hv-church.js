// Havelheide fieldstone churches (Bauplan 19 E6 b): nave with stepped roof and a tower with a spire at the end that faces the village green.
// Static extras kit parts (visual + collider, no interior), one per village that has `church` in sites.js. Local +z = tower side.
import { CHURCHES } from './buildings.js';
import { frame, STONE, DARK } from './hv-kit.js';

const ROOF = [0.5, 0.3, 0.24];

export function buildChurches(k) {
  for (const c of CHURCHES) {
    const f = frame(k, c, { hx: 5, hz: 9 }), cut = (kind, lx, y0, lz, hx, hy, hz, o) => f.box(kind, lx, y0, lz, hx, hy, hz, o);
    cut('stone', 0, -0.8, -3, 4.2, 0.8 + 3.0, 5.6, { tint: STONE });                                  // nave walls (foundation to 6.2 m)
    for (let i = 0; i < 4; i++) cut('stone', 0, 6.2 + i * 0.95, -3, 4.5 - i * 1.0, 0.475, 5.8 - i * 0.2, { tint: ROOF });   // stepped roof
    cut('stone', 0, -0.8, 6.2, 2.4, 0.8 + 6.5, 2.4, { tint: STONE });                                  // tower to 12.4 m
    for (let i = 0; i < 4; i++) cut('stone', 0, 12.4 + i * 1.4, 6.2, 2.7 - i * 0.62, 0.7, 2.7 - i * 0.62, { tint: ROOF });   // spire
    for (const s of [-1, 1]) for (const z of [-6.5, -3, 0.2]) cut('stone', s * 4.24, 2.0, z, 0.06, 0.9, 0.5, { tint: DARK, noCol: true });   // windows
    cut('stone', 0, 0, 8.64, 0.9, 1.1, 0.06, { tint: DARK, noCol: true });                              // door
    k.keep(c.x, c.z, 9);
  }
}
