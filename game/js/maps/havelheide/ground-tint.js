// Havelheide ground colour (Bauplan 19 E6a, terrain hook FEATURES.groundTint -> world/ground-tint.js): paints the land cover of nature.js into the
// ground colour map: dark olive pine floor, greener under broadleaf, sandy heath with purple heather patches, bright meadow, yellow rape, golden
// grain, brown ploughland, dark maize, hedge-row strips, muddy green shores. Colours are linear albedo; alpha = how much of the splat grass is replaced.
import { fbm2, smoothstep } from '../../core/noise.js';
import { landAt } from './nature.js';
import { CROP } from './fields.js';

const C = {
  meadow: [0.17, 0.31, 0.075], dry: [0.4, 0.38, 0.16], sand: [0.44, 0.34, 0.17], heather: [0.27, 0.14, 0.17], pine: [0.075, 0.085, 0.035],
  broad: [0.085, 0.17, 0.045], tuft: [0.26, 0.28, 0.1], carr: [0.06, 0.12, 0.05], shore: [0.2, 0.26, 0.12], rain: [0.17, 0.33, 0.07], dirt: [0.26, 0.19, 0.1], pale: [0.52, 0.43, 0.24],
};
const CROPS = {
  [CROP.RAPE]: [0.86, 0.7, 0.04], [CROP.GRAIN]: [0.68, 0.53, 0.14], [CROP.MEADOW]: [0.18, 0.4, 0.08], [CROP.FALLOW]: [0.34, 0.22, 0.12], [CROP.MAIZE]: [0.12, 0.3, 0.06],
};
const L = {};
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function tintAt(x, z, h, ny, px) {
  landAt(x, z, h, ny, L);
  const patch = fbm2(x * 0.012 + 3, z * 0.012 - 5, 3, 1801) * 0.5 + 0.5, fine = fbm2(x * 0.07, z * 0.07, 2, 1811) * 0.5 + 0.5;
  let c = mix(C.meadow, C.dry, smoothstep(0.45, 0.7, patch));                                              // open grassland
  const heath = L.heath * (1 - L.cover);
  const hv = mix(mix(C.sand, C.heather, smoothstep(0.3, 0.6, fine) * 0.8), C.tuft, smoothstep(0.55, 0.8, patch) * 0.6);
  c = mix(c, hv, heath * 0.92);                                                                            // sandy heath: heather + grass tuft patches
  const spot = smoothstep(0.52, 0.66, fbm2(x * 0.045 + 17, z * 0.045 - 29, 3, 1821) * 0.5 + 0.5);       // bare sand patches (rabbit scrapes, wind-blown sand)
  c = mix(c, C.pale, spot * (1 - L.cover) * (1 - (L.crop > 0 ? 1 : 0)) * (0.35 + 0.5 * heath));
  const floor = mix(mix(C.pine, C.broad, L.broad * 0.8), C.carr, smoothstep(0.35, 0.8, L.wet) * 0.8);
  c = mix(c, floor, Math.min(1, L.cover * 1.2));                                                           // forest floor
  if (L.crop > 0) {
    const f = smoothstep(0, 3.2, L.edge);
    c = mix(c, mix(C.rain, CROPS[L.crop], f), 0.97);                                                       // field with green boundary strip
    const v = 0.9 + 0.2 * fine; c = [c[0] * v, c[1] * v, c[2] * v];
  }
  if (L.crop === 0 && L.cover < 0.6) {                                                                     // track verges: worn earth beside roads, two faint wheel ruts
    const rut = 1 - Math.min(1, Math.abs((L.clear - 5.2) / 1.4));
    c = mix(c, C.dirt, (1 - smoothstep(3.5, 8, L.clear)) * 0.35 * (0.6 + 0.4 * fine) + Math.max(0, rut) * 0.18);
  }
  c = mix(c, C.shore, smoothstep(-1.2, -0.5, h) * (1 - smoothstep(0.4, 1.6, h)) * 0.7);                    // wet shore ground
  px[0] = c[0]; px[1] = c[1]; px[2] = c[2]; px[3] = 0.92;
}
export const GROUND_TINT = { res: 1024, fn: tintAt };
