// First-person weapon models: bevelled extrusions + lathed barrels, merged per material.
// Forward is -Z, origin near the grip. Each builder returns { root, muzzle, mag, slide, bolt, charge, handL, handR }.
import * as THREE from 'three';
import { ModelBuilder, holder } from './modelkit.js';
import { rightGripHand, leftSupportHand, pistolSupportHand } from './hands.js';
export { buildSniper } from './models-sniper.js';

export function buildRifle(M) {
  const root = new THREE.Group();
  const b = new ModelBuilder();
  // receivers
  b.profile(M.metal, [[-0.21, 0.014], [-0.21, 0.063], [0.03, 0.066], [0.1, 0.058], [0.105, 0.014]], 0.044, 0.004);
  b.profile(M.metal, [[-0.13, 0.016], [0.105, 0.016], [0.105, -0.014], [0.05, -0.018], [0.0, -0.018], [-0.03, -0.022],
    [-0.072, -0.022], [-0.082, -0.052], [-0.125, -0.052]], 0.04, 0.004);
  b.rbox(M.dark, 0.005, 0.024, 0.08, 0.002, 0.0235, 0.038, -0.07);        // ejection port + dust cover
  b.rbox(M.brass, 0.003, 0.008, 0.02, 0.001, 0.0255, 0.03, -0.05);        // brass peeking out
  b.rbox(M.metal, 0.014, 0.016, 0.03, 0.004, 0.026, 0.022, 0.0);          // forward assist
  b.rbox(M.metal, 0.036, 0.012, 0.05, 0.004, 0, 0.066, 0.07);            // charging handle housing
  b.rbox(M.metal, 0.052, 0.04, 0.06, 0.006, 0, -0.04, -0.1);              // flared magwell
  // top rail with ribs
  b.rbox(M.dark, 0.026, 0.01, 0.5, 0.003, 0, 0.068, -0.15);
  for (let i = 0; i < 14; i++) b.rbox(M.dark, 0.03, 0.006, 0.011, 0.002, 0, 0.074, -0.4 + i * 0.036);
  // handguard with M-LOK slots
  b.lathe(M.polymer, [[0.031, -0.535], [0.034, -0.528], [0.034, -0.24], [0.0375, -0.232], [0.0375, -0.205]], 12, 0, 0.012, 0);
  b.lathe(M.dark, [[0.0355, -0.236], [0.0385, -0.232], [0.0385, -0.216], [0.0355, -0.212]], 12, 0, 0.012, 0);
  for (let i = 0; i < 6; i++) {
    const z = -0.29 - i * 0.04;
    b.rbox(M.dark, 0.003, 0.012, 0.026, 0.0012, 0.0345, 0.012, z);
    b.rbox(M.dark, 0.003, 0.012, 0.026, 0.0012, -0.0345, 0.012, z);
    b.rbox(M.dark, 0.012, 0.003, 0.026, 0.0012, 0, -0.0225, z);
  }
  // barrel, gas block, front sight, flash hider
  b.lathe(M.metal, [[0.0085, -0.56], [0.0085, -0.69], [0.0105, -0.69], [0.0105, -0.725], [0.0085, -0.725], [0.0085, -0.76]], 10, 0, 0.012, 0);
  b.rbox(M.dark, 0.028, 0.034, 0.045, 0.006, 0, 0.034, -0.56);
  b.rbox(M.dark, 0.008, 0.045, 0.01, 0.002, 0, 0.074, -0.56);
  b.rbox(M.dark, 0.018, 0.012, 0.014, 0.003, 0, 0.052, -0.56);
  b.lathe(M.dark, [[0.0095, -0.745], [0.0138, -0.752], [0.0138, -0.8], [0.0128, -0.812], [0.009, -0.812]], 12, 0, 0.012, 0);
  for (let i = 0; i < 3; i++) b.lathe(M.metal, [[0.0138, -0.765 - i * 0.014], [0.0148, -0.765 - i * 0.014], [0.0148, -0.771 - i * 0.014], [0.0138, -0.771 - i * 0.014]], 12, 0, 0.012, 0);
  // grip + trigger group
  b.profile(M.polymer, [[0.045, -0.016], [0.088, -0.016], [0.086, -0.05], [0.118, -0.118], [0.082, -0.124], [0.066, -0.075], [0.044, -0.04]], 0.032, 0.005);
  b.rbox(M.metal, 0.004, 0.012, 0.075, 0.0015, 0, -0.03, 0.02);            // trigger guard (bottom)
  b.rbox(M.metal, 0.004, 0.032, 0.01, 0.0015, 0, -0.016, -0.02);          // guard front
  b.rbox(M.metal, 0.004, 0.024, 0.01, 0.0015, 0, -0.016, 0.052);          // guard rear
  b.rbox(M.dark, 0.005, 0.024, 0.008, 0.002, 0, -0.012, 0.022, 0.3, 0, 0); // trigger
  // buffer tube + collapsible stock
  b.lathe(M.dark, [[0.0148, 0.1], [0.0148, 0.23]], 12, 0, 0.012, 0);
  b.profile(M.polymer, [[0.1, 0.046], [0.2, 0.05], [0.262, 0.044], [0.268, -0.05], [0.2, -0.046], [0.1, -0.026]], 0.04, 0.006);
  b.rbox(M.rubber, 0.044, 0.08, 0.014, 0.005, 0, -0.002, 0.272);
  // Rubber comb, contrasting textile wrap and inset side panels.
  b.rbox(M.rubber,.046,.013,.117,.005,0,.048,.192);
  for(const s of [-1,1]){
    b.rbox(M.dark,.009,.051,.113,.004,s*.021,.003,.195);
    for(let i=0;i<6;i++)b.box(M.polymer,.005,.041,.009,s*.026,.004,.155+i*.016,-.24);
    for(const z of [.11,.123])b.rbox(M.wood,.006,.071,.011,.002,s*.022,.011,z);
    b.rbox(M.steel,.007,.023,.058,.002,s*.029,.036,-.142);
    for(let n=0;n<4;n++)b.box(M.dark,.003,.013,.006,s*.033,.036,-.159+n*.011,.27);
  }
  // angled foregrip
  b.cylY(M.polymer, 0.0155, 0.02, 0.075, 0, -0.06, -0.335, 10);
  b.rbox(M.dark, 0.034, 0.012, 0.045, 0.004, 0, -0.026, -0.335);
  // reflex sight
  b.rbox(M.dark, 0.036, 0.014, 0.082, 0.004, 0, 0.08, -0.06);
  b.rbox(M.dark, 0.008, 0.046, 0.026, 0.003, 0.0195, 0.1, -0.064);
  b.rbox(M.dark, 0.008, 0.046, 0.026, 0.003, -0.0195, 0.1, -0.064);
  b.rbox(M.dark, 0.047, 0.01, 0.072, 0.004, 0, 0.127, -0.063);
  b.box(M.glass, 0.03, 0.04, 0.002, 0, 0.1, -0.09);
  b.box(M.dot, 0.0042, 0.0042, 0.002, 0, 0.1, -0.0885);
  // Fictional expedition livery, baked into the existing material batches.
  for(const side of [-1,1]){
    b.rbox(M.dark,0.008,0.036,0.145,0.003,side*0.024,0.036,-0.024);
    for(let i=0;i<3;i++) b.box(M.brass,0.002,0.026,0.008,side*0.029,0.036,0.025-i*0.019,-0.4);
    b.box(M.steel,0.002,0.004,0.065,side*0.029,0.026,-0.056);
  }
  b.build(root);

  const mag = new THREE.Group();
  const mb = new ModelBuilder();
  mb.profile(M.metal, [[-0.078, -0.03], [-0.03, -0.03], [-0.022, -0.1], [-0.002, -0.162], [-0.04, -0.17], [-0.066, -0.1]], 0.03, 0.003);
  for (let i = 0; i < 3; i++) mb.rbox(M.dark, 0.0325, 0.005, 0.05, 0.0015, 0, -0.06 - i * 0.03, -0.05 + i * 0.004);
  mb.rbox(M.dark, 0.034, 0.012, 0.05, 0.004, 0, -0.17, -0.022);
  mb.rbox(M.brass, 0.012, 0.008, 0.03, 0.003, 0, -0.032, -0.054);
  mb.build(mag);
  root.add(mag);

  const charge = holder(0, 0.07, 0.07);
  new ModelBuilder().rbox(M.dark, 0.022, 0.014, 0.04, 0.004).rbox(M.dark, 0.034, 0.008, 0.012, 0.002, 0, 0.002, 0.024).build(charge);
  root.add(charge);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.012, -0.835);
  root.add(muzzle);

  const handR = holder(0, -0.082, 0.078);
  handR.add(rightGripHand(M));
  handR.rotation.x = 0.38;
  root.add(handR);
  const handL = holder(0, 0.0, -0.33);
  handL.add(leftSupportHand(M, 0.037));
  root.add(handL);
  return { root, muzzle, mag, charge, handL, handR };
}

