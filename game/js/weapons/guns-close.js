// First-person models: pump shotgun, breaching shotgun, PDW, grenade launcher, light mortar. Kit: guns-kit.js, parts: gunparts.js.
import * as THREE from 'three';
import { GunBuilder } from './gunparts.js';
import { part, longHands, chargeHandle } from './guns-main.js';
import { at, buttPad, bipod, STOCK } from './guns-kit.js';

/** Pump shotgun body shared by both shotguns: rounded receiver, barrel over tube magazine, ribbed pump, ghost ring sights. */
function pumpGun(M, o) {
  const root = new THREE.Group(), b = new GunBuilder(), { barrel, tube, fur, pz } = o, y = 0.042;
  b.solid(M.dark, [[-0.13, 0.004], [-0.13, 0.054], [-0.122, 0.0605], [0.09, 0.0605], [0.118, 0.05], [0.12, -0.002], [0.1, -0.017], [-0.02, -0.017], [-0.04, 0.0]], 0.04, 0.007, { seg: 3 });
  b.box(M.rubber, 0.001, 0.021, 0.075, 0.0202, 0.04, -0.045); b.bar(M.steel, [[-0.003, -0.008], [0.001, -0.008], [0.0016, 0], [0.001, 0.008], [-0.003, 0.008]], -0.078, -0.012, 0.0006, { x: 0.0196, y: 0.04 });
  b.box(M.rubber, 0.02, 0.001, 0.07, 0, -0.0005, -0.075);                                          // loading port below
  b.pins(M, 0.0202, [[0.085, 0.002], [0.036, 0.0], [-0.11, 0.02]]); b.trigger(M, 0.018, -0.015); b.grip(M, fur);
  b.rail(M.dark, -0.12, 0.05, 0.0595);
  b.tube(M.metal, 0.0128, barrel, -0.12, y, { bore: 0.0095, seg: 20 });
  b.tube(M.metal, 0.0118, tube, -0.12, 0.014, { seg: 18 }); b.tube(M.dark, 0.0135, tube - 0.02, tube + 0.012, 0.014, { seg: 12 });      // magazine tube with knurled cap
  b.solid(M.dark, [[tube + 0.03, 0.004], [tube + 0.05, 0.004], [tube + 0.05, 0.052], [tube + 0.03, 0.052]], 0.031, 0.004);           // barrel clamp
  // pump: contoured with grip ribs
  b.solid(fur, [[pz - 0.095, -0.008], [pz - 0.085, -0.016], [pz + 0.085, -0.018], [pz + 0.095, -0.008], [pz + 0.095, 0.024], [pz - 0.095, 0.024]], 0.047, 0.01, { seg: 3, crease: 1 });
  for (let i = 0; i < 9; i++) b.box(M.rubber, 0.0476, 0.022, 0.0045, 0, 0.004, pz - 0.066 + i * 0.0165);
  for (const s of [-1, 1]) b.box(M.steel, 0.002, 0.006, 0.13, s * 0.0155, 0.026, pz + 0.12);         // action bars
  if (o.deco) o.deco(b, y);
  b.build(root);
  const rear = part(root, (r) => o.stock(r)), optic = part(root, (s) => s.irons(M, 0.09, barrel + 0.035, y + 0.008, 0.02, 0.066));
  return { root, rear, optic, muzzle: at(root, 0, y, barrel - (o.tip || 0.005)), ...longHands(root, M, pz, 0.026, { ly: -0.006 }) };
}

/** "Streuer": long pump shotgun, walnut furniture, shell holder on the receiver. */
export const buildShotgun = (M) => pumpGun(M, {
  barrel: -0.69, tube: -0.56, fur: M.wood, pz: -0.34, stock: (r) => STOCK.full(r, M, 0.118, M.wood),
  deco: (b) => {
    b.solid(M.rubber, [[-0.1, 0.014], [0.06, 0.014], [0.06, 0.03], [-0.1, 0.03]], 0.004, 0.001, { x: -0.022, seg: 1 });
    for (let i = 0; i < 6; i++) { const z = -0.086 + i * 0.026; b.cylY(M.red, 0.0088, 0.0088, 0.036, -0.032, 0.034, z, 12).cylY(M.brass, 0.0092, 0.0095, 0.012, -0.032, 0.011, z, 12); }
  },
});

