// First-person models of the standard weapons (parts: gunparts.js). Forward is -Z, origin near the grip.
// Each builder returns { root, muzzle, mag, slide, charge, handL, handR }; sight heights must match SET.ads in viewmodel.js.
import * as THREE from 'three';
import { GunBuilder } from './gunparts.js';
import { holder } from './modelkit.js';
import { rightGripHand, leftSupportHand, pistolSupportHand } from './hands.js';

const at = (root, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); root.add(o); return o; };
export const part = (root, fill, h = new THREE.Group()) => { const b = new GunBuilder(); fill(b); b.build(h); root.add(h); return h; };

export function longHands(root, M, z, w, r = {}) {
  const handR = holder(0, r.y || -0.066, r.z || 0.072), handL = holder(0, r.ly || 0, z);
  handR.add(rightGripHand(M)); handR.rotation.x = 0.3; handL.add(leftSupportHand(M, w));
  root.add(handR, handL);
  return { handR, handL };
}
/** T-shaped charging handle behind the receiver. */
export const chargeHandle = (root, M, y, z) => part(root, (b) => b
  .bar(M.dark, [[-0.0085, -0.004], [0.0085, -0.004], [0.0085, 0.003], [-0.0085, 0.003]], -0.05, 0.004, 0.001)
  .solid(M.dark, [[-0.002, -0.005], [0.012, -0.004], [0.01, 0.004], [-0.004, 0.004]], 0.042, 0.0015), holder(0, y, z));

/** Ejection port with bolt carrier, brass deflector, forward assist, selector, bolt catch and pins on a rifle receiver (half width x). */
export function receiverDetails(b, M, x, y, z = -0.05) {
  b.box(M.rubber, 0.001, 0.021, 0.076, x + 0.0002, y, z);
  b.bar(M.steel, [[-0.004, -0.0075], [0.0012, -0.0075], [0.002, 0], [0.0012, 0.0075], [-0.004, 0.0075]], z - 0.03, z + 0.034, 0.0006, { x: x - 0.0004, y });
  b.solid(M.metal, [[z - 0.039, y - 0.012], [z + 0.038, y - 0.012], [z + 0.038, y - 0.018], [z - 0.039, y - 0.018]], 0.004, 0.001, { x: x + 0.001, seg: 1 });
  b.solid(M.metal, [[z + 0.041, y - 0.011], [z + 0.062, y - 0.011], [z + 0.056, y + 0.009], [z + 0.041, y + 0.009]], 0.009, 0.0025, { x: x + 0.002, seg: 1 });
  b.tube(M.steel, 0.0062, z + 0.066, z + 0.09, y - 0.002, { x: x + 0.002, seg: 12 });
  for (const s of [-1, 1]) {
    b.cylX(M.dark, 0.0062, 0.004, s * (x + 0.001), -0.001, 0.052, 14);
    b.solid(M.steel, [[0.03, -0.003], [0.053, -0.0035], [0.053, 0.0015], [0.031, 0.0005]], 0.003, 0.0008, { x: s * (x + 0.003), seg: 1 });
  }
  b.solid(M.dark, [[-0.052, -0.006], [-0.034, -0.006], [-0.034, 0.012], [-0.043, 0.016], [-0.052, 0.012]], 0.004, 0.001, { x: -x - 0.0005, seg: 1 });
  b.cylX(M.dark, 0.0052, 0.005, x + 0.0005, -0.006, -0.044, 12);
}

