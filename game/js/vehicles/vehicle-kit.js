// Building blocks of the vehicle models: bevelled boxes with few triangles, lofted hulls, plan-form prisms, tapered wings, rods, lamps and instruments.
// All parts get box-mapped UVs in metres (so the camouflage has one scale everywhere) and are merged per material = one draw call each.
import * as THREE from 'three';
import { ModelBuilder } from '../weapons/modelkit.js';
import { CELL } from './vehicle-tex.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _one = new THREE.Vector3(1, 1, 1);

/** Half circle over a wheel for profile outlines: [z, y] points from the rear side over the top to the front side. */
export function arch(z, y, r, n = 7, y0 = y) {
  const s = Math.asin(Math.min(0.9, Math.max(-0.9, (y0 - y) / r))), out = [];
  for (let i = 0; i <= n; i++) { const a = s + ((Math.PI - 2 * s) * i) / n; out.push([z + Math.cos(a) * r, y + Math.sin(a) * r]); }
  return out;
}

export class VehicleBuilder extends ModelBuilder {
  constructor(low = false) { super({ crease: 0.7, bevSeg: 1 }); this.low = low; }

  _add(geo, mat, ...t) {
    const keep = geo.userData.keepUV;
    super._add(geo, mat, ...t);
    const list = this.by.get(mat), g = list[list.length - 1];
    if (keep) return this;
    const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i += 3) {                           // one projection axis per triangle: no smeared faces
      const nx = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)), ny = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)), nz = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2));
      for (let k = i; k < i + 3; k++) {
        const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
        uv[k * 2] = nx > ny && nx > nz ? z : x; uv[k * 2 + 1] = nx > ny && nx > nz ? y : ny > nz ? z : y;
      }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return this;
  }

  /** Bevelled box: 28 triangles; plain box (12) on low or when it is too thin for a visible bevel. */
  rbox(mat, w, h, d, r, ...t) {
    if (this.low || Math.min(w, h, d) < 0.05) return this.box(mat, w, h, d, ...t);
    return super.rbox(mat, w, h, d, r, ...t);
  }

  /** Round bar between two points [x, y, z]. */
  rod(mat, a, b, r, seg = 6, r2 = r) {
    _a.fromArray(a); _b.fromArray(b); _d.subVectors(_b, _a);
    const len = _d.length(), g = new THREE.CylinderGeometry(r2, r, len, seg, 1, r < 0.03);
    g.applyMatrix4(_m.compose(_a.add(_b).multiplyScalar(0.5), _q.setFromUnitVectors(_y, _d.divideScalar(len)), _one));
    return this._add(g, mat, 0, 0, 0);
  }
  rods(mat, pts, r, seg = 6) { for (let i = 1; i < pts.length; i++) this.rod(mat, pts[i - 1], pts[i], r, seg); return this; }

  /**
   * Skin through cross sections along z. sec = [z, yBottom, yTop, halfWidth, power = 2, x = 0]: power 2 = ellipse, 4+ = rounded box.
   * o: seg, caps (default true).
   */
  loft(mat, secs, o = {}) {
    const seg = o.seg || (this.low ? 10 : 16), pos = [], idx = [], w = seg + 1;
    const pt = (s, i) => {
      const a = (i / seg) * Math.PI * 2, e = 2 / (s[4] || 2), c = Math.cos(a), sn = Math.sin(a), h = (s[2] - s[1]) / 2;
      return [(s[5] || 0) + Math.sign(c) * Math.abs(c) ** e * s[3], (s[1] + s[2]) / 2 + Math.sign(sn) * Math.abs(sn) ** e * h, s[0]];
    };
    for (const s of secs) for (let i = 0; i <= seg; i++) pos.push(...pt(s, i));
    for (let j = 1; j < secs.length; j++) for (let i = 0; i < seg; i++) { const q = j * w + i; idx.push(q - w, q - w + 1, q, q, q - w + 1, q + 1); }
    if (o.caps !== false) for (const [j, flip] of [[0, true], [secs.length - 1, false]]) {
      const s = secs[j]; if (s[3] < 0.03) continue;
      const c = pos.length / 3; pos.push(s[5] || 0, (s[1] + s[2]) / 2, s[0]);
      for (let i = 0; i <= seg; i++) pos.push(...pt(s, i));
      for (let i = 0; i < seg; i++) flip ? idx.push(c, c + 2 + i, c + 1 + i) : idx.push(c, c + 1 + i, c + 2 + i);
    }
    return this._add(mesh(pos, idx), mat, 0, 0, 0);
  }

  /** Hard-edged body from plan outlines: rings = [[y, [[x, z], ...]], ...] bottom to top, all with the same number of points (order: right rear, right front, left front, left rear). */
  prism(mat, rings) {
    const pos = [], n = rings[0][1].length, P = (r, i) => { const [x, z] = r[1][i % n]; return [x, r[0], z]; };
    const tri = (a, b, c) => pos.push(...a, ...b, ...c);
    for (let j = 1; j < rings.length; j++) for (let i = 0; i < n; i++) {
      const a = P(rings[j - 1], i), b = P(rings[j - 1], i + 1), c = P(rings[j], i), d = P(rings[j], i + 1);
      tri(a, b, c); tri(b, d, c);
    }
    const top = rings[rings.length - 1], bot = rings[0];
    for (let i = 1; i < n - 1; i++) { tri(P(top, 0), P(top, i), P(top, i + 1)); tri(P(bot, 0), P(bot, i + 1), P(bot, i)); }
    return this._add(mesh(pos), mat, 0, 0, 0);
  }

  /** Tapered wing with a diamond section. root / tip = [x, y, zLeading, zTrailing, thickness]. up = true: a fin (thickness across x). */
  wing(mat, root, tip, up = false) {
    const ring = ([x, y, z0, z1, t]) => { const zm = z0 + (z1 - z0) * 0.38, o = up ? [t / 2, 0] : [0, t / 2]; return [[x, y, z0], [x + o[0], y + o[1], zm], [x, y, z1], [x - o[0], y - o[1], zm]]; };
    const a = ring(root), b = ring(tip), pos = [], mid = [0, 1, 2].map((k) => (root[k] + tip[k]) / 2);
    mid[2] = (root[2] + root[3] + tip[2] + tip[3]) / 4;
    const tri = (p, q, r) => {                                         // convex body: turn every triangle away from the centre
      const u = q.map((v, k) => v - p[k]), v = r.map((w, k) => w - p[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const out = n.reduce((t, c, k) => t + c * (p[k] + q[k] + r[k] - 3 * mid[k]), 0) > 0;
      pos.push(...p, ...(out ? q : r), ...(out ? r : q));
    };
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; tri(a[i], b[i], a[j]); tri(a[j], b[i], b[j]); }
    tri(b[0], b[2], b[1]); tri(b[0], b[3], b[2]);
    return this._add(mesh(pos), mat, 0, 0, 0);
  }

  /** Flat picture from the lamp / instrument sheet (faces +z; ry = PI faces forward). name = CELL key; round = disc of diameter w. */
  sign(M, name, w, h, x, y, z, rx = 0, ry = 0, rz = 0, round = false) {
    const g = round ? new THREE.CircleGeometry(w / 2, 12) : new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, c = CELL[name];
    for (let i = 0; i < uv.count; i++) uv.setXY(i, c[0] + uv.getX(i) * c[2], c[1] + uv.getY(i) * c[3]);
    g.userData.keepUV = true;
    return this._add(g, M.lamp, x, y, z, rx, ry, rz);
  }
  /** Headlamp / tail lamp: dark housing with a glowing face. dir -1 = looks forward. */
  lampAt(M, name, r, x, y, z, dir = -1) {
    this.cylZ(M.dark, r * 1.18, r * 1.18, 0.09, x, y, z - dir * 0.045, 10);
    return this.sign(M, name, r * 2, r * 2, x, y, z + dir * 0.004, 0, dir < 0 ? Math.PI : 0, 0, true);
  }

  /** Padded seat with head rest; origin = seat surface centre. */
  seat(M, x, y, z, w = 0.46, back = 0.56) {
    this.rbox(M.canvas, w, 0.12, 0.46, 0.035, x, y - 0.06, z);
    this.rbox(M.canvas, w, back, 0.1, 0.035, x, y + back / 2 - 0.03, z + 0.26, 0.14);
    this.rbox(M.dark, w * 0.8, 0.1, 0.4, 0.02, x, y - 0.17, z);
    if (!this.low) for (const s of [-1, 1]) this.box(M.dark, 0.035, back * 0.9, 0.012, x + s * w * 0.24, y + back / 2, z + 0.195, 0.14);   // belts
    return this;
  }

  /** Merge everything into one geometry with vertex colours (materials given as { c: hex }). */
  tinted() {
    const pos = [], nor = [], col = [], c = new THREE.Color();
    for (const [k, list] of this.by) for (const g of list) {
      c.set(k.c);
      const p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b); }
    }
    const g = new THREE.BufferGeometry();
    for (const [n, a] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, 3));
    return g;
  }

  /** One mesh per material; every part culls on its own. */
  build(group) { const g = super.build(group); g.children.forEach((m) => { m.frustumCulled = true; }); return g; }
}

function mesh(pos, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  if (idx) g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
