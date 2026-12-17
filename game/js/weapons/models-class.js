// First-person models of the class weapons: compact SMG (medic) and carbine (engineer).
// Same conventions as models.js (forward -Z, origin near the grip); lower detail than the rifle.
import * as THREE from 'three';
import { ModelBuilder, holder } from './modelkit.js';
import { rightGripHand, leftSupportHand } from './hands.js';

export function pistolGrip(b, M) {
  b.profile(M.polymer, [[0.045, -0.016], [0.088, -0.016], [0.086, -0.05], [0.118, -0.118], [0.082, -0.124], [0.066, -0.075], [0.044, -0.04]], 0.032, 0.005);
  b.rbox(M.metal, 0.004, 0.012, 0.075, 0.0015, 0, -0.03, 0.02);            // trigger guard
  b.rbox(M.metal, 0.004, 0.032, 0.01, 0.0015, 0, -0.016, -0.02);
  b.rbox(M.dark, 0.005, 0.024, 0.008, 0.002, 0, -0.012, 0.022, 0.3, 0, 0); // trigger
}

export function hands(root, M, leftZ, leftW) {
  const handR = holder(0, -0.082, 0.078);
  handR.add(rightGripHand(M));
  handR.rotation.x = 0.38;
  root.add(handR);
  const handL = holder(0, 0.0, leftZ);
  handL.add(leftSupportHand(M, leftW));
  root.add(handL);
  return { handR, handL };
}

export function charge(root, M, z) {
  const c = holder(0, 0.07, z);
  new ModelBuilder().rbox(M.dark, 0.022, 0.014, 0.04, 0.004).build(c);
  root.add(c);
  return c;
}

/** SMG: short boxy receiver, shrouded barrel with a suppressor-length muzzle, straight stick mag, folding wire stock. */
export function buildSmg(M) {
  const root = new THREE.Group();
  const b = new ModelBuilder();
  b.profile(M.metal, [[-0.27, 0.0], [-0.27, 0.06], [0.14, 0.064], [0.16, 0.05], [0.16, 0.0]], 0.046, 0.004);        // receiver
  b.rbox(M.dark, 0.005, 0.022, 0.07, 0.002, 0.0245, 0.036, -0.07);                                                    // ejection port
  b.rbox(M.dark, 0.026, 0.01, 0.34, 0.003, 0, 0.069, -0.06);                                                          // rail
  for (let i = 0; i < 6; i++) b.rbox(M.dark, 0.03, 0.006, 0.01, 0.002, 0, 0.075, -0.2 + i * 0.05);
  b.lathe(M.polymer, [[0.034, -0.46], [0.036, -0.452], [0.036, -0.27], [0.034, -0.27]], 12, 0, 0.026, 0);            // handguard / shroud
  for (let i = 0; i < 4; i++) b.rbox(M.dark, 0.074, 0.008, 0.02, 0.002, 0, 0.026, -0.3 - i * 0.04);                  // cooling slots
  b.lathe(M.dark, [[0.0125, -0.5], [0.0125, -0.46], [0.0095, -0.46], [0.0095, -0.52]], 12, 0, 0.026, 0);             // barrel + muzzle
  b.rbox(M.dark, 0.034, 0.03, 0.05, 0.006, 0, 0.034, -0.4);                                                           // sight base
  b.rbox(M.dark, 0.006, 0.02, 0.006, 0.0015, 0, 0.092, -0.4);                                                         // front post
  b.rbox(M.dark, 0.03, 0.022, 0.05, 0.004, 0, 0.082, 0.08);                                                           // rear aperture
  pistolGrip(b, M);
  for(const s of [-1,1])for(let n=0;n<4;n++)
    b.box(M.steel,.004,.028,.007,s*.022,.035,.01+n*.012,-.25);
  // folding wire stock: two rods + butt pad
  b.cylZ(M.dark, 0.005, 0.005, 0.2, 0.026, 0.03, 0.26, 6);
  b.cylZ(M.dark, 0.005, 0.005, 0.2, -0.026, 0.03, 0.26, 6);
  b.rbox(M.rubber, 0.062, 0.07, 0.014, 0.005, 0, 0.0, 0.366);
  b.build(root);

  const mag = new THREE.Group();
  const mb = new ModelBuilder();
  mb.profile(M.metal, [[-0.085, -0.02], [-0.045, -0.02], [-0.04, -0.2], [-0.088, -0.2]], 0.028, 0.003);
  mb.rbox(M.dark, 0.032, 0.012, 0.05, 0.004, 0, -0.205, -0.066);
  mb.build(mag);
  root.add(mag);

  const c = charge(root, M, 0.06);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.026, -0.52);
  root.add(muzzle);
  const h = hands(root, M, -0.24, 0.034);
  return { root, muzzle, mag, charge: c, handL: h.handL, handR: h.handR };
}

