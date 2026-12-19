// Havelheide Schleuse Eulenwehr (Bauplan 19 E6 b): the lock at the mouth of the canal (34 m from the river). Two concrete lock walls (solid, top
// walkable) with a footbridge slab across, and two V-shaped gate leaves that close the canal. The leaves are own meshes in hinge groups
// (`lock-gates`, userData.fall, see events/hv-lock.js): the event swings them open, the canal floods the meadow (levolution/dam/flood.js).
import * as THREE from 'three';
import { ExtraKit } from '../../world/extras-kit.js';
import { CANAL } from './plan.js';
import { frame, CONCRETE, STEEL } from './hv-kit.js';

const S_GATE = 34, HALF = CANAL.halfWidth, TOP = 2.2, LEAF = 3.7, ANG = 0.42;

/** Point and downstream tangent of the canal at arc length s. */
export function canalAt(s) {
  const L = CANAL.line, c = CANAL.cum;
  let i = 0;
  while (i < L.length - 2 && c[i + 1] < s) i++;
  const t = Math.max(0, Math.min(1, (s - c[i]) / (c[i + 1] - c[i] || 1))), dx = L[i + 1][0] - L[i][0], dz = L[i + 1][1] - L[i][1], l = Math.hypot(dx, dz);
  return { x: L[i][0] + dx * t, z: L[i][1] + dz * t, tx: dx / l, tz: dz / l };
}

export const LOCK = (() => {
  const p = canalAt(S_GATE);
  return { ...p, rot: Math.atan2(-p.tx, -p.tz), half: HALF };       // local x across the canal, local +z towards the river (upstream)
})();

export function buildLock(ctx, mats, k) {
  const f = frame(k, LOCK, { y: 0 }), root = new THREE.Group(), cols = [];
  root.name = 'lock-gates';
  const BED = -3.6, hy = (TOP - BED) / 2;
  for (const s of [-1, 1]) {                                                                   // lock walls
    f.box('stone', s * (HALF + 1.2), BED, 0, 1.2, hy, 12, { tint: CONCRETE });
    for (let z = -10; z <= 10; z += 5) f.box('stone', s * (HALF - 0.1), TOP - 0.3, z, 0.12, 0.3, 0.12, { tint: STEEL, noCol: true });   // bollards
  }
  f.box('stone', 0, TOP - 0.2, 0.6, HALF + 1.2, 0.2, 1.0, { tint: CONCRETE });                // footbridge slab over the gate (top 2.2 m)
  for (const s of [-1, 1]) f.box('stone', 0, TOP + 0.2, 0.6 + s * 0.95, HALF + 1.2, 0.5, 0.06, { tint: STEEL, noCol: true });   // its rails
  const leaves = [];
  for (const s of [-1, 1]) {                                                                   // the two gate leaves: hinge at the wall, V towards downstream (-z)
    const [hx, hz] = f.w(s * (HALF - 0.1), 0), kit = new ExtraKit(ctx, mats), pivot = new THREE.Group();
    const dl = [-s * Math.cos(ANG), -Math.sin(ANG)], cx = s * (HALF - 0.1) + dl[0] * LEAF, cz = dl[1] * LEAF, [wx, wz] = f.w(cx, cz);
    const phi = s > 0 ? Math.PI - ANG : ANG, yaw = LOCK.rot + phi;
    kit.box('stone', wx, f.y - 0.9, wz, LEAF, 2.6, 0.25, yaw, { tint: [0.45, 0.5, 0.52], noCol: true });
    const col = ctx.physics.addBox(wx, f.y - 0.9, wz, LEAF, 2.6, 0.25, yaw, { static: true, material: 'stone' });
    cols.push(col);
    const fin = kit.finish();
    pivot.position.set(hx, 0, hz); kit.group.position.set(-hx, 0, -hz);
    pivot.add(kit.group); root.add(pivot);
    const [ex, ez] = f.w(s * (HALF - 0.1) + dl[0] * 2 * LEAF, dl[1] * 2 * LEAF);
    leaves.push({ pivot, tris: fin.tris, hinge: [hx, hz], tip: [ex, ez] });
  }
  ctx.scene.add(root);
  root.userData.fall = { x: LOCK.x, z: LOCK.z, rot: LOCK.rot, leaves, cols, tx: LOCK.tx, tz: LOCK.tz };
  k.keep(LOCK.x, LOCK.z, 12);
  return leaves.reduce((n, l) => n + l.tris, 0);
}

/** Points along the canal downstream of the gate for the flood ribbon (every 24 m, 320 m). */
export const floodPath = () => { const out = []; for (let s = S_GATE + 6; s <= S_GATE + 330; s += 24) { const p = canalAt(s); out.push([p.x, p.z]); } return out; };
