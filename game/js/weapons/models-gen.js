// Generic first-person gun builder for the class-expansion weapons (CLAUDE.md 17, E4): one parametric body (receiver, handguard, barrel,
// muzzle device, stock, optic, magazine) so each new rifle / SMG / shotgun only needs a few numbers. Conventions as models-class.js:
// forward -Z, origin near the grip, barrel axis y = BY. Reuses pistolGrip / hands / charge. Returns { root, muzzle, mag, charge, bolt, handL, handR }.
import * as THREE from 'three';
import { ModelBuilder, holder } from './modelkit.js';
import { pistolGrip, hands, charge } from './models-class.js';

const BY = 0.03;

function magazine(root, M, o) {
  const m = o.mag;
  if (!m || m.kind === 'none') return null;
  const z = m.z != null ? m.z : -0.05, len = m.len || 0.15, w = m.w || 0.03;
  const g = new THREE.Group(), mb = new ModelBuilder();
  if (m.kind === 'drum') {
    mb.profile(M.metal, [[z - 0.03, -0.02], [z + 0.02, -0.02], [z + 0.02, -0.08], [z - 0.03, -0.08]], w, 0.003);
    mb.cylX(M.metal, 0.06, 0.075, 0, -0.14, z, 16).cylX(M.dark, 0.048, 0.082, 0, -0.14, z, 16).cylX(M.brass, 0.012, 0.088, 0, -0.14, z, 8);
  } else if (m.kind === 'curve') {
    mb.profile(M.metal, [[z - 0.03, -0.03], [z + 0.02, -0.03], [z + 0.03, -len * 0.6], [z + 0.07, -len], [z + 0.0, -len - 0.012], [z - 0.04, -len * 0.6]], w, 0.003);
    mb.rbox(M.dark, w + 0.004, 0.012, 0.05, 0.004, 0, -len - 0.01, z + 0.03);
  } else {
    mb.profile(M.metal, [[z - 0.03, -0.02], [z + 0.015, -0.02], [z + 0.02, -len], [z - 0.035, -len]], w, 0.003);
    mb.rbox(M.dark, w + 0.004, 0.012, 0.05, 0.004, 0, -len - 0.004, z - 0.008);
  }
  mb.build(g);
  root.add(g);
  return g;
}

function stock(b, M, kind, rf) {
  if (kind === 'full') {
    b.profile(M.polymer, [[rf, 0.05], [rf + 0.12, 0.054], [rf + 0.22, 0.044], [rf + 0.225, -0.08], [rf + 0.12, -0.05], [rf, -0.026]], 0.04, 0.006);
    b.rbox(M.rubber, 0.044, 0.12, 0.014, 0.005, 0, -0.016, rf + 0.23);
  } else if (kind === 'short') {
    b.profile(M.polymer, [[rf, 0.04], [rf + 0.1, 0.044], [rf + 0.15, 0.03], [rf + 0.155, -0.07], [rf + 0.08, -0.04], [rf, -0.02]], 0.036, 0.006);
    b.rbox(M.rubber, 0.04, 0.1, 0.014, 0.005, 0, -0.016, rf + 0.16);
  } else if (kind === 'wire') {
    b.cylZ(M.dark, 0.005, 0.005, 0.2, 0.026, 0.03, rf + 0.12, 6);
    b.cylZ(M.dark, 0.005, 0.005, 0.2, -0.026, 0.03, rf + 0.12, 6);
    b.rbox(M.rubber, 0.062, 0.07, 0.014, 0.005, 0, 0.0, rf + 0.226);
  } else b.rbox(M.rubber, 0.056, 0.09, 0.014, 0.005, 0, 0.0, rf + 0.005);   // bullpup: butt pad right behind the receiver
}