export function buildPistol(M) {
  const root = new THREE.Group();
  const b = new ModelBuilder();
  // polymer frame incl. dust cover, trigger guard and grip
  b.profile(M.polymer, [[-0.115, 0.014], [0.075, 0.014], [0.086, -0.02], [0.108, -0.125], [0.052, -0.125], [0.04, -0.045],
    [0.0, -0.04], [-0.05, -0.04], [-0.062, -0.022], [-0.085, -0.02], [-0.115, -0.008]], 0.03, 0.005);
  b.rbox(M.rubber, 0.0045, 0.075, 0.046, 0.0015, 0.0155, -0.07, 0.057, 0.2, 0, 0);   // grip panels
  b.rbox(M.rubber, 0.0045, 0.075, 0.046, 0.0015, -0.0155, -0.07, 0.057, 0.2, 0, 0);
  b.rbox(M.dark, 0.034, 0.012, 0.054, 0.004, 0, -0.127, 0.08, 0.2, 0, 0);            // mag base plate
  b.rbox(M.dark, 0.005, 0.016, 0.01, 0.002, 0, -0.016, -0.005, 0.25, 0, 0);          // trigger
  b.rbox(M.steel, 0.02, 0.005, 0.07, 0.002, 0, 0.0155, -0.07);                        // rail
  b.build(root);

  const slide = holder(0, 0.0, 0);
  const sb = new ModelBuilder();
  sb.rbox(M.dark, 0.03, 0.036, 0.19, 0.007, 0, 0.032, -0.045);
  sb.rbox(M.metal, 0.0302, 0.012, 0.19, 0.004, 0, 0.0155, -0.045);
  for (let i = 0; i < 6; i++) {
    sb.rbox(M.metal, 0.0316, 0.03, 0.0035, 0.0012, 0, 0.032, 0.036 - i * 0.0075);   // rear serrations
    sb.rbox(M.metal, 0.0316, 0.026, 0.0035, 0.0012, 0, 0.032, -0.122 + i * 0.0075);  // front serrations
  }
  for(const s of [-1,1])for(let n=0;n<4;n++)
    sb.box(M.steel,.003,.015,.003,s*.015,.028,.007+n*.006,.22);
  sb.rbox(M.dark, 0.012, 0.012, 0.014, 0.003, 0, 0.054, -0.132);                      // front sight
  sb.rbox(M.steel, 0.003, 0.004, 0.003, 0.001, 0, 0.0545, -0.1385);                   // dot
  sb.rbox(M.dark, 0.026, 0.01, 0.016, 0.003, 0, 0.054, 0.034);                        // rear sight block
  sb.rbox(M.dark, 0.007, 0.005, 0.016, 0.001, 0.0065, 0.0575, 0.034);
  sb.rbox(M.dark, 0.007, 0.005, 0.016, 0.001, -0.0065, 0.0575, 0.034);
  sb.rbox(M.steel, 0.004, 0.013, 0.045, 0.002, 0.0155, 0.036, -0.03);                 // ejection port
  sb.lathe(M.steel, [[0.0065, -0.15], [0.0065, -0.135]], 10, 0, 0.028, 0);
  for(const side of [-1,1]){
    sb.box(M.brass,0.002,0.004,0.085,side*0.0156,0.033,-0.07);
    sb.box(M.steel,0.002,0.013,0.008,side*0.0157,0.032,-0.021,-0.33);
  }
  sb.build(slide);
  root.add(slide);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.028, -0.148);
  root.add(muzzle);

  const mag = new THREE.Group();
  new ModelBuilder().rbox(M.metal, 0.026, 0.1, 0.045, 0.004, 0, -0.064, 0.05, 0.2, 0, 0).rbox(M.dark, 0.034, 0.012, 0.052, 0.004, 0, -0.118, 0.063, 0.2, 0, 0).build(mag);
  mag.visible = false;
  root.add(mag);

  const handR = holder(0, -0.056, 0.046);
  handR.add(rightGripHand(M, -0.008));
  handR.rotation.x = 0.2;
  root.add(handR);
  const handL = holder(0, -0.056, 0.046);
  handL.add(pistolSupportHand(M));
  root.add(handL);
  return { root, muzzle, slide, mag, handL, handR };
}

export function buildGrenade(M) {
  const g = new THREE.Group();
  const b = new ModelBuilder();
  b.sphere(M.olive, 0.034, 0, 0, 0, 1, 1.22, 1, 16);
  for (let i = -1; i <= 1; i++) b.torus(M.dark, 0.0345, 0.0025, 0, i * 0.02, 0, Math.PI / 2, 0, 0);
  b.cylY(M.steel, 0.012, 0.014, 0.024, 0, 0.047, 0);
  b.rbox(M.steel, 0.008, 0.075, 0.014, 0.003, 0.034, 0.012, 0, 0, 0, -0.08);
  b.torus(M.steel, 0.013, 0.0022, 0.018, 0.058, 0, 0, Math.PI / 2, 0);
  b.build(g);
  return g;
}
