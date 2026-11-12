// Frontlinie Nord structures built into the world (world/index.js, before the vegetation): three timber road bridges over the river
// (along x at the BRIDGES z values) and wooden marker posts at the two fords. Same ExtraKit as the Gebirge bridge (2 meshes in all).
import * as THREE from 'three';
import { ExtraKit } from '../../world/extras-kit.js';
import { RIVER, BRIDGES, FORDS } from './plan.js';
import { buildFences } from './fences.js';
import { buildClutter } from './clutter.js';

const riverX = (z) => RIVER.baseX + RIVER.amp * Math.sin(z / RIVER.period);
const WD = [0.95, 0.82, 0.68], RAIL = [0.85, 0.72, 0.6];
export const FALL_BRIDGE = 'sued';           // the bridge the levolution event breaks (see events/frontline-nord.js)

/** Timber bridge: plank deck 6 m wide, solid rails (cover), pylons every 3.6 m, pier cylinders in the water and on the banks, 0.3 m steps.
 *  part 'all' = the whole bridge; 'piers' = only the stone piers (bridge that can fall); 'W' / 'E' = the timber of the west / east half
 *  (deck, rails, pylons, step; hinged halves of the bridge of the levolution event). Returns the colliders it made (for the event). */
function bridge(k, z0, part = 'all') {
  const x0 = riverX(z0), half = RIVER.halfWidth + RIVER.bankWidth + 4, cols = [];
  const top = Math.max(k.h(x0 - half, z0), k.h(x0 + half, z0)) + 0.3;                 // deck top 0.3 m above the higher bank
  const sides = part === 'W' ? [-1] : part === 'E' ? [1] : [-1, 1], len = part === 'all' ? half : half / 2, cx = part === 'all' ? x0 : x0 + sides[0] * half / 2;
  const add = (c) => { if (c) cols.push(c); };
  if (part !== 'piers') {
    add(k.box('wood', cx, top - 0.3, z0, len, 0.3, 3.0, 0, { tint: WD }));
    for (const s of [-1, 1]) {
      add(k.box('wood', cx, top + 0.5, z0 + s * 2.85, len, 0.5, 0.12, 0, { tint: RAIL }));
      for (let i = -6; i <= 6; i++) {
        if (part === 'W' && i > 0 || part === 'E' && i <= 0) continue;
        k.cyl('wood', x0 + i * 3.6, top, z0 + s * 2.85, top + 1.15, 0.1, { sides: 6, noCol: true });
      }
    }
    for (const e of part === 'all' ? [-1, 1] : sides) {                               // step from the deck down to the ground
      const sx = x0 + e * (half + 1.1), ground = k.h(sx, z0), stepTop = top - 0.3;
      if (stepTop > ground + 0.02) add(k.box('wood', sx, (stepTop + ground - 0.4) / 2, z0, 0.55, (stepTop - ground + 0.4) / 2, 3.0, 0, { tint: WD }));
    }
  }
  if (part === 'all' || part === 'piers') {
    for (const px of [-RIVER.halfWidth - 3, 0, RIVER.halfWidth + 3, -half + 2, half - 2]) {
      for (const s of [-1, 1]) k.cyl('stone', x0 + px, k.h(x0 + px, z0) - 1, z0 + s * 2.2, top - 0.58, 0.7, { tint: [0.9, 0.85, 0.75], sides: 8 });
    }
    for (let d = -half; d <= half; d += 6) k.keep(x0 + d, z0, 4);
  }
  return { cols, x0, z0, half, top };
}

/** The bridge that breaks in the Frontlinie levolution event (events/frontline-nord.js): piers stay, the two timber halves are own
 *  meshes (2 extra draw calls) inside hinge groups at the bank ends. Group 'bridge-fall' keeps userData.fall = { x0, z0, half, top, cols, w, e }. */
function fallingBridge(ctx, mats, k, z0) {
  const info = bridge(k, z0, 'piers');
  const root = new THREE.Group();
  root.name = 'bridge-fall';
  let tris = 0;
  const halves = {};
  for (const part of ['W', 'E']) {
    const kit = new ExtraKit(ctx, mats), b = bridge(kit, z0, part);
    kit.group.name = `bridge-fall-${part.toLowerCase()}`;
    const hinge = new THREE.Group(), fin = kit.finish();
    tris += fin.tris;
    hinge.position.set(b.x0 + (part === 'W' ? -b.half : b.half), b.top, z0);
    kit.group.position.set(-hinge.position.x, -hinge.position.y, -hinge.position.z);
    hinge.add(kit.group);
    root.add(hinge);
    halves[part.toLowerCase()] = hinge;
    info.cols.push(...b.cols);
  }
  root.userData.fall = { x0: info.x0, z0, half: info.half, top: info.top, cols: info.cols, w: halves.w, e: halves.e };
  ctx.scene.add(root);
  return tris;
}

/** Ford marker: two slim wooden posts at each bank edge, 3 m apart along the river (visual only, no collision). */
function ford(k, z0) {
  const x0 = riverX(z0), edge = RIVER.halfWidth + 3;
  for (const e of [-1, 1]) for (const dz of [-4, 4]) {
    const x = x0 + e * edge, z = z0 + dz, y = k.h(x, z);
    k.cyl('wood', x, y - 0.2, z, y + 1.5, 0.12, { sides: 6, noCol: true, tint: WD });
    k.keep(x, z, 2.5);
  }
}

export function buildExtras(ctx, mats) {
  const k = new ExtraKit(ctx, mats);
  let extra = 0;
  for (const b of BRIDGES) { if (b.id === FALL_BRIDGE) extra = fallingBridge(ctx, mats, k, b.z); else bridge(k, b.z); }
  for (const f of FORDS) ford(k, f.z);
  const low = ctx.quality.key === 'low';
  buildFences(k, low);                          // E4 detail layer: fences, small props, lamps, flagpoles (merged into the two extras meshes)
  buildClutter(k, low);
  const fin = k.finish();
  fin.tris += extra;
  return fin;
}
