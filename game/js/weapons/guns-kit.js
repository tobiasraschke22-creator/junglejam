// Assembly kit for the remaining long guns: stocks, handguards, optics, bipod, drum, muzzle devices and one configurable gun().
// Built on gunparts.js. Forward is -Z, origin near the grip. `rear` = everything behind the grip; it is hidden while aiming
// (viewmodel-parts.js), because the camera would cut it open.
import * as THREE from 'three';
import { GunBuilder } from './gunparts.js';
import { holder } from './modelkit.js';
import { part, longHands, chargeHandle, receiverDetails } from './guns-main.js';

export const at = (root, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); root.add(o); return o; };

/** Rubber butt pad with grooves; z = front face, top / bottom heights. */
export function buttPad(b, M, z, top, low, w = 0.037) {
  b.solid(M.rubber, [[z, top], [z + 0.013, top - 0.004], [z + 0.018, low + 0.005], [z + 0.002, low - 0.003]], w, 0.005);
  const n = 6, h = (top - low - 0.03) / (n - 1);
  for (let i = 0; i < n; i++) b.box(M.dark, w + 0.0006, 0.0035, 0.004, 0, top - 0.018 - i * h, z + 0.0132 + i * 0.0007);
}

/** Stocks, all starting at z (back of the receiver). */
export const STOCK = {
  full(b, M, z, mat) {
    b.solid(mat, [[z - 0.004, 0.05], [z + 0.03, 0.05], [z + 0.19, 0.045], [z + 0.198, 0.038], [z + 0.2, -0.074], [z + 0.188, -0.082], [z + 0.12, -0.05], [z + 0.05, -0.022], [z - 0.004, -0.012]], 0.037, 0.009, { seg: 3, crease: 1 });
    b.solid(mat, [[z + 0.05, 0.044], [z + 0.17, 0.042], [z + 0.165, 0.057], [z + 0.06, 0.057]], 0.033, 0.006, { seg: 2, crease: 1 });
    buttPad(b, M, z + 0.197, 0.046, -0.08);
    b.pins(M, 0.0186, [[z + 0.012, 0.03], [z + 0.012, 0.002]], 0.003);
    b.torus(M.steel, 0.007, 0.0014, 0, -0.077, z + 0.165, 0, Math.PI / 2, 0);
  },
  adjust(b, M, z, mat) {
    b.tube(M.dark, 0.014, z - 0.005, z + 0.15, 0.018);
    b.turn(M.steel, [[0, z], [0.0182, z], [0.0182, z + 0.007], [0, z + 0.007]], 0.018, { seg: 8 });
    b.solid(mat, [[z + 0.04, 0.041], [z + 0.165, 0.043], [z + 0.174, 0.036], [z + 0.178, -0.07], [z + 0.164, -0.078], [z + 0.13, -0.04], [z + 0.09, -0.012], [z + 0.04, -0.004]], 0.034, 0.006,
      { seg: 2, holes: [[[z + 0.11, -0.006], [z + 0.155, -0.05], [z + 0.161, -0.045], [z + 0.161, -0.004], [z + 0.155, 0.001], [z + 0.116, 0.001]]] });
    b.solid(mat, [[z + 0.05, 0.037], [z + 0.158, 0.04], [z + 0.16, 0.022], [z + 0.05, 0.018]], 0.043, 0.006);
    b.solid(M.dark, [[z + 0.06, -0.004], [z + 0.1, -0.012], [z + 0.098, -0.02], [z + 0.062, -0.012]], 0.012, 0.002);
    buttPad(b, M, z + 0.173, 0.043, -0.076);
  },
  frame(b, M, z) {
    b.solid(M.dark, [[z - 0.004, 0.004], [z + 0.018, 0.004], [z + 0.018, 0.05], [z - 0.004, 0.05]], 0.03, 0.003);
    b.solid(M.dark, [[z + 0.012, 0.046], [z + 0.19, 0.036], [z + 0.2, 0.028], [z + 0.2, -0.058], [z + 0.186, -0.063], [z + 0.012, 0.008]], 0.013, 0.0035,
      { holes: [[[z + 0.028, 0.034], [z + 0.18, 0.026], [z + 0.187, 0.02], [z + 0.187, -0.045], [z + 0.18, -0.048], [z + 0.028, 0.013]]] });
    buttPad(b, M, z + 0.196, 0.04, -0.064, 0.03);
  },
  rods(b, M, z) {
    b.solid(M.dark, [[z - 0.004, 0.0], [z + 0.014, 0.0], [z + 0.014, 0.046], [z - 0.004, 0.046]], 0.05, 0.004);
    for (const s of [-1, 1]) b.tube(M.steel, 0.0042, z, z + 0.19, 0.026, { seg: 10, x: s * 0.021 });
    b.solid(M.dark, [[z + 0.172, 0.042], [z + 0.188, 0.04], [z + 0.19, -0.05], [z + 0.178, -0.054]], 0.05, 0.004);
    buttPad(b, M, z + 0.186, 0.041, -0.052, 0.05);
  },
  precision(b, M, z, mat) {
    b.solid(mat, [[z - 0.004, 0.044], [z + 0.24, 0.044], [z + 0.244, -0.076], [z + 0.23, -0.084], [z + 0.17, -0.06], [z + 0.14, -0.036], [z + 0.06, -0.026], [z - 0.004, -0.014]], 0.04, 0.008,
      { seg: 3, holes: [[[z + 0.07, 0.012], [z + 0.18, 0.014], [z + 0.19, 0.006], [z + 0.188, -0.034], [z + 0.15, -0.018], [z + 0.075, -0.008]]] });
    b.solid(M.rubber, [[z + 0.07, 0.052], [z + 0.2, 0.052], [z + 0.194, 0.07], [z + 0.078, 0.07]], 0.036, 0.008, { seg: 3, crease: 1 });
    for (const d of [0.1, 0.17]) b.tube(M.steel, 0.0038, z + d, z + d + 0.0076, 0.049, { seg: 8 });
    b.cylX(M.dark, 0.009, 0.05, 0, 0.032, z + 0.135, 14);
    b.solid(M.steel, [[z + 0.238, 0.03], [z + 0.25, 0.03], [z + 0.25, -0.06], [z + 0.238, -0.06]], 0.022, 0.002);
    buttPad(b, M, z + 0.248, 0.05, -0.084, 0.042);
  },
};

