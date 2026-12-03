// Weapon models of the bot soldier (barrel along -z, origin at the pistol grip) + muzzle / hand grip tables.
import * as THREE from 'three';
import { part, box, cyl, merge } from './body-prim.js';

const METAL = 0x2a2c2f, METAL2 = 0x3a3d41, SCOPE = 0x181a1c;

export function buildRifle() {
  return merge([
    part(box(0.052, 0.085, 0.36), METAL, { pos: [0, 0.03, -0.1] }),
    part(box(0.044, 0.095, 0.2), METAL2, { pos: [0, 0.0, 0.2], rot: [0.08, 0, 0] }),              // stock
    part(box(0.058, 0.065, 0.26), METAL2, { pos: [0, 0.015, -0.4] }),                            // handguard
    part(cyl(0.011, 0.34, 8), METAL, { pos: [0, 0.03, -0.7], rot: [Math.PI / 2, 0, 0] }),
    part(cyl(0.02, 0.07, 8), SCOPE, { pos: [0, 0.03, -0.88], rot: [Math.PI / 2, 0, 0] }),
    part(box(0.036, 0.15, 0.065), METAL, { pos: [0, -0.1, -0.12], rot: [0.25, 0, 0] }),          // magazine
    part(box(0.034, 0.1, 0.05), METAL, { pos: [0, -0.07, 0.03], rot: [-0.3, 0, 0] }),            // grip
    part(box(0.04, 0.045, 0.1), SCOPE, { pos: [0, 0.1, -0.1] }),                                 // optic
  ]);
}

export function buildSniper() {
  return merge([
    part(box(0.05, 0.08, 0.42), METAL, { pos: [0, 0.03, -0.1] }),
    part(box(0.05, 0.11, 0.26), 0x3a3226, { pos: [0, -0.005, 0.25], rot: [0.06, 0, 0] }),
    part(cyl(0.013, 0.62, 8), METAL, { pos: [0, 0.035, -0.62], rot: [Math.PI / 2, 0, 0] }),
    part(cyl(0.024, 0.14, 8), SCOPE, { pos: [0, 0.035, -0.96], rot: [Math.PI / 2, 0, 0] }),
    part(cyl(0.03, 0.26, 10), SCOPE, { pos: [0, 0.115, -0.1], rot: [Math.PI / 2, 0, 0] }),       // scope tube
    part(box(0.03, 0.04, 0.05), METAL, { pos: [0, 0.075, -0.1] }),
    part(box(0.03, 0.09, 0.05), METAL, { pos: [0, -0.07, -0.04] }),
    part(cyl(0.006, 0.28, 6), METAL, { pos: [0.03, -0.1, -0.7], rot: [0.5, 0, 0] }),             // bipod
  ]);
}

export function buildPistol() {
  return merge([
    part(box(0.032, 0.05, 0.17), METAL, { pos: [0, 0.055, -0.06] }),
    part(box(0.034, 0.1, 0.05), METAL2, { pos: [0, -0.01, 0.01], rot: [-0.2, 0, 0] }),
  ]);
}

/** Shoulder-fired launcher (barrel along -z, origin at the shoulder rest). */
export function buildRpg() {
  return merge([
    part(cyl(0.06, 1.0, 10), 0x3b4034, { pos: [0, 0, -0.05], rot: [Math.PI / 2, 0, 0] }),
    part(cyl(0.085, 0.14, 10), 0x2a2c2f, { pos: [0, 0, 0.5], rot: [Math.PI / 2, 0, 0] }),         // rear flare
    part(new THREE.ConeGeometry(0.075, 0.2, 10), 0x6b7355, { pos: [0, 0, -0.68], rot: [-Math.PI / 2, 0, 0] }),   // warhead
    part(box(0.03, 0.09, 0.22), METAL, { pos: [0, -0.09, -0.05] }),                                // grip
    part(box(0.03, 0.05, 0.1), SCOPE, { pos: [0, 0.09, -0.15] }),                                   // sight
  ]);
}
export const RPG_MUZZLE_Z = -0.78;

export const WEAPON_MUZZLE_Z = { rifle: -0.93, sniper: -1.05, pistol: -0.16 };
export const WEAPON_GRIP = {
  rifle: { right: [0, -0.02, 0.02], left: [0, -0.01, -0.3], mag: [0, -0.12, -0.12], charge: [0.03, 0.06, -0.02] },
  sniper: { right: [0, -0.02, 0.02], left: [0, -0.01, -0.3], mag: [0, -0.1, -0.06], charge: [0.04, 0.07, -0.02] },
  pistol: { right: [0, -0.02, 0.02], left: [0, -0.04, -0.02], mag: [0, -0.06, 0.02], charge: [0, 0.07, -0.03] },
};

