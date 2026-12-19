// Havelheide ground cover (terrain hook FEATURES.surface): sandy heath, bare rock on the high ridges, muddy banks around every water body,
// gravel and sand on the pit terraces, trodden earth on the village pads. Pure colour, cheap (called per terrain vertex).
import { fbm2, smoothstep } from '../../core/noise.js';
import { ellipseE } from './geo.js';
import { PIT } from './plan.js';
import { VILLAGES } from './sites.js';

export function havelSurface(x, z, h) {
  let rock = smoothstep(105, 145, h + fbm2(x * 0.09, z * 0.09, 2, 281) * 6);
  let dirt = smoothstep(0.3, 0.7, fbm2(x * 0.045 + 8, z * 0.045 - 2, 3, 291)) * 0.5;      // sandy bare patches in the heath
  let soil = 0.35 + 0.4 * smoothstep(0.1, 0.5, fbm2(x * 0.02 - 7, z * 0.02 + 3, 3, 295));
  for (const v of VILLAGES) dirt = Math.max(dirt, (1 - smoothstep(v.r - 8, v.r + 4, Math.hypot(x - v.x, z - v.z))) * 0.7);
  const pd = ellipseE(PIT, x, z);
  if (pd < 1.05) {                                                                         // open-cast pit: sand / gravel bands per terrace
    const band = Math.floor((1 - pd) / (1 - PIT.floorFrac) * PIT.steps * 2) % 2;
    dirt = Math.max(dirt, 0.9); rock = Math.max(rock, band ? 0.35 : 0.05); soil = 0;
  }
  const mud = 1 - smoothstep(-1.5, 0.3, h);                                                // shore / bed of any water body
  return { rock, dirt, soil, mud };
}