/** Carbine: mid-length rifle with wood-tone polymer furniture, iron sights, a muzzle brake and a fixed stock. */
export function buildCarbine(M) {
  const root = new THREE.Group();
  const b = new ModelBuilder();
  b.profile(M.metal, [[-0.2, 0.014], [-0.2, 0.062], [0.1, 0.066], [0.105, 0.014]], 0.044, 0.004);                    // upper
  b.profile(M.metal, [[-0.13, 0.016], [0.105, 0.016], [0.105, -0.014], [0.0, -0.018], [-0.072, -0.022], [-0.082, -0.05], [-0.125, -0.05]], 0.04, 0.004);
  b.rbox(M.dark, 0.005, 0.022, 0.07, 0.002, 0.0235, 0.038, -0.06);                                                    // ejection port
  b.rbox(M.dark, 0.026, 0.01, 0.2, 0.003, 0, 0.068, -0.05);                                                           // short rail
  b.rbox(M.metal, 0.052, 0.036, 0.055, 0.006, 0, -0.038, -0.1);                                                       // magwell
  b.lathe(M.polymer, [[0.032, -0.44], [0.035, -0.432], [0.035, -0.2], [0.034, -0.2]], 12, 0, 0.012, 0);               // handguard
  for (let i = 0; i < 4; i++) {
    const z = -0.26 - i * 0.045;
    b.rbox(M.dark, 0.003, 0.012, 0.028, 0.0012, 0.0345, 0.012, z);
    b.rbox(M.dark, 0.003, 0.012, 0.028, 0.0012, -0.0345, 0.012, z);
  }
  b.lathe(M.metal, [[0.0085, -0.44], [0.0085, -0.6]], 10, 0, 0.012, 0);                                               // barrel
  b.lathe(M.dark, [[0.0095, -0.585], [0.0135, -0.592], [0.0135, -0.66], [0.0095, -0.66]], 12, 0, 0.012, 0);          // brake
  b.rbox(M.dark, 0.024, 0.04, 0.04, 0.006, 0, 0.034, -0.44);                                                          // gas block
  b.rbox(M.dark, 0.008, 0.05, 0.01, 0.002, 0, 0.08, -0.44);                                                           // front sight post
  b.rbox(M.dark, 0.03, 0.026, 0.03, 0.004, 0, 0.082, 0.02);                                                           // rear sight
  pistolGrip(b, M);
  b.profile(M.polymer, [[0.1, 0.046], [0.2, 0.05], [0.29, 0.042], [0.296, -0.07], [0.2, -0.046], [0.1, -0.026]], 0.038, 0.006);   // fixed stock
  b.rbox(M.wood,.042,.013,.125,.005,0,.046,.207);
  for(let n=0;n<3;n++)b.rbox(M.rubber,.045,.078,.009,.003,0,.005,.14+n*.012);
  b.rbox(M.rubber, 0.044, 0.1, 0.014, 0.005, 0, -0.012, 0.3);
  b.build(root);

  const mag = new THREE.Group();
  const mb = new ModelBuilder();
  mb.profile(M.metal, [[-0.078, -0.03], [-0.03, -0.03], [-0.024, -0.12], [-0.01, -0.17], [-0.05, -0.178], [-0.066, -0.1]], 0.03, 0.003);
  mb.rbox(M.dark, 0.034, 0.012, 0.05, 0.004, 0, -0.176, -0.03);
  mb.build(mag);
  root.add(mag);

  const c = charge(root, M, 0.07);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.012, -0.665);
  root.add(muzzle);
  const h = hands(root, M, -0.28, 0.037);
  return { root, muzzle, mag, charge: c, handL: h.handL, handR: h.handR };
}
