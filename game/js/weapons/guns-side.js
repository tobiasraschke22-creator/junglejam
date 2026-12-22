// First-person models of the sidearms and hand tools: revolver, dart pistol, welding torch, throwing axe. `pistolLike`: viewmodel-parts.js.
import * as THREE from 'three';
import { GunBuilder } from './gunparts.js';
import { holder } from './modelkit.js';
import { rightGripHand, pistolSupportHand } from './hands.js';
import { longHands } from './guns-main.js';
import { at } from './guns-kit.js';

function sideHands(root, M) {
  const handR = holder(0, -0.056, 0.046), handL = holder(0, -0.056, 0.046);
  handR.add(rightGripHand(M, -0.004)); handR.rotation.x = 0.2; handL.add(pistolSupportHand(M));
  root.add(handR, handL);
  return { handR, handL };
}
const GRIP = [[0.036, 0.004], [0.082, 0.008], [0.094, -0.002], [0.084, -0.022], [0.09, -0.05], [0.108, -0.104], [0.106, -0.118], [0.062, -0.122], [0.057, -0.112], [0.05, -0.086], [0.047, -0.06], [0.038, -0.046], [0.034, -0.03]];

/** "Sechser": heavy revolver, fluted cylinder with cartridge heads, ribbed barrel, walnut grip. */
export function buildRevolver(M) {
  const root = new THREE.Group(), b = new GunBuilder();
  b.solid(M.steel, [[-0.07, 0.04], [0.05, 0.041], [0.07, 0.034], [0.084, 0.012], [0.08, -0.01], [0.044, -0.018], [0.04, -0.03], [-0.014, -0.031], [-0.03, -0.026], [-0.062, -0.018], [-0.07, -0.01]], 0.021, 0.004,
    { seg: 3, holes: [[[-0.05, -0.013], [-0.05, 0.031], [0.014, 0.031], [0.014, -0.013]]] });
  b.trigger(M, 0.018, -0.02, M.steel);
  const c = 0.0095, cz0 = -0.049, cz1 = 0.0125;
  b.tube(M.dark, 0.0205, cz0, cz1, c, { seg: 24, ch: 0.002 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a);
    b.box(M.rubber, 0.0012, 0.0075, 0.036, x * 0.0202, c + y * 0.0202, -0.03, 0, 0, a);
    const q = a + Math.PI / 6; b.cylZ(M.brass, 0.0055, 0.0055, 0.004, Math.cos(q) * 0.0135, c + Math.sin(q) * 0.0135, 0.0135, 12).cylZ(M.rubber, 0.0042, 0.0042, 0.001, Math.cos(q) * 0.0135, c + Math.sin(q) * 0.0135, cz0 - 0.0003, 10);
  }
  b.tube(M.steel, 0.0088, -0.212, -0.062, 0.028, { bore: 0.0056, seg: 18 });
  b.solid(M.steel, [[-0.205, 0.004], [-0.198, -0.002], [-0.064, -0.004], [-0.064, 0.022], [-0.205, 0.022]], 0.014, 0.004, { seg: 3, crease: 1 });                      // full underlug
  b.solid(M.steel, [[-0.208, 0.034], [-0.06, 0.034], [-0.06, 0.0425], [-0.208, 0.0425]], 0.009, 0.0012);
  for (let i = 0; i < 4; i++) b.box(M.rubber, 0.0094, 0.0035, 0.018, 0, 0.0375, -0.184 + i * 0.03);
  b.solid(M.dark, [[-0.206, 0.042], [-0.178, 0.042], [-0.184, 0.0525], [-0.194, 0.0525]], 0.0036, 0.0006, { seg: 1 }).box(M.dot, 0.0028, 0.0045, 0.0008, 0, 0.0498, -0.1836);
  b.bar(M.dark, [[-0.0105, 0.04], [0.0105, 0.04], [0.0095, 0.0525], [0.0028, 0.0525], [0.0028, 0.047], [-0.0028, 0.047], [-0.0028, 0.0525], [-0.0095, 0.0525]], 0.032, 0.044, 0.0006);
  b.solid(M.dark, [[0.054, 0.02], [0.072, 0.024], [0.079, 0.04], [0.093, 0.044], [0.09, 0.05], [0.074, 0.05], [0.062, 0.036]], 0.0075, 0.0015);                        // hammer
  b.solid(M.dark, [[0.02, 0.008], [0.036, 0.006], [0.036, 0.014], [0.02, 0.014]], 0.003, 0.0008, { x: -0.0115, seg: 1 });
  b.solid(M.wood, GRIP, 0.029, 0.009, { seg: 4, crease: 1.1 });
  for (const s of [-1, 1]) { b.cylX(M.brass, 0.005, 0.002, s * 0.0145, -0.05, 0.068, 14); for (let i = 0; i < 6; i++) b.box(M.rubber, 0.0008, 0.0012, 0.026, s * 0.0147, -0.068 - i * 0.006, 0.077, -0.2); }
  b.pins(M, 0.0105, [[-0.056, -0.012], [0.03, -0.012], [0.05, 0.022]], 0.0022);
  b.build(root);
  return { root, muzzle: at(root, 0, 0.028, -0.216), pistolLike: true, ...sideHands(root, M) };
}

