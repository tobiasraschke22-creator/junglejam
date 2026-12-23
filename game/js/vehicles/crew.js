// Seated soldiers of all vehicles (driver, gunner, riders): one mesh with vertex colours per figure, built once per team and pose.
// Origin = seat anchor: hips at y 0.2, helmet top at y 1.1, looking to -z.
import * as THREE from 'three';
import { VehicleBuilder } from './vehicle-kit.js';

const CLOTH = { c: 0x5c6040 }, VEST = { c: 0x3c422e }, SKIN = { c: 0xb98a68 }, DARK = { c: 0x23251f }, BOOT = { c: 0x3a2f24 }, HELM = { c: 0x444a34 };
const HANDS = { drive: [0.13, 0.52, -0.5], sit: [0.12, 0.34, -0.3], stick: [0.06, 0.4, -0.38] };
const cache = {};

/** pose: 'drive' (hands on a wheel) | 'sit' (hands on the knees) | 'stick' (pilot, visor down) | 'hatch' (upper body only). */
export function crewFigure(M, team, pose = 'drive', low = false) {
  const key = team + pose;
  if (!cache[key]) {
    const b = new VehicleBuilder(low), T = { c: M.team[team].color.getHex() }, pilot = pose === 'stick', seg = low ? 6 : 8, hand = HANDS[pose] || HANDS.drive;
    b.rbox(CLOTH, 0.36, 0.3, 0.24, 0.07, 0, 0.67, 0.01); b.rbox(CLOTH, 0.32, 0.4, 0.23, 0.06, 0, 0.35, 0.02);
    b.rbox(VEST, 0.33, 0.34, 0.29, 0.05, 0, 0.58, 0.015);
    if (!low) for (let i = -1; i <= 1; i++) b.box(VEST, 0.085, 0.13, 0.05, i * 0.1, 0.5, -0.15);
    b.cylY(SKIN, 0.05, 0.055, 0.1, 0, 0.86, 0, 8);
    b.sphere(SKIN, 0.09, 0, 0.945, -0.012, 0.92, 1.15, 1.05, seg);
    b.sphere(HELM, 0.122, 0, 0.985, 0.006, 1, 0.92, 1.12, seg);
    b.cylY(T, 0.124, 0.129, 0.05, 0, 0.98, 0.006, seg + 2);                                      // team band
    b.box(DARK, 0.15, pilot ? 0.06 : 0.04, 0.03, 0, pilot ? 0.945 : 1.035, pilot ? -0.105 : -0.118, pilot ? 0 : -0.4);   // visor down / goggles up
    for (const s of [-1, 1]) {
      const sh = [s * 0.2, 0.75, 0], el = [s * 0.27, 0.47, -0.12], h = [s * hand[0], hand[1], hand[2]];
      b.rod(CLOTH, el, sh, 0.055, low ? 5 : 7, 0.07); b.rod(CLOTH, h, el, 0.04, low ? 5 : 7, 0.054);
      b.sphere(DARK, 0.047, h[0], h[1], h[2], 1, 0.9, 1.2, 6);
      b.box(T, 0.035, 0.09, 0.1, s * 0.255, 0.66, -0.03);                                     // team tab on the arm
      if (pose === 'hatch') continue;
      const kn = [s * 0.14, 0.24, -0.46], an = [s * 0.13, -0.14, -0.5];
      b.rod(CLOTH, kn, [s * 0.1, 0.19, 0.02], 0.072, low ? 5 : 7, 0.09); b.rod(CLOTH, an, kn, 0.052, low ? 5 : 7, 0.07);
      b.box(VEST, 0.1, 0.1, 0.05, s * 0.14, 0.23, -0.52);
      b.rbox(BOOT, 0.1, 0.1, 0.25, 0.02, s * 0.13, -0.18, -0.54);
    }
    cache[key] = b.tinted();
  }
  const g = new THREE.Group(), m = new THREE.Mesh(cache[key], M.crew);
  m.userData.shared = true;
  g.add(m); g.visible = false;
  return g;
}