/** Handguards between z0 (front) and z1, bore height y. */
export const GUARD = {
  hex(b, M, z0, z1, y, mat) {
    b.bar(mat, [[-0.016, y - 0.036], [0.016, y - 0.036], [0.026, y - 0.024], [0.026, y + 0.02], [0.016, 0.057], [-0.016, 0.057], [-0.026, y + 0.02], [-0.026, y - 0.024]], z0, z1, 0.003);
    const n = Math.floor((z1 - z0 - 0.05) / 0.041);
    b.slots(M, n, z1 - 0.045, 0.041, 0.0262, y, { low: y - 0.0363 }).pins(M, 0.0261, [[z1 - 0.012, y + 0.012], [z1 - 0.012, y - 0.01]], 0.003);
  },
  round(b, M, z0, z1, y, mat) {
    b.tube(mat, 0.0275, z0, z1, y, { seg: 14, bore: 0.014, ch: 0.004 });
    const n = Math.floor((z1 - z0 - 0.04) / 0.034);
    for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) { const a = -0.5 + k * 1.04; b.box(M.rubber, 0.0008, 0.0085, 0.021, Math.cos(a) * 0.0274, y + Math.sin(a) * 0.0274, z1 - 0.035 - i * 0.034, 0, 0, a); }
    b.turn(M.dark, [[0, z1 - 0.012], [0.0288, z1 - 0.012], [0.0288, z1], [0, z1]], y, { seg: 14 });
  },
  wood(b, M, z0, z1, y, mat) {
    b.solid(mat, [[z0, y - 0.024], [z0 + 0.03, y - 0.034], [z1, y - 0.038], [z1, y + 0.014], [z0, y + 0.012]], 0.05, 0.011, { seg: 3, crease: 1.1 });
    b.solid(mat, [[z0 + 0.03, y + 0.01], [z1, y + 0.01], [z1, y + 0.036], [z0 + 0.04, y + 0.032]], 0.036, 0.01, { seg: 3, crease: 1.1 });
    b.solid(M.dark, [[z0 - 0.008, y - 0.024], [z0 + 0.006, y - 0.027], [z0 + 0.006, y + 0.014], [z0 - 0.008, y + 0.013]], 0.046, 0.004);
    for (const s of [-1, 1]) b.box(M.rubber, 0.0008, 0.007, (z1 - z0) * 0.6, s * 0.0252, y - 0.01, (z0 + z1) / 2);
  },
  ribbed(b, M, z0, z1, y, mat) {
    b.solid(mat, [[z0, y - 0.026], [z1, y - 0.034], [z1, y + 0.022], [z0, y + 0.018]], 0.048, 0.008, { seg: 3, crease: 1 });
    const n = Math.floor((z1 - z0 - 0.02) / 0.018);
    for (let i = 0; i < n; i++) b.box(M.rubber, 0.0486, 0.026, 0.004, 0, y - 0.008, z1 - 0.018 - i * 0.018);
    b.solid(M.dark, [[z0 + 0.01, y + 0.014], [z1, y + 0.014], [z1, 0.056], [z0 + 0.02, 0.05]], 0.026, 0.004);
  },
};

