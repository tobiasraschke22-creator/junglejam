// Bolt-action sniper rifle with wooden stock and a lathed scope.
import * as THREE from 'three';
import { ModelBuilder, holder } from './modelkit.js';
import { rightGripHand, leftSupportHand } from './hands.js';

export function buildSniper(M) {
  const root = new THREE.Group();
  const b = new ModelBuilder();
  // stock (fore-end, comb, butt) + pistol grip, bevelled wood
  b.profile(M.wood, [[-0.5, -0.045], [-0.5, 0.0], [-0.05, 0.0], [0.05, -0.002], [0.14, 0.034], [0.28, 0.05], [0.305, 0.046],
    [0.315, -0.07], [0.22, -0.048], [0.1, -0.036], [0.0, -0.032], [-0.2, -0.052]], 0.05, 0.007);
  b.profile(M.wood, [[0.04, -0.03], [0.1, -0.034], [0.11, -0.08], [0.142, -0.135], [0.096, -0.14], [0.06, -0.09]], 0.042, 0.006);
  b.rbox(M.rubber, 0.05, 0.1, 0.014, 0.005, 0, -0.008, 0.318, 0.06, 0, 0);       // recoil pad
  b.rbox(M.dark, 0.044, 0.01, 0.1, 0.004, 0, -0.05, -0.22);                       // fore-end rail plate
  // barrel + muzzle brake with ports
  b.lathe(M.dark, [[0.0155, -0.12], [0.0155, -0.4], [0.0125, -0.4], [0.0125, -0.5], [0.0112, -0.5], [0.0108, -0.8]], 16, 0, 0.026, 0);
  b.lathe(M.dark, [[0.0112, -0.82], [0.0175, -0.826], [0.0175, -0.9], [0.0125, -0.9]], 14, 0, 0.026, 0);
  for (let i = 0; i < 4; i++) {
    b.rbox(M.rubber, 0.036, 0.006, 0.01, 0.002, 0, 0.026, -0.84 - i * 0.017);
    b.rbox(M.rubber, 0.006, 0.036, 0.01, 0.002, 0, 0.026, -0.84 - i * 0.017);
  }
  // receiver, bolt shroud, ejection port
  b.lathe(M.metal, [[0.021, -0.14], [0.023, -0.12], [0.023, 0.1], [0.02, 0.13]], 16, 0, 0.026, 0);
  b.rbox(M.dark, 0.006, 0.02, 0.07, 0.002, 0.021, 0.028, 0.0);
  b.rbox(M.metal, 0.03, 0.04, 0.1, 0.006, 0.0, 0.006, 0.02);
  b.rbox(M.dark, 0.04, 0.03, 0.09, 0.006, 0, -0.04, -0.02);                       // magazine floor
  b.rbox(M.metal, 0.005, 0.012, 0.085, 0.002, 0, -0.05, 0.05);                    // trigger guard
  b.rbox(M.metal, 0.005, 0.03, 0.012, 0.002, 0, -0.064, 0.098);
  // scope: objective bell, tube, ocular, turrets, rings
  b.lathe(M.dark, [[0.0285, -0.245], [0.0278, -0.2], [0.0148, -0.165], [0.0138, -0.1], [0.0138, 0.09], [0.0215, 0.13], [0.0235, 0.165]], 18, 0, 0.082, 0);
  b.lathe(M.metal, [[0.0238, -0.246], [0.0238, -0.238]], 18, 0, 0.082, 0);
  b.lathe(M.glass, [[0.0, -0.24], [0.0245, -0.24]], 18, 0, 0.082, 0);
  b.lathe(M.rubber, [[0.0238, 0.16], [0.0245, 0.168], [0.0245, 0.176]], 18, 0, 0.082, 0);
  for (const z of [-0.1, 0.04]) {
    b.lathe(M.steel, [[0.0175, z - 0.009], [0.0185, z - 0.009], [0.0185, z + 0.009], [0.0175, z + 0.009]], 16, 0, 0.082, 0);
    b.rbox(M.steel, 0.02, 0.036, 0.028, 0.005, 0, 0.052, z);
  }
  b.cylY(M.dark, 0.011, 0.011, 0.03, 0, 0.113, -0.03, 14);
  b.cylY(M.steel, 0.0105, 0.0105, 0.006, 0, 0.131, -0.03, 14);
  b.cylX(M.dark, 0.011, 0.03, 0.027, 0.082, -0.03, 14);
  for(const side of [-1,1]){
    b.rbox(M.dark,0.009,0.03,0.128,0.003,side*0.021,-0.021,-0.15);
    for(let i=0;i<2;i++) b.box(M.brass,0.002,0.023,0.009,side*0.026,-0.02,-0.109-i*0.023,0.38);
  }
  b.build(root);

  const bolt = holder(0, 0.03, 0.05);
  const bb = new ModelBuilder();
  bb.lathe(M.steel, [[0.0095, -0.03], [0.0095, 0.12], [0.012, 0.125], [0.012, 0.14]], 12);
  bb.cylX(M.steel, 0.0065, 0.06, 0.032, 0.0, 0.11, 8);
  bb.sphere(M.dark, 0.0145, 0.066, 0.0, 0.11, 1, 1, 1, 14);
  bb.build(bolt);
  root.add(bolt);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.026, -0.91);
  root.add(muzzle);

  const handR = holder(0, -0.072, 0.093);
  handR.add(rightGripHand(M));
  handR.rotation.x = 0.45;
  root.add(handR);
  const handL = holder(0, -0.045, -0.3);
  handL.add(leftSupportHand(M, 0.034));
  root.add(handL);
  return { root, muzzle, bolt, handL, handR };
}