/** "Betäuber": dart pistol with gas bottle under the barrel and see-through dart rack on top. */
export function buildDartgun(M) {
  const root = new THREE.Group(), b = new GunBuilder();
  b.solid(M.tan, [[-0.1, 0.0], [-0.1, 0.042], [0.06, 0.042], [0.082, 0.032], [0.088, 0.004], [0.08, -0.016], [0.04, -0.018], [0.0, -0.02], [-0.03, -0.014], [-0.09, -0.012]], 0.034, 0.007, { seg: 3, crease: 0.9 });
  b.solid(M.dark, [[-0.09, 0.012], [0.05, 0.012], [0.05, 0.032], [-0.09, 0.032]], 0.0352, 0.002);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.box(M.rubber, 0.0008, 0.014, 0.004, s * 0.0178, 0.022, 0.012 + i * 0.008, 0.2);
  b.trigger(M, 0.018, -0.017, M.tan); b.solid(M.tan, GRIP, 0.03, 0.008, { seg: 3, crease: 1 });
  for (const s of [-1, 1]) b.solid(M.rubber, [[0.052, -0.03], [0.078, -0.03], [0.098, -0.106], [0.064, -0.108]], 0.002, 0.0006, { seg: 1, x: s * 0.015 });
  b.tube(M.dark, 0.0115, -0.215, -0.095, 0.024, { bore: 0.0078, seg: 18 }).tube(M.metal, 0.0145, -0.2, -0.165, 0.024, { seg: 18 });
  b.turn(M.steel, [[0, -0.186], [0.008, -0.184], [0.0145, -0.172], [0.0145, -0.07], [0.01, -0.055], [0, -0.05]], -0.006, { seg: 18 }).turn(M.red, [[0.0142, -0.15], [0.015, -0.15], [0.015, -0.142], [0.0142, -0.142]], -0.006, { seg: 18 });
  b.solid(M.dark, [[-0.168, -0.02], [-0.156, -0.02], [-0.156, 0.03], [-0.168, 0.03]], 0.03, 0.003);
  // dart rack: rails, window, three darts
  b.solid(M.dark, [[-0.085, 0.04], [0.03, 0.04], [0.03, 0.046], [-0.085, 0.046]], 0.028, 0.0015);
  for (const z of [-0.082, 0.026]) b.solid(M.dark, [[z - 0.005, 0.042], [z + 0.005, 0.042], [z + 0.005, 0.068], [z - 0.005, 0.068]], 0.026, 0.002);
  for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.0075; b.cylZ(M.red, 0.0028, 0.0034, 0.03, x, 0.054, 0.0, 10).cylZ(M.steel, 0.001, 0.0024, 0.045, x, 0.054, -0.0375, 8); }
  b.box(M.glass, 0.024, 0.02, 0.098, 0, 0.056, -0.028);
  b.solid(M.dark, [[-0.088, 0.066], [-0.076, 0.066], [-0.079, 0.084], [-0.085, 0.084]], 0.0036, 0.0006, { seg: 1 });
  b.bar(M.dark, [[-0.011, 0.066], [0.011, 0.066], [0.01, 0.084], [0.003, 0.084], [0.003, 0.077], [-0.003, 0.077], [-0.003, 0.084], [-0.01, 0.084]], 0.021, 0.031, 0.0006);
  b.build(root);
  return { root, muzzle: at(root, 0, 0.024, -0.22), pistolLike: true, ...sideHands(root, M) };
}

