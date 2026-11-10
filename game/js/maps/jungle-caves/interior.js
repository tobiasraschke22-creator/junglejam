// Dschungel Höhlen interior (ExtraKit, merged into the existing stone / wood meshes, no colliders): stalactites under the roof slabs,
// rubble along the cave walls and timber props in the two mouth corridors. Keeps the walking space free (stalactites end >= 1.9 m
// above the floor, rubble hugs the walls).
import { mulberry32 } from '../../core/noise.js';
import { G0, ROOF_Y } from './layout.js';
import { SYSTEMS } from './terrain.js';

const GREY = [0.62, 0.6, 0.55], DARK = [0.46, 0.46, 0.43];

export function buildInterior(k) {
  const rng = mulberry32(7771);
  for (const s of SYSTEMS) {
    for (const [c0, c1, z0, z1] of s.caves) {
      const xa = Math.max(c0, s.r.x0) + 0.9, xb = Math.min(c1, s.r.x1) - 0.9, za = z0 + 0.9, zb = z1 - 0.9;   // inside the roofed part
      if (xb - xa < 1.5 || zb - za < 1) continue;
      const area = (xb - xa) * (zb - za);
      for (let i = 0, n = Math.max(2, Math.round(area / 13)); i < n; i++) {                                    // stalactites
        const x = xa + rng() * (xb - xa), z = za + rng() * (zb - za), L = 0.4 + rng() * 0.5, r = 0.14 + rng() * 0.14;
        k.cyl('stone', x, ROOF_Y - L, z, ROOF_Y + 0.05, 0.025, { r1: r, sides: 5, tint: GREY, noCol: true, vrep: 1 });
        if (rng() < 0.35) k.cyl('stone', x + 0.3, ROOF_Y - L * 0.55, z + 0.15, ROOF_Y + 0.05, 0.02, { r1: r * 0.6, sides: 4, tint: DARK, noCol: true, vrep: 1 });
      }
      const y0 = (x, z) => k.h(x, z);
      for (let i = 0, n = Math.max(3, Math.round(((xb - xa) + (zb - za)) / 2.2)); i < n; i++) {                // rubble hugging the walls
        const alongX = rng() < 0.5 && (xb - xa) > (zb - za) * 0.8, t = rng();
        const x = alongX ? xa + t * (xb - xa) : (rng() < 0.5 ? xa - 0.45 : xb + 0.45), z = alongX ? (rng() < 0.5 ? za - 0.45 : zb + 0.45) : za + t * (zb - za);
        const hx = 0.14 + rng() * 0.22, hy = 0.08 + rng() * 0.14;
        k.box('stone', x, y0(x, z) + hy * 0.8, z, hx, hy, hx * (0.7 + rng() * 0.5), rng() * 3, { tint: rng() < 0.5 ? GREY : DARK, noCol: true });
      }
      if (c1 - c0 > 15 && z1 - z0 < 7 && s.r.x1 - Math.max(c0, s.r.x0) > 6) {                                 // timber props in the mouth corridors
        for (let x = xa + 3; x < xb - 1; x += 6.5) {
          for (const sg of [-1, 1]) k.cyl('wood', x, G0 - 0.2, (z0 + z1) / 2 + sg * (z1 - z0 - 1.4) / 2, ROOF_Y + 0.05, 0.1, { sides: 5, noCol: true, tint: [0.8, 0.68, 0.55] });
          k.box('wood', x, ROOF_Y - 0.12, (z0 + z1) / 2, 0.1, 0.1, (z1 - z0) / 2 - 0.5, 0, { tint: [0.75, 0.62, 0.5], noCol: true });
        }
      }
    }
  }
}
