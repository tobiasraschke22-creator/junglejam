// Weapon models of the bot soldier (barrel along -z, origin at the pistol grip) + muzzle / hand grip tables.
import * as THREE from 'three';
import { part, cyl, taper, sph, merge } from './body-prim.js';

const METAL = 0x2a2c2f, METAL2 = 0x3a3d41, SCOPE = 0x181a1c, TAN = 0x6f6146, WOOD = 0x4a3322, STEEL = 0x6d7376, OLIVE = 0x4a5238, GLASS = 0x2f5a6a;
const Z = [Math.PI / 2, 0, 0];

/** Side profile [[z, y], ...] extruded across x (width w, flat faces, 4n - 4 triangles). */
function prof(pts, w) {
  const P = [], N = [], U = [], I = [], h = w / 2, v = pts.map((p) => new THREE.Vector2(p[0], p[1]));
  if (THREE.ShapeUtils.isClockWise(v)) v.reverse();
  const put = (x, a, nx, ny, nz) => { P.push(x, a.y, a.x); N.push(nx, ny, nz); U.push(0, 0); return P.length / 3 - 1; };
  const tri = THREE.ShapeUtils.triangulateShape(v, []);
  for (const s of [-1, 1]) { const o = v.map((a) => put(s * h, a, s, 0, 0)); for (const t of tri) s < 0 ? I.push(o[t[0]], o[t[1]], o[t[2]]) : I.push(o[t[0]], o[t[2]], o[t[1]]); }
  v.forEach((a, i) => {
    const c = v[(i + 1) % v.length], l = a.distanceTo(c), nz = (c.y - a.y) / l, ny = -(c.x - a.x) / l;
    const q = [put(-h, a, 0, ny, nz), put(h, a, 0, ny, nz), put(h, c, 0, ny, nz), put(-h, c, 0, ny, nz)];
    I.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  return g;
}
const p = (pts, w, c, o) => part(prof(pts, w), c, o);
const rod = (r, z0, z1, y, c, seg = 6, x = 0) => part(cyl(r, z1 - z0, seg), c, { pos: [x, y, (z0 + z1) / 2], rot: Z });
const cone = (r0, r1, z0, z1, y, c, seg = 8) => part(taper(r1, r0, z1 - z0, seg), c, { pos: [0, y, (z0 + z1) / 2], rot: Z });
const GRIP = [[0.0, -0.01], [0.05, -0.01], [0.075, -0.115], [0.035, -0.12]];

/** Assault rifle: same outline as the first-person model. */
export function buildRifle() {
  return merge([
    p([[-0.27, 0.0], [-0.27, 0.066], [0.09, 0.066], [0.1, 0.05], [0.1, -0.012], [-0.05, -0.018], [-0.06, -0.05], [-0.15, -0.05], [-0.16, 0.0]], 0.046, METAL),
    p([[-0.56, -0.018], [-0.56, 0.05], [-0.27, 0.06], [-0.27, -0.026]], 0.054, METAL2), rod(0.0115, -0.86, -0.56, 0.026, METAL), rod(0.019, -0.93, -0.85, 0.026, SCOPE, 8),
    p([[0.1, 0.05], [0.27, 0.052], [0.29, 0.044], [0.294, -0.07], [0.275, -0.08], [0.2, -0.026], [0.1, -0.006]], 0.038, METAL2), p([[0.29, 0.05], [0.305, 0.045], [0.31, -0.078], [0.292, -0.084]], 0.042, SCOPE),
    p([[-0.148, -0.045], [-0.07, -0.045], [-0.085, -0.13], [-0.112, -0.2], [-0.182, -0.186], [-0.158, -0.13]], 0.03, TAN), p(GRIP, 0.034, METAL2), p([[-0.03, -0.012], [0.01, -0.012], [0.004, -0.045], [-0.03, -0.045]], 0.008, METAL),
    p([[-0.54, 0.05], [-0.54, 0.075], [0.07, 0.075], [0.07, 0.06]], 0.022, SCOPE), p([[-0.14, 0.07], [-0.14, 0.12], [-0.128, 0.13], [-0.06, 0.13], [-0.05, 0.07]], 0.046, SCOPE), p([[-0.143, 0.082], [-0.143, 0.122], [-0.139, 0.122], [-0.139, 0.082]], 0.034, GLASS),
  ]);
}

export function buildSniper() {
  return merge([
    p([[-0.42, -0.02], [-0.42, 0.024], [0.1, 0.028], [0.14, 0.036], [0.36, 0.05], [0.366, -0.08], [0.35, -0.086], [0.13, -0.046], [0.09, -0.12], [0.045, -0.115], [0.03, -0.035], [-0.2, -0.045]], 0.048, WOOD),
    p([[0.36, 0.055], [0.38, 0.05], [0.384, -0.082], [0.362, -0.088]], 0.05, SCOPE), rod(0.024, -0.24, 0.09, 0.042, METAL, 8), rod(0.0135, -0.93, -0.24, 0.042, METAL), rod(0.022, -1.04, -0.92, 0.042, SCOPE, 8),
    rod(0.017, -0.2, 0.08, 0.112, SCOPE, 8), cone(0.032, 0.02, -0.29, -0.17, 0.112, SCOPE), rod(0.025, 0.05, 0.12, 0.112, SCOPE, 8), rod(0.026, -0.293, -0.29, 0.112, GLASS, 8),
    p([[-0.13, 0.05], [-0.11, 0.05], [-0.11, 0.1], [-0.13, 0.1]], 0.024, METAL), p([[0.03, 0.05], [0.05, 0.05], [0.05, 0.1], [0.03, 0.1]], 0.024, METAL), p([[-0.1, -0.03], [-0.02, -0.03], [-0.026, -0.085], [-0.094, -0.09]], 0.032, METAL),
    part(cyl(0.006, 0.06, 5), STEEL, { pos: [0.05, 0.04, 0.07], rot: [0, 0, Math.PI / 2] }), part(sph(0.014, 6, 4), SCOPE, { pos: [0.082, 0.038, 0.07] }), rod(0.007, -0.42, -0.16, -0.05, SCOPE, 5, 0.02), rod(0.007, -0.42, -0.16, -0.05, SCOPE, 5, -0.02),
  ]);
}

export function buildPistol() {
  return merge([
    p([[-0.155, 0.042], [-0.155, 0.076], [-0.148, 0.082], [0.03, 0.082], [0.034, 0.042]], 0.03, METAL), p([[-0.13, 0.024], [-0.13, 0.044], [0.04, 0.044], [0.05, 0.03], [0.03, 0.01], [0.055, -0.07], [0.012, -0.078], [-0.008, 0.004], [-0.06, 0.02]], 0.03, METAL2),
    p([[-0.06, 0.022], [-0.054, 0.022], [-0.048, -0.008], [-0.008, -0.006], [-0.008, -0.014], [-0.056, -0.016]], 0.01, METAL2), p([[-0.146, 0.08], [-0.134, 0.08], [-0.136, 0.091], [-0.142, 0.091]], 0.005, SCOPE), p([[0.012, 0.08], [0.028, 0.08], [0.024, 0.091], [0.014, 0.091]], 0.022, SCOPE),
  ]);
}

/** Shoulder-fired launcher (barrel along -z, origin at the shoulder rest). */
export function buildRpg() {
  return merge([
    rod(0.05, -0.55, 0.36, 0, METAL, 12), rod(0.058, -0.22, 0.02, 0, WOOD, 12), cone(0.05, 0.08, 0.34, 0.56, 0, METAL2, 12), rod(0.056, -0.55, -0.51, 0, STEEL, 12), rod(0.055, 0.18, 0.2, 0, STEEL, 12),
    rod(0.02, -0.62, -0.54, 0, OLIVE), cone(0.066, 0.03, -0.68, -0.6, 0, OLIVE, 10), cone(0.012, 0.066, -0.84, -0.68, 0, OLIVE, 10),
    p([[0.02, -0.045], [0.06, -0.045], [0.085, -0.14], [0.045, -0.145]], 0.034, METAL2), p([[-0.05, -0.04], [0.1, -0.04], [0.09, -0.07], [-0.04, -0.07]], 0.036, METAL), p([[-0.27, -0.04], [-0.21, -0.04], [-0.22, -0.13], [-0.25, -0.135]], 0.034, METAL2),
    p([[-0.17, 0.045], [-0.08, 0.045], [-0.08, 0.12], [-0.09, 0.128], [-0.15, 0.128], [-0.16, 0.12]], 0.044, SCOPE), p([[-0.163, 0.08], [-0.163, 0.12], [-0.159, 0.12], [-0.159, 0.08]], 0.034, GLASS),
  ]);
}
export const RPG_MUZZLE_Z = -0.78;

export const WEAPON_MUZZLE_Z = { rifle: -0.93, sniper: -1.05, pistol: -0.16 };
export const WEAPON_GRIP = {
  rifle: { right: [0, -0.02, 0.02], left: [0, -0.01, -0.3], mag: [0, -0.12, -0.12], charge: [0.03, 0.06, -0.02] },
  sniper: { right: [0, -0.02, 0.02], left: [0, -0.01, -0.3], mag: [0, -0.1, -0.06], charge: [0.04, 0.07, -0.02] },
  pistol: { right: [0, -0.02, 0.02], left: [0, -0.04, -0.02], mag: [0, -0.06, 0.02], charge: [0, 0.07, -0.03] },
};