function optic(b, M, kind, top) {
  if (kind === 'scope') {
    b.cylZ(M.dark, 0.022, 0.026, 0.2, 0, top + 0.045, -0.04, 12);
    b.cylZ(M.glass, 0.02, 0.02, 0.004, 0, top + 0.045, -0.142, 12);
    b.cylZ(M.dark, 0.03, 0.022, 0.05, 0, top + 0.045, -0.16, 12);
    b.rbox(M.dark, 0.012, 0.03, 0.012, 0.003, 0, top + 0.018, -0.1);
    b.rbox(M.dark, 0.012, 0.03, 0.012, 0.003, 0, top + 0.018, 0.03);
  } else {   // iron sights: front post + rear aperture block
    b.rbox(M.dark, 0.006, 0.026, 0.006, 0.0015, 0, top + 0.02, -0.2);
    for (const x of [-0.012, 0.012]) b.rbox(M.dark, 0.005, 0.024, 0.012, 0.0015, x, top + 0.023, 0.06);   // rear sight: two posts, the front post shows between them
    b.rbox(M.dark, 0.03, 0.008, 0.02, 0.002, 0, top + 0.008, 0.06);
  }
}

/** o: rb/rf receiver back/front z, top, hg handguard end z (positive = metres ahead), bz barrel end, br radius, stock, optic, mag, muzzle
 *  ('flash' | 'brake' | 'supp' | 'long'), fgrip, bolt, lz left-hand z, lw hand width, deco(b, M) extra parts. */
export function buildGeneric(M, o) {
  const root = new THREE.Group(), b = new ModelBuilder();
  const rb = o.rb != null ? o.rb : -0.2, rf = o.rf != null ? o.rf : 0.14, top = o.top || 0.07, hg = o.hg || 0.4, bz = o.bz || 0.7, br = o.br || 0.0105;
  b.profile(M[o.body || 'metal'], [[rb, -0.02], [rb, top], [rf, top + 0.004], [rf + 0.02, top - 0.02], [rf + 0.02, -0.02]], o.w || 0.05, 0.005);
  b.rbox(M.dark, 0.026, 0.01, (rf - rb) * 0.9, 0.003, 0, top + 0.003, (rb + rf) / 2);                     // top rail
  b.lathe(M.polymer, [[0.034, -hg], [0.036, -hg + 0.008], [0.036, rb], [0.034, rb]], 12, 0, BY, 0);       // handguard
  for (let i = 0; i < 3; i++) b.rbox(M.dark, 0.076, 0.008, 0.018, 0.002, 0, BY - 0.002, rb - 0.04 - i * 0.04);
  b.lathe(M.metal, [[br, -bz], [br, -hg]], 10, 0, BY, 0);                                                  // barrel
  let mz = -bz;
  if (o.muzzle === 'supp' || o.muzzle === 'long') {
    const len = o.muzzle === 'long' ? 0.3 : 0.14, r = o.muzzle === 'long' ? 0.024 : 0.019;
    b.lathe(M.dark, [[r, -bz + 0.04], [r, -bz - len], [br, -bz - len]], 12, 0, BY, 0); mz = -bz - len;
  } else if (o.muzzle === 'brake') {
    b.lathe(M.dark, [[br * 1.4, -bz + 0.01], [br * 1.4, -bz - 0.07], [br, -bz - 0.07]], 10, 0, BY, 0); mz = -bz - 0.07;
  } else { b.lathe(M.dark, [[br * 1.3, -bz + 0.01], [br * 1.3, -bz - 0.05], [br, -bz - 0.05]], 10, 0, BY, 0); mz = -bz - 0.05; }
  if (o.fgrip) { b.cylY(M.polymer, 0.0155, 0.02, 0.075, 0, -0.06, -hg + 0.1, 10); b.rbox(M.dark, 0.034, 0.012, 0.045, 0.004, 0, -0.026, -hg + 0.1); }
  optic(b, M, o.optic, top);
  pistolGrip(b, M);
  stock(b, M, o.stock || 'full', rf);
  if (o.deco) o.deco(b, M);
  b.build(root);
  const mag = magazine(root, M, o);
  let bolt = null;
  if (o.bolt) {
    bolt = holder(0.03, 0.04, 0.03);
    new ModelBuilder().cylX(M.metal, 0.005, 0.07, 0.04, 0, 0, 8).sphere(M.dark, 0.012, 0.08, 0, 0).build(bolt);
    root.add(bolt);
  }
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, BY, mz); root.add(muzzle);
  const c = o.charge === false || !mag ? null : charge(root, M, 0.04);
  const h = hands(root, M, o.lz != null ? o.lz : -(hg - 0.08), o.lw || 0.036);
  return { root, muzzle, mag, charge: c, bolt, handL: h.handL, handR: h.handR };
}