/** "Schneider": welding torch, twin gas bottles with valve and gauge, hoses, heat shield and copper nozzle. */
export function buildCutter(M) {
  const root = new THREE.Group(), b = new GunBuilder(), y = 0.03;
  b.solid(M.dark, [[-0.13, 0.002], [-0.13, 0.05], [-0.118, 0.06], [0.08, 0.06], [0.1, 0.046], [0.1, -0.004], [0.086, -0.017], [-0.02, -0.018], [-0.04, 0.0]], 0.042, 0.006, { seg: 3 });
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.box(M.rubber, 0.0008, 0.026, 0.005, s * 0.0212, 0.032, -0.1 + i * 0.013, 0.3);
  b.trigger(M, 0.018, -0.016); b.grip(M); b.pins(M, 0.0212, [[0.08, 0.004], [0.02, 0.004], [-0.115, 0.012]]);
  for (const [s, mat] of [[-1, M.olive], [1, M.metal]]) {   // gas bottles beside the body
    const x = s * 0.036;
    b.turn(mat, [[0, -0.075], [0.012, -0.072], [0.0195, -0.056], [0.0195, 0.088], [0.014, 0.1], [0, 0.103]], 0.01, { seg: 18, x }).turn(M.brass, [[0, -0.095], [0.006, -0.095], [0.006, -0.068], [0, -0.068]], 0.01, { seg: 10, x });
    b.turn(M.rubber, [[0.019, -0.03], [0.0208, -0.03], [0.0208, -0.02], [0.019, -0.02]], 0.01, { seg: 18, x }).turn(M.rubber, [[0.019, 0.05], [0.0208, 0.05], [0.0208, 0.06], [0.019, 0.06]], 0.01, { seg: 18, x });
    b.cylZ(M.rubber, 0.004, 0.004, 0.1, s * 0.029, 0.014, -0.14, 8, 0, s * -0.16, 0);                                                                     // hose
  }
  b.cylY(M.brass, 0.018, 0.018, 0.012, 0, 0.066, -0.03, 20, 1.15).cylY(M.steel, 0.015, 0.015, 0.0128, 0, 0.0663, -0.03, 20, 1.15).box(M.dot, 0.0016, 0.011, 0.0008, 0.003, 0.0665, -0.0232, -0.42, 0, -0.5);   // pressure gauge
  b.tube(M.metal, 0.0165, -0.3, -0.12, y, { seg: 18 }); b.slots(M, 5, -0.15, 0.03, 0.0166, y, { h: 0.006 });
  b.solid(M.polymer, [[-0.3, 0.004], [-0.16, 0.002], [-0.16, -0.022], [-0.29, -0.024]], 0.04, 0.009, { seg: 3, crease: 1 });
  b.tube(M.steel, 0.0085, -0.47, -0.29, y, { seg: 14 }).tube(M.steel, 0.0042, -0.45, -0.29, y - 0.0135, { seg: 10 });
  b.turn(M.dark, [[0, -0.335], [0.034, -0.345], [0.036, -0.34], [0.014, -0.322], [0, -0.32]], y, { seg: 22 });                                           // heat shield
  b.turn(M.brass, [[0, -0.55], [0.0055, -0.55], [0.0085, -0.54], [0.0135, -0.5], [0.0135, -0.46], [0, -0.455]], y, { seg: 18 }).sphere(M.dot, 0.005, 0, y, -0.549);
  b.build(root);
  return { root, muzzle: at(root, 0, y, -0.555), ...longHands(root, M, -0.225, 0.026, { ly: -0.006 }) };
}

/** "Wurfbeil": forged throwing axe with bearded edge, spike, wrapped handle. */
export function buildThrown(M) {
  const root = new THREE.Group(), b = new GunBuilder(), y = 0.02;
  b.solid(M.wood, [[-0.2, y - 0.011], [-0.2, y + 0.011], [-0.06, y + 0.011], [0.06, y + 0.012], [0.118, y + 0.019], [0.126, y + 0.012], [0.122, y - 0.012], [0.112, y - 0.02], [0.05, y - 0.011], [-0.06, y - 0.013]], 0.022, 0.008, { seg: 3, crease: 1.1 });
  for (let i = 0; i < 9; i++) b.solid(M.rubber, [[-0.03 + i * 0.013, y - 0.0145], [-0.019 + i * 0.013, y - 0.0145], [-0.019 + i * 0.013, y + 0.0145], [-0.03 + i * 0.013, y + 0.0145]], 0.0255, 0.004, { seg: 1 });
  b.solid(M.dark, [[-0.21, y - 0.016], [-0.158, y - 0.016], [-0.156, y + 0.016], [-0.164, y + 0.05], [-0.15, y + 0.085], [-0.215, y + 0.088], [-0.212, y + 0.04]], 0.02, 0.005, { seg: 2 });                 // head
  b.solid(M.steel, [[-0.212, y + 0.05], [-0.16, y + 0.05], [-0.146, y + 0.084], [-0.122, y + 0.108], [-0.17, y + 0.124], [-0.222, y + 0.12], [-0.245, y + 0.108], [-0.222, y + 0.084]], 0.007, 0.0032);
  b.solid(M.steel, [[-0.198, y - 0.012], [-0.17, y - 0.012], [-0.182, y - 0.075], [-0.186, y - 0.075]], 0.012, 0.004);                                                                            // spike
  b.pins(M, 0.0102, [[-0.185, y], [-0.176, y + 0.03]], 0.003);
  b.build(root);
  const handR = holder(0, -0.02, 0.05); handR.add(rightGripHand(M)); handR.rotation.x = 0.2; root.add(handR);
  return { root, muzzle: at(root, 0, 0.04, -0.3), handR };
}
