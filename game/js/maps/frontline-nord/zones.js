// Frontlinie Nord, soft zone masks (0..1) shared by terrain, ground colour and vegetation: town, forest, mountains, farmland.
import { fbm2, smoothstep, clamp } from '../../core/noise.js';
import { SIZE, TOWN, FORESTS, MOUNTAIN, FORDS } from './plan.js';

const HALF = SIZE / 2;
const FOREST_LIST = [...FORESTS, ...FORESTS.map((f) => ({ ...f, x: -f.x, z: -f.z }))];   // point-symmetric copies

/** Town block (rounded rectangle with a soft edge). */
export function townMask(x, z) {
  const s = TOWN.soft;
  return smoothstep(TOWN.x0 - s, TOWN.x0, x) * (1 - smoothstep(TOWN.x1, TOWN.x1 + s, x)) * smoothstep(TOWN.z0 - s, TOWN.z0, z) * (1 - smoothstep(TOWN.z1, TOWN.z1 + s, z));
}

/** Forest cover: union of the ellipses with a wobbly edge. */
export function forestMask(x, z) {
  let m = 0;
  const wob = fbm2(x * 0.02, z * 0.02, 2, 441) * 0.22;
  for (const f of FOREST_LIST) {
    const d = Math.hypot((x - f.x) / f.rx, (z - f.z) / f.rz) + wob;
    if (d < 1.25) m = Math.max(m, 1 - smoothstep(0.7, 1.15, d));
  }
  return m * (1 - townMask(x, z));   // no forest hills inside the town block
}

/** Mountains: the north and south bands plus the east / west rim, with a wobbly edge. */
export function mountainMask(x, z) {
  const n = fbm2(x * 0.006 + 8, z * 0.006, 3, 421), n2 = fbm2(x * 0.01, z * 0.01 + 5, 2, 423);
  const band = smoothstep(MOUNTAIN.startZ, MOUNTAIN.fullZ, Math.abs(z) + n * 45);
  const rim = smoothstep(MOUNTAIN.rimStart, MOUNTAIN.rimFull, Math.abs(x) + n2 * 25);
  return Math.max(band, rim);
}

/** Farmland: everything that is neither town, forest nor mountain, fading out toward the river valley and the town edge. */
export function farmMask(x, z) {
  return (1 - townMask(x, z)) * (1 - forestMask(x, z)) * (1 - mountainMask(x, z));
}

/** 0..1 closeness to a ford (z) used to raise the river bed. */
export function fordWeight(z) {
  let w = 0;
  for (const f of FORDS) w = Math.max(w, 1 - smoothstep(9, 22, Math.abs(z - f.z)));
  return w;
}

export const clamp01 = (v) => clamp(v, 0, 1);
export { HALF };