/** Telescopic sight, optical centre at y; zc = middle, k = size, top = rail height. */
export function scope(b, M, y, zc, k = 1, top = 0.067) {
  const f = (z) => zc + z * k, r = (v) => v * k;
  b.turn(M.dark, [[0, f(-0.17)], [r(0.0262), f(-0.17)], [r(0.028), f(-0.166)], [r(0.028), f(-0.12)], [0.0152, f(-0.085)], [0.0152, f(0.075)], [r(0.021), f(0.1)], [r(0.0228), f(0.108)], [r(0.0228), f(0.145)], [r(0.021), f(0.15)], [0, f(0.15)]], y, { seg: 22 });
  b.turn(M.steel, [[0, f(-0.1715)], [r(0.0283), f(-0.1715)], [r(0.0283), f(-0.167)], [0, f(-0.167)]], y, { seg: 22 });
  b.turn(M.glass, [[0, f(-0.1725)], [r(0.0245), f(-0.1725)]], y, { seg: 22 }).turn(M.glass, [[r(0.0185), f(0.1512)], [0, f(0.1512)]], y, { seg: 22 });
  b.turn(M.rubber, [[0, f(0.112)], [r(0.0238), f(0.112)], [r(0.0238), f(0.132)], [0, f(0.132)]], y, { seg: 12 });
  for (const z of [f(-0.062), f(0.052)]) {
    b.turn(M.metal, [[0, z - 0.01], [0.0192, z - 0.01], [0.0192, z + 0.01], [0, z + 0.01]], y, { seg: 16 });
    b.solid(M.metal, [[z - 0.012, top - 0.004], [z + 0.012, top - 0.004], [z + 0.009, y - 0.01], [z - 0.009, y - 0.01]], 0.025, 0.002);
    b.cylX(M.steel, 0.004, 0.031, 0, top + 0.002, z, 6);
  }
  b.rbox(M.dark, 0.033, 0.033, 0.032, 0.004, 0, y, f(-0.006));
  b.cylY(M.dark, 0.0105, 0.0115, 0.018, 0, y + 0.025, f(-0.006), 18).cylX(M.dark, 0.0105, 0.017, 0.0245, y, f(-0.006), 18);
}

