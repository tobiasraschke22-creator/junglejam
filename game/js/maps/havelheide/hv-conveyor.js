// Havelheide Foerderbruecke over the open-cast pit (Bauplan 19 E6 b): a 580 m steel truss at a level deck 25 m above the west rim, carried by
// two abutment towers (west rim, east edge) and ONE tall mid pylon in the pit. The two truss halves are own hinged meshes (visual only, no
// collider: it is far above the ground), the mid pylon is its own group with two leg colliders: the map event (events/hv-conveyor.js) buckles
// the pylon, then both halves hinge down at the abutments into the pit. Group `conveyor-fall`, userData.fall = see the end of this file.
import * as THREE from 'three';
import { ExtraKit } from '../../world/extras-kit.js';
import { CONVEYOR } from './sites.js';
import { STEEL, DARK } from './hv-kit.js';

const RUST = [0.85, 0.5, 0.32], YELLOW = [1.2, 1.0, 0.45];
export const DECK = 24;                                           // deck height above the west rim ground
const X0 = CONVEYOR.from[0], Z0 = CONVEYOR.from[1], DX = CONVEYOR.to[0] - X0, DZ = CONVEYOR.to[1] - Z0, LEN = Math.hypot(DX, DZ);
export const AXIS = { x: DX / LEN, z: DZ / LEN, len: LEN, yaw: Math.atan2(-DZ, DX) };   // box local x = the bridge axis
export const at = (u) => [X0 + DX * u, Z0 + DZ * u];

/** One half of the truss between u0 and u1 (kit coordinates are world coordinates); yTop = deck centre height. */
function half(k, u0, u1, yTop, cab) {
  const [ax, az] = at(u0), [bx, bz] = at(u1), cx = (ax + bx) / 2, cz = (az + bz) / 2, hl = LEN * (u1 - u0) / 2, yaw = AXIS.yaw;
  k.box('stone', cx, yTop + 2.2, cz, hl, 0.45, 2.4, yaw, { tint: STEEL, noCol: true });                // top chord (wide)
  k.box('stone', cx, yTop - 2.2, cz, hl, 0.4, 2.0, yaw, { tint: STEEL, noCol: true });                // bottom chord
  k.box('stone', cx, yTop - 0.2, cz, hl, 0.18, 0.9, yaw, { tint: DARK, noCol: true });                // the conveyor belt
  for (let d = 6; d < hl * 2; d += 14) {                                                              // posts and cross braces
    const u = u0 + d / LEN, [px, pz] = at(u);
    k.box('stone', px, yTop, pz, 0.28, 2.0, 2.2, yaw, { tint: STEEL, noCol: true });
    k.box('stone', px, yTop + 0.4, pz, 0.2, 0.2, 2.4, yaw + 0.5, { tint: STEEL, noCol: true });
  }
  if (cab) { const [qx, qz] = at(cab); k.box('stone', qx, yTop + 5.4, qz, 5, 1.6, 2.6, yaw, { tint: YELLOW, noCol: true }); k.box('stone', qx, yTop + 5.6, qz, 5.05, 0.5, 2.7, yaw, { tint: DARK, noCol: true }); }
}

/** Abutment tower from the ground to the deck: 4 legs + braces (static, solid legs). */
function tower(k, u, yTop) {
  const [x, z] = at(u), c = Math.cos(AXIS.yaw), s = Math.sin(AXIS.yaw), g = k.h(x, z);
  for (const [a, b] of [[-4, -3.5], [4, -3.5], [-4, 3.5], [4, 3.5]]) {
    const px = x + a * c + b * s, pz = z - a * s + b * c;
    k.cyl('stone', px, k.h(px, pz) - 1, pz, yTop - 2, 0.7, { r1: 0.45, sides: 6, tint: RUST });
  }
  for (let y = g + 8; y < yTop - 4; y += 12) for (const o of [-3.5, 3.5]) k.box('stone', x - o * s, y, z + o * c, 0.18, 0.2, 4.2, AXIS.yaw, { tint: RUST, noCol: true });
  k.box('stone', x, yTop - 2.2, z, 4.6, 0.5, 4.2, AXIS.yaw, { tint: RUST, noCol: true });
  k.keep(x, z, 8);
}

export function buildConveyor(ctx, mats, k) {
  const y0 = k.h(...at(0)) + DECK, root = new THREE.Group();
  root.name = 'conveyor-fall';
  tower(k, 0, y0); tower(k, 1, y0);
  let tris = 0;
  const halves = {};
  for (const [id, u0, u1, cab] of [['w', 0, 0.5, 0.27], ['e', 0.5, 1, null]]) {
    const kit = new ExtraKit(ctx, mats), pivot = new THREE.Group(), [px, pz] = at(id === 'w' ? 0 : 1);
    half(kit, u0, u1, y0, cab);
    const fin = kit.finish(); tris += fin.tris;
    pivot.position.set(px, y0, pz); kit.group.position.set(-px, -y0, -pz);
    pivot.add(kit.group); root.add(pivot); halves[id] = pivot;
  }
  // the mid pylon (own group, base pivot): two legs with braces, collider cylinders for the legs
  const [mx, mz] = at(0.5), my = k.h(mx, mz), kp = new ExtraKit(ctx, mats), c = Math.cos(AXIS.yaw), s = Math.sin(AXIS.yaw), cols = [];
  for (const o of [-3.2, 3.2]) {
    const px = mx - o * s, pz = mz + o * c;
    kp.cyl('stone', px, my - 1, pz, y0 - 2, 1.0, { r1: 0.6, sides: 6, tint: RUST, noCol: true });
    cols.push(ctx.physics.addCylinder(px, pz, my - 1, y0 - 2, 1.05, { static: true, material: 'stone' }));
  }
  for (let y = my + 10; y < y0 - 6; y += 14) kp.box('stone', mx, y, mz, 0.2, 0.2, 3.4, AXIS.yaw + Math.PI / 2, { tint: RUST, noCol: true });
  const fp = kp.finish(), base = new THREE.Group();
  tris += fp.tris;
  base.position.set(mx, my, mz); kp.group.position.set(-mx, -my, -mz); base.add(kp.group); root.add(base);
  kp.keep(mx, mz, 8);
  ctx.scene.add(root);
  root.userData.fall = { y: y0, ax: AXIS.x, az: AXIS.z, len: AXIS.len, w: halves.w, e: halves.e, pylon: base, cols, mid: [mx, my, mz], wEnd: at(0), eEnd: at(1) };
  return tris;
}