export function buildRifle(M) {
  const root = new THREE.Group(), b = new GunBuilder();
  // receivers
  b.solid(M.metal, [[-0.212, 0.012], [0.106, 0.012], [0.106, 0.047], [0.096, 0.0585], [-0.206, 0.0585], [-0.212, 0.052]], 0.042, 0.005);
  b.solid(M.metal, [[-0.134, 0.013], [0.108, 0.013], [0.108, -0.004], [0.094, -0.017], [-0.062, -0.02], [-0.068, -0.056], [-0.134, -0.056]], 0.036, 0.004);
  b.solid(M.metal, [[-0.138, -0.044], [-0.064, -0.044], [-0.062, -0.059], [-0.14, -0.059]], 0.043, 0.004);   // flared magazine well
  b.solid(M.dark, [[-0.126, -0.008], [-0.076, -0.008], [-0.076, -0.036], [-0.126, -0.036]], 0.0375, 0.001, { seg: 1 });
  receiverDetails(b, M, 0.0212, 0.034);
  b.pins(M, 0.0182, [[0.093, 0.004], [0.034, 0.002], [0.012, 0.002], [-0.13, 0.004]]);
  b.trigger(M); b.grip(M);
  // slim handguard, one rail over receiver and handguard
  b.bar(M.polymer, [[-0.0165, -0.024], [0.0165, -0.024], [0.0265, -0.012], [0.0265, 0.034], [0.0165, 0.057], [-0.0165, 0.057], [-0.0265, 0.034], [-0.0265, -0.012]], -0.532, -0.214, 0.003);
  b.slots(M, 7, -0.262, 0.041, 0.0267, 0.014, { low: -0.0243 });
  b.slots(M, 7, -0.262, 0.041, 0.0215, 0.0455, { h: 0.006 });
  b.pins(M, 0.0266, [[-0.224, 0.024], [-0.224, 0.004]], 0.003);
  b.rail(M.dark, -0.53, 0.094, 0.0575);
  // barrel, gas block, muzzle
  b.tube(M.metal, 0.0088, -0.756, -0.525, 0.012, { seg: 14 });
  b.solid(M.dark, [[-0.582, -0.001], [-0.548, -0.001], [-0.548, 0.026], [-0.582, 0.022]], 0.023, 0.003);
  b.tube(M.dark, 0.0045, -0.56, -0.528, 0.032, { seg: 10 });
  b.brake(M, -0.818, 0.012, 0.0128, 0.066, 4);
  // buffer tube and adjustable stock
  b.tube(M.dark, 0.0142, 0.1, 0.262, 0.018);
  b.turn(M.steel, [[0, 0.106], [0.0185, 0.106], [0.0185, 0.113], [0, 0.113]], 0.018, { seg: 8 });
  const rear = part(root, (r) => {
    r.solid(M.polymer, [[0.142, 0.04], [0.262, 0.043], [0.274, 0.037], [0.279, -0.07], [0.264, -0.078], [0.246, -0.058], [0.2, -0.018], [0.162, -0.004], [0.142, -0.002]], 0.035, 0.006,
      { holes: [[[0.214, -0.012], [0.256, -0.05], [0.262, -0.046], [0.262, -0.008], [0.256, -0.002], [0.22, -0.002]]] });
    r.solid(M.polymer, [[0.152, 0.036], [0.258, 0.039], [0.262, 0.024], [0.152, 0.02]], 0.045, 0.006);              // cheek rest
    r.solid(M.rubber, [[0.274, 0.044], [0.287, 0.04], [0.292, -0.074], [0.276, -0.081]], 0.037, 0.005);
    for (let i = 0; i < 6; i++) r.box(M.dark, 0.0376, 0.0035, 0.004, 0, 0.026 - i * 0.017, 0.2872 + i * 0.0006);
    r.torus(M.steel, 0.008, 0.0016, -0.0225, 0.006, 0.166, 0, Math.PI / 2, 0);
  });
  // light module, folded back-up sights, reflex sight
  b.solid(M.dark, [[-0.5, 0.0], [-0.44, 0.0], [-0.436, 0.012], [-0.444, 0.024], [-0.5, 0.024]], 0.018, 0.003, { x: -0.0355, y: 0.002 });
  b.tube(M.dark, 0.0105, -0.522, -0.49, 0.013, { x: -0.0365, bore: 0.0082, deep: 0.006 }); b.turn(M.glass, [[0, -0.519], [0.0082, -0.519]], 0.013, { x: -0.0365 });
  b.solid(M.dark, [[-0.516, 0.066], [-0.474, 0.066], [-0.478, 0.077], [-0.508, 0.078]], 0.019, 0.002);
  b.solid(M.dark, [[0.03, 0.066], [0.074, 0.066], [0.068, 0.078], [0.036, 0.078]], 0.022, 0.002);
  b.build(root);
  const optic = part(root, (o) => o.reflex(M, -0.062, 0.1, 0.066));
  const mag = part(root, (m) => m.mag(M, M.tan, -0.098, -0.03, 0.15, 0.05, 0.026, 0.024));
  return { root, rear, mag, optic, muzzle: at(root, 0, 0.012, -0.822), charge: chargeHandle(root, M, 0.0535, 0.107), ...longHands(root, M, -0.34, 0.03) };
}