/** Folded bipod under the handguard: hinge at z, legs run back. */
export function bipod(b, M, z, y, len = 0.2) {
  b.solid(M.dark, [[z - 0.022, y + 0.004], [z + 0.018, y + 0.004], [z + 0.018, y - 0.01], [z - 0.016, y - 0.012]], 0.04, 0.003);
  for (const s of [-1, 1]) {
    b.tube(M.dark, 0.006, z, z + len * 0.68, y - 0.012, { seg: 10, x: s * 0.0195 }).tube(M.steel, 0.0044, z + len * 0.66, z + len, y - 0.012, { seg: 10, x: s * 0.0195 });
    b.sphere(M.rubber, 0.008, s * 0.0195, y - 0.012, z + len, 1, 1, 1, 10);
  }
}

/** Round drum magazine, centre at (z, y). */
export function drumMag(m, M, z, y, r, w, neck = 0.034) {
  m.solid(M.metal, [[z - 0.027, -0.026], [z + 0.027, -0.026], [z + 0.03, y], [z - 0.03, y]], neck, 0.003);
  const disc = (mat, rr, x0, x1, c) => { const g = new THREE.LatheGeometry([[0, x0], [rr - c, x0], [rr, x0 + c], [rr, x1 - c], [rr - c, x1], [0, x1]].map((p) => new THREE.Vector2(...p)), 28); g.rotateZ(-Math.PI / 2); m._add(g, mat, 0, y, z); };
  disc(M.metal, r, -w / 2, w / 2, 0.005); disc(M.dark, r * 0.8, -w / 2 - 0.002, w / 2 + 0.002, 0.001); disc(M.metal, r * 0.66, -w / 2 - 0.0035, w / 2 + 0.0035, 0.001); disc(M.steel, r * 0.16, -w / 2 - 0.007, w / 2 + 0.007, 0.002);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; m.cylX(M.steel, 0.003, w + 0.006, 0, y + Math.sin(a) * r * 0.9, z + Math.cos(a) * r * 0.9, 8); }
}

/** Muzzle device at the barrel end z (bore y); returns the z of the muzzle point. */
export function muzzleDevice(b, M, kind, z, y, br) {
  if (kind === 'supp' || kind === 'long') {
    const L = kind === 'long' ? 0.3 : 0.16, r = kind === 'long' ? 0.0225 : 0.0185;
    b.tube(M.dark, r, z - L, z + 0.035, y, { bore: 0.0062, ch: 0.003, seg: 20 });
    for (const d of [0.02, 0.012, 0.004]) b.turn(M.rubber, [[0, z + d], [r + 0.0006, z + d], [r + 0.0006, z + d + 0.0045], [0, z + d + 0.0045]], y, { seg: 20 });
    b.turn(M.metal, [[0, z - L + 0.012], [r + 0.0006, z - L + 0.012], [r + 0.0006, z - L + 0.022], [0, z - L + 0.022]], y, { seg: 20 });
    return z - L - 0.005;
  }
  if (kind === 'brake') { b.brake(M, z - 0.064, y, br * 1.62, 0.072, 3); return z - 0.069; }
  b.brake(M, z - 0.046, y, br * 1.35, 0.054, 2); return z - 0.051;
}

/** Turning bolt with handle for the bolt-action rifles. */
export const boltPart = (root, M, y, z) => part(root, (t) => {
  t.tube(M.steel, 0.0098, -0.03, 0.105, 0, { seg: 14 }).tube(M.dark, 0.0135, 0.092, 0.134, 0, { seg: 14, ch: 0.003 });
  t.cylX(M.steel, 0.0052, 0.05, 0.028, 0, 0.084, 10).sphere(M.dark, 0.0135, 0.06, -0.002, 0.084, 1, 1, 1, 14);
}, holder(0, y, z));

/** One long gun. o: z0/z1 receiver front/back, w width, shape 'box'|'round', body/fur material names, y bore height, guard [style, z0], barrel z + br radius,
 *  muzzle, stock name, sight height, optic ['irons', zf] | ['scope', zc, k] | ['reflex', z], mag (fill function + z), lz, lw, deco(b), rearDeco(b), bolt. */