/** "Türöffner": short breaching gun with toothed standoff muzzle and stubby stock. */
export const buildBreacher = (M) => pumpGun(M, {
  barrel: -0.43, tube: -0.35, fur: M.polymer, pz: -0.235, tip: 0.035,
  stock: (r) => { r.solid(M.polymer, [[0.112, 0.046], [0.2, 0.042], [0.204, -0.05], [0.19, -0.056], [0.15, -0.03], [0.112, -0.012]], 0.036, 0.008, { seg: 3, crease: 1 }); buttPad(r, M, 0.2, 0.044, -0.054); },
  deco: (b, y) => {
    b.tube(M.dark, 0.0195, -0.448, -0.392, y, { bore: 0.012, ch: 0.003, seg: 18 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.box(M.steel, 0.007, 0.0075, 0.02, Math.cos(a) * 0.0158, y + Math.sin(a) * 0.0158, -0.455, 0, 0, a); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.box(M.rubber, 0.0008, 0.008, 0.022, Math.cos(a) * 0.0195, y + Math.sin(a) * 0.0195, -0.42, 0, 0, a); }
  },
});

/** "Wespe" PDW: compact moulded shell with thumb-hole look, reflex sight, slim magazine in front of the grip. */
export function buildPdw(M) {
  const root = new THREE.Group(), b = new GunBuilder();
  b.solid(M.polymer, [[-0.27, 0.012], [-0.262, 0.05], [-0.25, 0.0585], [0.13, 0.0585], [0.142, 0.048], [0.142, -0.004], [0.126, -0.016], [-0.02, -0.018], [-0.036, -0.045], [-0.104, -0.045], [-0.112, -0.018], [-0.25, -0.02], [-0.268, -0.01]], 0.046, 0.009, { seg: 3, crease: 0.9 });
  b.solid(M.dark, [[-0.2, 0.026], [0.1, 0.026], [0.1, 0.052], [-0.19, 0.052]], 0.0475, 0.002);
  b.box(M.rubber, 0.001, 0.018, 0.066, 0.0241, 0.039, -0.07); b.bar(M.steel, [[-0.003, -0.007], [0.001, -0.007], [0.0016, 0], [0.001, 0.007], [-0.003, 0.007]], -0.098, -0.044, 0.0006, { x: 0.0235, y: 0.039 });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) b.box(M.rubber, 0.0008, 0.02, 0.006, s * 0.0232, 0.002, -0.236 + i * 0.017, 0.35);
    b.cylX(M.dark, 0.006, 0.004, s * 0.0235, 0.0, 0.052, 14); b.solid(M.steel, [[0.03, -0.002], [0.052, -0.0025], [0.052, 0.0025], [0.031, 0.0015]], 0.003, 0.0008, { x: s * 0.0255, seg: 1 });
  }
  b.solid(M.polymer, [[-0.114, -0.034], [-0.03, -0.034], [-0.03, -0.054], [-0.114, -0.054]], 0.038, 0.004);
  b.trigger(M, 0.018, -0.016, M.polymer); b.grip(M); b.rail(M.dark, -0.246, 0.12, 0.0578); b.pins(M, 0.0232, [[0.1, 0.004], [-0.19, 0.01], [-0.02, 0.004]]);
  b.solid(M.polymer, [[-0.25, -0.012], [-0.212, -0.012], [-0.214, -0.062], [-0.226, -0.07], [-0.244, -0.066]], 0.03, 0.009, { seg: 3, crease: 1 });          // hand stop
  b.tube(M.metal, 0.0088, -0.36, -0.262, 0.026, { seg: 14 }); b.brake(M, -0.402, 0.026, 0.013, 0.056, 3);
  b.build(root);
  const rear = part(root, (r) => STOCK.rods(r, M, 0.142)), optic = part(root, (o) => o.reflex(M, -0.05, 0.1, 0.066));
  const mag = part(root, (m) => m.mag(M, M.dark, -0.072, -0.04, 0.165, 0.04, 0.022, 0.014, 2));
  return { root, rear, optic, mag, muzzle: at(root, 0, 0.026, -0.407), charge: chargeHandle(root, M, 0.052, 0.14), ...longHands(root, M, -0.17, 0.03, { ly: 0.002 }) };
}