export function buildPistol(M) {
  const root = new THREE.Group(), b = new GunBuilder();
  // frame with accessory rail, open trigger guard and undercut grip
  b.solid(M.tan, [[-0.116, 0.0145], [0.066, 0.0145], [0.082, 0.012], [0.087, 0.004], [0.078, -0.016], [0.082, -0.04], [0.101, -0.108], [0.101, -0.118], [0.052, -0.118], [0.05, -0.108], [0.046, -0.088], [0.038, -0.06], [0.034, -0.046], [0.024, -0.0425], [-0.03, -0.041],
    [-0.038, -0.034], [-0.041, -0.006], [-0.052, -0.003], [-0.116, -0.003]], 0.0275, 0.004,
  { seg: 3, crease: 0.9, holes: [[[-0.032, -0.006], [0.028, -0.006], [0.03, -0.022], [0.026, -0.0355], [-0.026, -0.0355], [-0.0325, -0.029]]] });
  for (const s of [-1, 1]) {
    b.solid(M.rubber, [[0.042, -0.024], [0.072, -0.024], [0.093, -0.106], [0.059, -0.106]], 0.0022, 0.0007, { seg: 1, x: s * 0.0137 });
    b.solid(M.steel, [[-0.006, 0.006], [0.03, 0.006], [0.03, 0.0105], [-0.006, 0.0095]], 0.003, 0.0008, { seg: 1, x: s * 0.0143 });     // slide stop
  }
  for (let i = 0; i < 3; i++) b.box(M.dark, 0.0281, 0.0035, 0.005, 0, 0.0005, -0.066 - i * 0.013);
  b.solid(M.dark, [[-0.008, -0.004], [0.004, -0.004], [0.003, -0.015], [-0.003, -0.027], [-0.008, -0.026], [-0.004, -0.015]], 0.0075, 0.0015, { seg: 1 });
  b.pins(M, 0.0139, [[0.034, -0.001], [-0.012, 0.002]], 0.002);
  b.cylX(M.dark, 0.0042, 0.0295, 0, -0.024, 0.036, 10);                                                          // magazine release
  b.solid(M.rubber, [[0.05, -0.117], [0.103, -0.117], [0.103, -0.127], [0.046, -0.127]], 0.029, 0.003);          // magazine foot
  b.build(root);

  const slide = part(root, (s) => {
    s.bar(M.dark, [[-0.0135, 0.0155], [0.0135, 0.0155], [0.0135, 0.0385], [0.0085, 0.0465], [-0.0085, 0.0465], [-0.0135, 0.0385]], -0.142, 0.058, 0.0015);
    for (let i = 0; i < 6; i++) for (const x of [-1, 1]) {   // slanted grip grooves, back and front
      s.box(M.rubber, 0.0008, 0.019, 0.0022, x * 0.0136, 0.0275, 0.05 - i * 0.0058, 0.16);
      if (i < 4) s.box(M.rubber, 0.0008, 0.019, 0.0022, x * 0.0136, 0.0275, -0.108 - i * 0.0058, 0.16);
    }
    s.box(M.rubber, 0.012, 0.0008, 0.036, 0.005, 0.0466, -0.028); s.box(M.steel, 0.0095, 0.001, 0.034, 0.0045, 0.0467, -0.028);        // ejection port, chamber
    s.solid(M.steel, [[-0.045, 0.029], [-0.011, 0.029], [-0.011, 0.0385], [-0.045, 0.0385]], 0.001, 0.0002, { seg: 1, x: 0.0136 });
    s.tube(M.steel, 0.0078, -0.149, -0.12, 0.0335, { bore: 0.0048 }); s.tube(M.dark, 0.0042, -0.1435, -0.13, 0.0215, { seg: 10 });
    s.solid(M.dark, [[-0.137, 0.0455], [-0.125, 0.0455], [-0.127, 0.056], [-0.134, 0.056]], 0.0036, 0.0006, { seg: 1 });
    s.bar(M.dark, [[-0.0105, 0.0455], [0.0105, 0.0455], [0.0095, 0.056], [0.003, 0.056], [0.003, 0.0505], [-0.003, 0.0505], [-0.003, 0.056], [-0.0095, 0.056]], 0.038, 0.05, 0.0006);
    for (const x of [-1, 1]) s.box(M.brass, 0.002, 0.002, 0.0006, x * 0.0063, 0.053, 0.0502);
    s.box(M.brass, 0.002, 0.002, 0.0006, 0, 0.0535, -0.1262);
  }, holder(0, 0, 0));
  const mag = part(root, (m) => m.rbox(M.metal, 0.021, 0.098, 0.034, 0.003, 0, -0.062, 0.058, 0.2, 0, 0).rbox(M.rubber, 0.029, 0.011, 0.05, 0.003, 0, -0.115, 0.074, 0.05, 0, 0));
  mag.visible = false;
  const handR = holder(0, -0.054, 0.05), handL = holder(0, -0.056, 0.046);
  handR.add(rightGripHand(M, -0.004)); handR.rotation.x = 0.2; handL.add(pistolSupportHand(M));
  root.add(handR, handL);
  return { root, slide, mag, muzzle: at(root, 0, 0.0335, -0.152), handL, handR };
}