export function gun(M, o) {
  const root = new THREE.Group(), b = new GunBuilder(), body = M[o.body || 'metal'], fur = M[o.fur || 'polymer'], y = o.y || 0.014;
  const { z0, z1 } = o, w = o.w || 0.042, mz = o.mz != null ? o.mz : -0.08, md = (o.md || 0.05) / 2 + 0.009;
  if (o.shape === 'round') b.bar(body, [[-0.017, 0.002], [0.017, 0.002], [w / 2, 0.012], [w / 2, 0.044], [0.013, 0.0595], [-0.013, 0.0595], [-w / 2, 0.044], [-w / 2, 0.012]], z0, z1, 0.003);
  else b.solid(body, [[z0, 0.009], [z1, 0.009], [z1, 0.047], [z1 - 0.01, 0.0588], [z0 + 0.007, 0.0588], [z0, 0.052]], w, 0.005);
  if (o.mag && o.well !== false) {
    const lo = M[o.lower || o.body || 'metal'];
    b.solid(lo, [[mz - md, 0.013], [z1, 0.013], [z1, -0.004], [z1 - 0.014, -0.017], [mz + md + 0.006, -0.02], [mz + md, -0.054], [mz - md, -0.054]], w - 0.006, 0.004);
    b.solid(lo, [[mz - md - 0.004, -0.042], [mz + md + 0.004, -0.042], [mz + md + 0.006, -0.057], [mz - md - 0.006, -0.057]], w + 0.001, 0.004);
  } else b.solid(M[o.lower || o.body || 'metal'], [[z0 + 0.03, 0.013], [z1, 0.013], [z1, -0.004], [z1 - 0.014, -0.017], [z0 + 0.05, -0.018], [z0 + 0.03, -0.008]], w - 0.006, 0.004);
  if (!o.bolt) receiverDetails(b, M, w / 2 + 0.0002, 0.034, o.port || -0.05);
  b.pins(M, w / 2 - 0.0028, [[z1 - 0.012, 0.003], [0.034, 0.001], [mz - md + 0.006, 0.003]]);
  b.trigger(M, 0.018, -0.016, o.fur ? fur : M.dark); b.grip(M, fur);
  const [gs, gz] = o.guard, railF = o.rail != null ? o.rail : z0 + 0.006;
  GUARD[gs](b, M, gz, z0 + 0.002, y, fur);
  b.rail(M.dark, railF, z1 - 0.01, 0.0578);
  const br = o.br || 0.0092;
  b.tube(M.metal, br, o.barrel, gz + 0.012, y, { seg: 16 });
  if (o.gas !== false) { b.solid(M.dark, [[gz - 0.042, y - 0.013], [gz - 0.012, y - 0.013], [gz - 0.012, y + 0.02], [gz - 0.042, y + 0.012]], 0.022, 0.003).tube(M.dark, 0.0045, gz - 0.03, gz + 0.004, y + 0.017, { seg: 10 }); }
  const mzl = muzzleDevice(b, M, o.muzzle, o.barrel, y, br);
  if (o.deco) o.deco(b);
  b.build(root);
  const rear = part(root, (r) => { if (o.stock) STOCK[o.stock](r, M, z1, fur); if (o.rearDeco) o.rearDeco(r, z1); });
  const [kind, a, k] = o.optic, S = o.sight, fixed = kind === 'scope';
  const op = part(root, (p) => { if (fixed) scope(p, M, S, a, k); else if (kind === 'reflex') p.reflex(M, a, S, 0.066); else p.irons(M, S, a, a < gz ? y + 0.01 : 0.056, o.zr || z1 - 0.03, 0.066); });
  const mag = o.mag ? part(root, o.mag) : null;
  const bolt = o.bolt ? boltPart(root, M, 0.034, 0.012) : null;
  const res = { root, rear, muzzle: at(root, 0, y, mzl), mag, bolt, charge: o.bolt ? null : chargeHandle(root, M, 0.052, z1 + 0.001), ...longHands(root, M, o.lz, o.lw || 0.028, { ly: o.ly || 0 }) };
  if (!fixed) res.optic = op;
  return res;
}