/** 40 mm grenade launcher; mortar = light mortar variant (steel sleeve, bipod, olive). */
function launcher40(M, mortar) {
  const root = new THREE.Group(), b = new GunBuilder(), y = 0.03, fur = mortar ? M.polymer : M.tan, front = mortar ? -0.44 : -0.39;
  b.tube(mortar ? M.olive : M.dark, 0.0315, front, -0.045, y, { bore: 0.0235, ch: 0.004, seg: 24, deep: 0.05 });
  for (const z of mortar ? [front, front + 0.06, -0.16] : [front, -0.12]) b.turn(M.metal, [[0.0305, z], [0.0345, z + 0.002], [0.0345, z + 0.024], [0.0305, z + 0.026]], y, { seg: 24 });
  b.solid(M.metal, [[-0.07, -0.008], [-0.06, -0.016], [0.1, -0.016], [0.112, -0.006], [0.112, 0.05], [0.096, 0.064], [-0.056, 0.064], [-0.07, 0.054]], 0.056, 0.007, { seg: 3 });
  b.cylX(M.steel, 0.009, 0.059, 0, -0.002, -0.05, 16).cylX(M.dark, 0.005, 0.061, 0, -0.002, -0.05, 6);                       // hinge
  b.solid(M.dark, [[0.03, 0.026], [0.074, 0.03], [0.072, 0.042], [0.03, 0.04]], 0.0605, 0.002); b.pins(M, 0.0282, [[0.096, 0.004], [0.04, 0.0]], 0.0032);
  b.solid(fur, [[-0.315, -0.012], [-0.305, -0.034], [-0.09, -0.036], [-0.08, -0.012], [-0.08, 0.02], [-0.315, 0.02]], 0.058, 0.012, { seg: 3, crease: 1 });
  for (let i = 0; i < 10; i++) b.box(M.rubber, 0.0586, 0.026, 0.0045, 0, -0.01, -0.285 + i * 0.02);
  b.trigger(M, 0.018, -0.014, M.dark); b.grip(M, fur); b.rail(M.dark, -0.05, 0.09, 0.0628);
  if (mortar) bipod(b, M, front + 0.045, -0.012, 0.2);
  b.build(root);
  const rear = part(root, (r) => (mortar ? STOCK.frame(r, M, 0.11) : STOCK.full(r, M, 0.11, fur)));
  const optic = part(root, (s) => {   // fold-up leaf sight + front post
    s.solid(M.dark, [[-0.03, 0.07], [0.012, 0.07], [0.008, 0.078], [-0.026, 0.078]], 0.03, 0.002);
    s.bar(M.dark, [[-0.0165, 0.074], [0.0165, 0.074], [0.0165, 0.122], [0.013, 0.126], [-0.013, 0.126], [-0.0165, 0.122]], -0.012, -0.006, 0.0008, { holes: [[[-0.0125, 0.079], [-0.0125, 0.121], [0.0125, 0.121], [0.0125, 0.079]]] });
    s.box(M.dark, 0.026, 0.0022, 0.004, 0, 0.0935, -0.009); for (let i = 0; i < 3; i++) s.box(M.steel, 0.006, 0.001, 0.001, 0.0095, 0.103 + i * 0.006, -0.0055);
    s.solid(M.dark, [[front + 0.012, y + 0.03], [front + 0.03, y + 0.03], [front + 0.024, 0.098], [front + 0.02, 0.1], [front + 0.016, 0.098]], 0.005, 0.0008).box(M.dot, 0.0035, 0.0035, 0.001, 0, 0.097, front + 0.0255);
  });
  const warhead = part(root, (w) => w.turn(M.olive, [[0, -0.034], [0.009, -0.031], [0.018, -0.018], [0.0225, 0], [0.0225, 0.05], [0, 0.05]], y, { seg: 18 }).turn(M.brass, [[0.022, 0.004], [0.0232, 0.004], [0.0232, 0.012], [0.022, 0.012]], y, { seg: 18 }));
  warhead.position.z = front + 0.014;
  return { root, rear, optic, warhead, muzzle: at(root, 0, y, front - 0.04), ...longHands(root, M, -0.2, 0.03, { ly: -0.02 }) };
}
/** "Kobold" and "Mörserchen". */
export const buildGlauncher = (M) => launcher40(M, false);
export const buildMortar = (M) => launcher40(M, true);
