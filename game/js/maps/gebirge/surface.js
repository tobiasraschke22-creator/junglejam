// Gebirge ground cover (terrain hook FEATURES.surface, world/terrain.js classify): bare rock high up, trodden earth on village terraces,
// plus the colour variety of a dry mountain landscape: stony dry river banks (gravel instead of mud), terraced fields (contour strips of
// tilled earth and crop green) around the villages, goat tracks on the slopes and rusty soil patches. Pure colour, no height change.
import { fbm2, smoothstep, clamp } from '../../core/noise.js';
import { RIVER, VILLAGES } from './plan.js';

const riverX = (z) => RIVER.baseX + RIVER.amp * Math.sin(z / RIVER.period);

/** 0..1: how much of a village's field belt (ring beyond the terrace) a point is in. */
export function fieldBelt(x, z) {
  let best = 0;
  for (const v of VILLAGES) {
    const d = Math.hypot(x - v.x, z - v.z);
    if (d < v.r + 1 || d > v.r + 30) continue;
    best = Math.max(best, smoothstep(v.r + 1, v.r + 6, d) * (1 - smoothstep(v.r + 20, v.r + 30, d)));
  }
  return best;
}

/** Terrace stripe index of a field point: contour bands of 1.7 m height, wobbled so they are not perfectly regular. 0 = crop, 1 = tilled. */
export function fieldStripe(x, z, h) {
  const t = h / 1.7 + fbm2(x * 0.05, z * 0.05, 2, 301) * 0.5;
  return Math.floor(t) % 2 === 0 ? 0 : 1;
}

/** Fields only where a noise patch allows it (some slopes stay wild). */
export const fieldPatch = (x, z) => smoothstep(-0.25, 0.1, fbm2(x * 0.03 + 4, z * 0.03 - 8, 2, 303));

export function gebirgeSurface(x, z, h) {
  const rock = smoothstep(26, 40, h + fbm2(x * 0.09, z * 0.09, 2, 281) * 5);
  let dirt = smoothstep(0.35, 0.7, fbm2(x * 0.045 + 8, z * 0.045 - 2, 3, 291)) * 0.55;   // bare earth patches in the steppe
  for (const v of VILLAGES) dirt = Math.max(dirt, (1 - smoothstep(v.r - 6, v.r + 2, Math.hypot(x - v.x, z - v.z))) * 0.75);
  let soil = 0.12 + 0.55 * smoothstep(0.1, 0.5, fbm2(x * 0.02 - 7, z * 0.02 + 3, 3, 295));   // rusty soil patches under thin grass
  let r = rock;

  // dry river bed: stony gravel banks instead of mud (mud stays only in the water itself)
  const rd = Math.abs(x - riverX(z)), n2 = fbm2(x * 0.16 + 9, z * 0.16 - 4, 2, 33) * 0.5 + 0.5;
  const bank = smoothstep(RIVER.halfWidth - 1, RIVER.halfWidth + 2, rd) * (1 - smoothstep(RIVER.halfWidth + 5, RIVER.halfWidth + RIVER.bankWidth + 8, rd + (n2 - 0.5) * 5));
  const mud = clamp((1 - smoothstep(RIVER.halfWidth - 0.5, RIVER.halfWidth + 2.2, rd + (n2 - 0.5) * 2.5)) * 1.2, 0, 1);
  r = Math.max(r, bank * (0.45 + 0.5 * smoothstep(0.35, 0.7, n2)));

  // terraced fields around the villages: tilled earth strips (dirt) alternate with crop strips (grass, little soil)
  const fb = fieldBelt(x, z) * fieldPatch(x, z);
  if (fb > 0.02) {
    if (fieldStripe(x, z, h) === 1) dirt = Math.max(dirt, 0.85 * fb);
    else { dirt = dirt * (1 - fb); soil *= 1 - fb; }
  }

  // goat tracks: thin winding bare lines across the slopes (ridged noise), not in fields
  const tr = 1 - smoothstep(0.012, 0.038, Math.abs(fbm2(x * 0.011 + 2, z * 0.011 - 6, 2, 297)));
  dirt = Math.max(dirt, tr * 0.7 * smoothstep(6, 12, h) * (1 - smoothstep(34, 44, h)) * (1 - fb));
  // rock strata: horizontal bands of earth colour across the bare slopes
  dirt = Math.max(dirt, smoothstep(0.5, 0.95, Math.sin(h * 1.9 + fbm2(x * 0.04, z * 0.04, 2, 305) * 4) * 0.5 + 0.5) * rock * 0.95);
  return { rock: r, dirt, soil, mud };
}
