// Havelheide bridges (Bauplan 19 E6 b): timber deck bridges (6 m wide, solid rails = cover, stone piers, 0.3 m steps) at the four road
// crossings (Strassenbruecke, Bahnbruecke with the track on the deck, Dorfbruecke, Kanalbruecke) plus the concrete weir bridge at the lock.
// The Strassenbruecke is the one that breaks in the map event (events/havelheide.js, shared with frontline-nord: group `bridge-fall`,
// userData.fall = { x0, z0, half, top, cols, w, e }): its piers stay, the two timber halves are own meshes in hinge groups at the banks.
import * as THREE from 'three';
import { ExtraKit } from '../../world/extras-kit.js';
import { RIVER, CANAL, crossing } from './plan.js';
import { nearestOn } from './geo.js';
import { havelHeight as hAt } from './terrain.js';
import { frame, CONCRETE } from './hv-kit.js';

const WD = [0.95, 0.82, 0.68], RAIL = [0.85, 0.72, 0.6];
export const FALL_BRIDGE = 'strasse';

function def(id, half, over) {
  const c = crossing(id);
  let yaw = 0;
  if (over === 'canal') { const n = nearestOn(CANAL.line, CANAL.cum, c.x, c.z), a = CANAL.line[n.i], b = CANAL.line[n.i + 1]; yaw = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])); }   // local x across the canal (the canal normal)
  const o = { id, x0: c.x, z0: c.z, yaw, half, hw: over === 'canal' ? CANAL.halfWidth : RIVER.halfWidth };
  const at = (u) => hAt(o.x0 + Math.cos(yaw) * u, o.z0 - Math.sin(yaw) * u);
  o.top = Math.max(at(-half), at(half)) + 0.3;                                         // deck top 0.3 m above the higher bank
  return o;
}
export const BRIDGES = {
  strasse: def('strasse', RIVER.halfWidth + RIVER.bankWidth + 4, 'river'),
  bahn: def('bahn', RIVER.halfWidth + RIVER.bankWidth + 4, 'river'),
  dorf: def('dorf', RIVER.halfWidth + RIVER.bankWidth + 4, 'river'),
  kanal: def('kanal', CANAL.halfWidth + 14, 'canal'),
  schleuse: def('schleuse', RIVER.halfWidth + RIVER.bankWidth + 4, 'river'),
};

/** One bridge into kit `k`. part: 'all' | 'piers' | 'W' | 'E' (timber of one half, for the falling bridge). Returns the colliders. */
export function bridge(k, B, part = 'all', concrete = false) {
  const { half, top, hw } = B, cols = [], tint = concrete ? CONCRETE : WD, rt = concrete ? CONCRETE : RAIL, kind = concrete ? 'stone' : 'wood';
  const f = frame(k, { x: B.x0, z: B.z0, rot: B.yaw }, { y: 0 });
  const add = (c) => { if (c) cols.push(c); };
  const sides = part === 'W' ? [-1] : part === 'E' ? [1] : [-1, 1], len = part === 'all' ? half : half / 2, cx = part === 'all' ? 0 : sides[0] * half / 2;
  if (part !== 'piers') {
    add(f.box(kind, cx, top - 0.6, 0, len, 0.3, 3.0, { tint }));
    for (const s of [-1, 1]) {
      add(f.box(kind, cx, top, s * 2.85, len, 0.5, 0.12, { tint: rt }));
      for (let i = -6; i <= 6; i++) {
        if (part === 'W' && i > 0 || part === 'E' && i <= 0) continue;
        f.cyl('wood', i * 3.6, top, s * 2.85, top + 1.15, 0.1, { sides: 6, noCol: true });
      }
    }
    for (const e of part === 'all' ? [-1, 1] : sides) {                              // step from the deck down to the ground
      const u = e * (half + 1.1), g = hAt(B.x0 + Math.cos(B.yaw) * u, B.z0 - Math.sin(B.yaw) * u), st = top - 0.3;
      if (st > g + 0.02) add(f.box(kind, u, g - 0.4, 0, 0.55, (st - g + 0.4) / 2, 3.0, { tint }));
    }
  }
  if (part === 'all' || part === 'piers') {
    for (const px of [-hw - 3, hw + 3, -half + 2, half - 2]) {
      for (const s of [-1, 1]) {
        const g = hAt(B.x0 + Math.cos(B.yaw) * px, B.z0 - Math.sin(B.yaw) * px);
        f.cyl('stone', px, g - 1, s * 2.2, top - 0.58, 0.7, { tint: [0.9, 0.85, 0.75], sides: 8 });
      }
    }
    for (let d = -half; d <= half; d += 6) k.keep(B.x0 + Math.cos(B.yaw) * d, B.z0 - Math.sin(B.yaw) * d, 4);
  }
  return cols;
}

/** The bridge of the event: piers fixed, the timber halves as hinged meshes (2 extra draw calls). */
function fallingBridge(ctx, mats, k, B) {
  const info = { cols: bridge(k, B, 'piers') }, root = new THREE.Group();
  root.name = 'bridge-fall';
  let tris = 0;
  const halves = {};
  for (const part of ['W', 'E']) {
    const kit = new ExtraKit(ctx, mats), cols = bridge(kit, B, part), hinge = new THREE.Group(), fin = kit.finish();
    tris += fin.tris;
    hinge.position.set(B.x0 + (part === 'W' ? -B.half : B.half), B.top, B.z0);
    kit.group.position.set(-hinge.position.x, -hinge.position.y, -hinge.position.z);
    hinge.add(kit.group); root.add(hinge);
    halves[part.toLowerCase()] = hinge; info.cols.push(...cols);
  }
  root.userData.fall = { x0: B.x0, z0: B.z0, half: B.half, top: B.top, cols: info.cols, w: halves.w, e: halves.e };
  ctx.scene.add(root);
  return tris;
}

/** All bridges; returns the extra triangles of the hinge meshes. */
export function buildBridges(ctx, mats, k) {
  let extra = 0;
  for (const [id, B] of Object.entries(BRIDGES)) {
    if (id === FALL_BRIDGE) extra += fallingBridge(ctx, mats, k, B); else bridge(k, B, 'all', id === 'schleuse');
  }
  return extra;
}
