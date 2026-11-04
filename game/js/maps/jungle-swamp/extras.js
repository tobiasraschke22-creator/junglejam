// Dschungel Sumpf structures: reed beds (tall grass cards from the leaf atlas, wind sway) in the shallow water and on the mud banks.
// One draw call with the vegetation material; kept off the boardwalks and the islands' centres.
import * as THREE from 'three';
import { MeshBuilder } from '../../world/meshbuild.js';
import * as P from '../../world/plants.js';
import { mulberry32, fbm2, smoothstep } from '../../core/noise.js';
import { pathDistIn } from '../paths.js';
import { WALKWAYS, SWAMP_LAYOUT } from './layout.js';

const WATER_Y = -1.2;
const FLAGS_KEEP = SWAMP_LAYOUT.FLAGS.map((f) => ({ x: f.x, z: f.z, r: 6 }));   // no reeds around the flags

export function buildExtras(ctx, mats) {
  const phys = ctx.physics, rng = mulberry32(4242), b = new MeshBuilder();
  const onWalk = (x, z) => WALKWAYS.some((w) => pathDistIn([w.pts], x, z) < (w.width || 1.6) / 2 + 0.7);
  const nearFlag = (x, z) => FLAGS_KEEP.some((f) => Math.hypot(f.x - x, f.z - z) < f.r);
  let clumps = 0;
  for (let i = 0; i < 4200 && clumps < 900; i++) {
    const x = (rng() * 2 - 1) * 96, z = (rng() * 2 - 1) * 66;
    const h = phys.heightAt(x, z);
    if (h > 0.35 || h < -2.15) continue;
    const dens = smoothstep(-0.45, 0.35, fbm2(x * 0.06 + 3, z * 0.06 - 8, 3, 61)) * (h > -0.6 ? 1 : 0.65);
    if (rng() > dens) continue;
    if (onWalk(x, z) || nearFlag(x, z)) continue;
    const depth = Math.max(0, WATER_Y - h), H = depth + 1.5 + rng() * 0.9, g = 0.8 + rng() * 0.3;
    for (let k = 0; k < 3; k++) {
      const a = rng() * Math.PI + k * 1.05;
      P.card(b, 'grass', x + (rng() - 0.5) * 0.4, h - 0.05 + H / 2, z + (rng() - 0.5) * 0.4, [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], 0.4 + rng() * 0.18, H / 2, [0, 1, 0], [g * 0.95, g, g * 0.6], 0.18, 0.55);
    }
    clumps++;
  }
  const geo = b.toGeometry();
  const group = new THREE.Group();
  group.name = 'reeds';
  if (geo) { const m = new THREE.Mesh(geo, mats.vegMat); m.frustumCulled = true; group.add(m); }
  ctx.scene.add(group);
  console.log(`[swamp] reeds ${clumps} clumps, ${Math.round(b.triCount)} tris`);
  return { keepOut: [], update: null };
}
