// Frontlinie Nord ground cover (terrain hook FEATURES.surface, world/terrain.js classify): patchwork of farm fields (green crop,
// tilled earth, stubble) west of the river and around the town edge, forest floor with leaf litter, bare rock on the mountains,
// gravel river banks, trodden earth at the posts. Pure colour, no height change.
import { fbm2, smoothstep, clamp } from '../../core/noise.js';
import { RIVER, FLAGS } from './plan.js';
import { farmMask, forestMask, townMask } from './zones.js';
import { gravelAt } from './gravel.js';

const riverX = (z) => RIVER.baseX + RIVER.amp * Math.sin(z / RIVER.period);
const COS = Math.cos(0.38), SIN = Math.sin(0.38);

const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };

/** Field kind at (x, z): 0 = crop (green), 1 = tilled earth, 2 = stubble; fields are 80 x 52 m cells of a rotated grid. */
export function fieldKind(x, z) {
  const u = x * COS + z * SIN, v = -x * SIN + z * COS;
  const i = Math.floor(u / 80), j = Math.floor(v / 52), r = hash(i, j);
  return r < 0.4 ? 0 : r < 0.72 ? 1 : 2;
}

/** 0..1: how much of the farmland is cultivated at (x, z): not on the valley floor, not on the posts, some patches stay meadow. */
export function fieldWeight(x, z) {
  const rd = Math.abs(x - riverX(z));
  return farmMask(x, z) * smoothstep(34, 60, rd) * smoothstep(-0.35, 0.05, fbm2(x * 0.011 + 6, z * 0.011 - 2, 2, 451));
}

export function frontlineNordSurface(x, z, h) {
  const rock = smoothstep(30, 46, h + fbm2(x * 0.09, z * 0.09, 2, 281) * 5);
  const forest = forestMask(x, z), town = townMask(x, z);
  let dirt = smoothstep(0.45, 0.8, fbm2(x * 0.045 + 8, z * 0.045 - 2, 3, 291)) * 0.35 * (1 - town);   // bare earth patches
  let soil = 0.45 + 0.4 * smoothstep(0.1, 0.5, fbm2(x * 0.02 - 7, z * 0.02 + 3, 3, 295));
  soil = soil * (1 - forest) + 1.6 * forest;                                                          // leaf litter under the trees

  // river: gravel banks instead of mud (mud only in the water itself)
  const rd = Math.abs(x - riverX(z)), n2 = fbm2(x * 0.16 + 9, z * 0.16 - 4, 2, 33) * 0.5 + 0.5;
  const bank = smoothstep(RIVER.halfWidth - 1, RIVER.halfWidth + 2, rd) * (1 - smoothstep(RIVER.halfWidth + 4, RIVER.halfWidth + RIVER.bankWidth + 6, rd + (n2 - 0.5) * 5));
  const mud = clamp((1 - smoothstep(RIVER.halfWidth - 0.5, RIVER.halfWidth + 2.2, rd + (n2 - 0.5) * 2.5)) * 1.2, 0, 1);
  let r = Math.max(rock, bank * (0.35 + 0.45 * smoothstep(0.35, 0.7, n2)));

  // farm fields: crop strips stay green, tilled fields turn to earth (furrow stripes every 6 m), stubble to light soil
  const fw = fieldWeight(x, z);
  if (fw > 0.02) {
    const k = fieldKind(x, z), stripe = Math.sin((x * SIN - z * COS) * 1.05) * 0.5 + 0.5;
    if (k === 1) { dirt = Math.max(dirt, fw * (0.6 + 0.35 * stripe)); soil *= 1 - fw * 0.8; }
    else if (k === 2) { dirt = Math.max(dirt, fw * 0.28); soil = Math.max(soil, 1.2 * fw + soil * (1 - fw)); }
    else { dirt *= 1 - fw; soil *= 1 - fw * 0.6; }
  }
  // trodden ground around the posts (plaza of the town, mill yard, farm yard)
  for (const f of FLAGS) dirt = Math.max(dirt, (1 - smoothstep(9, 17, Math.hypot(x - f.x, z - f.z))) * 0.75);
  const gv = gravelAt(x, z);                                                                          // gravel yards and door paths (gravel.js)
  if (gv > 0) { r = Math.max(r, gv * 0.4); dirt = Math.max(dirt, gv * 0.85); }
  return { rock: r, dirt: dirt * (1 - rock), soil, mud };
}
