// Gun part library for the first-person weapons: closed barrels, toothed rails, vented handguards, contoured grips, curved
// magazines, sights. Every weapon model is assembled from these. Forward is -Z, all sizes in metres, side profiles are [z, y] pairs.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { ModelBuilder } from './modelkit.js';

const path = (Cls, pts) => { const s = new Cls(); pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); s.closePath(); return s; };

/** ModelBuilder with smooth bevels and texture coordinates in metres (even grain on every part). */
export class GunBuilder extends ModelBuilder {
  constructor() { super({ crease: 0.62 }); }

  _add(geo, mat, ...r) {
    super._add(geo, mat, ...r);
    const list = this.by.get(mat), g = list[list.length - 1], P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, k = mat.userData.uv || 1;
    for (let i = 0; i < P.count; i++) {
      const nx = Math.abs(N.getX(i)), ny = Math.abs(N.getY(i)), nz = Math.abs(N.getZ(i));
      if (nx >= ny && nx >= nz) U.setXY(i, P.getZ(i) * k, P.getY(i) * k);
      else if (ny >= nz) U.setXY(i, P.getZ(i) * k, P.getX(i) * k);
      else U.setXY(i, P.getX(i) * k, P.getY(i) * k);
    }
    return this;
  }

  _ext(shape, depth, bevel, seg) {
    return new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.0001, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelOffset: -bevel * 0.8, bevelSegments: seg, curveSegments: 1 });
  }

  /** Side profile with optional holes, extruded across X. Outline = outer size (the bevel goes inward). */
  solid(mat, pts, width, bevel = 0.003, o = {}) {
    const sh = path(THREE.Shape, pts);
    for (const h of o.holes || []) sh.holes.push(path(THREE.Path, h));
    const g = this._ext(sh, width, bevel, o.seg || 2);
    g.translate(0, 0, -Math.max(0.0001, width - 2 * bevel) / 2);
    g.rotateY(-Math.PI / 2);
    return this._add(toCreasedNormals(g, o.crease || this.crease), mat, o.x || 0, o.y || 0, o.z || 0);
  }

  /** Front view outline [[x, y], ...] with optional holes, extruded along Z from z0 to z1 (z0 < z1). */
  bar(mat, pts, z0, z1, bevel = 0.002, o = {}) {
    const sh = path(THREE.Shape, pts);
    for (const h of o.holes || []) sh.holes.push(path(THREE.Path, h));
    const g = this._ext(sh, z1 - z0, bevel, o.seg || 1);
    g.translate(0, 0, z0 + bevel);
    return this._add(toCreasedNormals(g, o.crease || this.crease), mat, o.x || 0, o.y || 0, 0);
  }

  /** Closed round part from z0 (front) to z1 (back) with chamfered rims; o.bore = open hole in the front face, o.r1 = other radius at the back. */
  tube(mat, r, z0, z1, y = 0, o = {}) {
    const c = o.ch != null ? o.ch : Math.min(0.0015, r * 0.2), b = o.bore || 0, r1 = o.r1 || r;
    const pts = [...(b ? [[b, z0 + (o.deep || 0.02)]] : []), [b, z0], [r - c, z0], [r, z0 + c], [r1, z1 - c], [r1 - c, z1], [0, z1]];
    return this.turn(mat, pts, y, o);
  }
  /** Turned part with crisp edges from a closed profile [[radius, z], ...] (front to back). */
  turn(mat, pts, y = 0, o = {}) {
    const g = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), o.seg || 16);
    g.rotateX(Math.PI / 2);
    return this._add(toCreasedNormals(g, 0.6), mat, o.x || 0, y, 0, 0, 0, 0, o.sx || 1, o.sy || 1, 1);
  }

  /** Toothed accessory rail from z0 to z1, bottom y, top y + 0.0085. */
  rail(mat, z0, z1, y, w = 0.021) {
    this.solid(mat, [[z0, y], [z1, y], [z1, y + 0.0055], [z0, y + 0.0055]], w, 0.0008, { seg: 1 });
    const n = Math.floor((z1 - z0) / 0.011);
    for (let i = 0; i < n; i++) { const z = z0 + 0.001 + i * 0.011; this.bar(mat, [[-w / 2 + 0.0015, y + 0.0045], [w / 2 - 0.0015, y + 0.0045], [w / 2, y + 0.007], [w / 2 - 0.003, y + 0.0085], [-w / 2 + 0.003, y + 0.0085], [-w / 2, y + 0.007]], z, z + 0.0062, 0.0005); }
    return this;
  }

  /** Dark slots on both sides (and below, o.low = bottom y) of a handguard: n from z going forward by step. */
  slots(M, n, z, step, x, y, o = {}) {
    const len = o.len || step * 0.68, h = o.h || 0.009;
    for (let i = 0; i < n; i++) {
      const c = z - i * step;
      for (const s of [-1, 1]) this.bar(M.rubber, [[-0.0006, -h / 2 + 0.002], [0.0006, -h / 2], [0.0006, h / 2], [-0.0006, h / 2 - 0.002]].map((p) => [p[0] * 1.0, p[1]]), c - len / 2, c + len / 2, 0, { x: s * x, y });
      if (o.low != null) this.box(M.rubber, h, 0.0012, len, 0, o.low, c);
    }
    return this;
  }

  /** Steel pin / screw heads through the body (both sides), half width x. */
  pins(M, x, list, r = 0.0026) { for (const [z, y] of list) this.cylX(M.steel, r, x * 2 + 0.0012, 0, y, z, 10); return this; }

  /** Trigger guard loop + curved trigger; z = trigger position, y = underside of the receiver. */
  trigger(M, z = 0.018, y = -0.016, mat = M.dark) {
    this.solid(mat, [[z - 0.044, y + 0.004], [z + 0.036, y + 0.004], [z + 0.036, y - 0.016], [z + 0.028, y - 0.026], [z - 0.024, y - 0.026], [z - 0.036, y - 0.018], [z - 0.044, y]], 0.011, 0.0012,
      { seg: 1, holes: [[[z - 0.037, y], [z + 0.031, y], [z + 0.031, y - 0.014], [z + 0.025, y - 0.0225], [z - 0.021, y - 0.0225], [z - 0.031, y - 0.0155]]] });
    this.solid(M.steel, [[z - 0.003, y + 0.002], [z + 0.005, y + 0.002], [z + 0.004, y - 0.008], [z - 0.0015, y - 0.018], [z - 0.005, y - 0.0175], [z - 0.0005, y - 0.008]], 0.006, 0.001, { seg: 1 });
    return this;
  }

  /** Contoured pistol grip with finger swells and rough side panels, top at (z 0.045..0.09, y). */
  grip(M, mat = M.polymer, y = -0.012, o = {}) {
    const d = o.z || 0;
    const G = [[0.043, 0], [0.092, 0], [0.093, -0.018], [0.1, -0.046], [0.116, -0.094], [0.119, -0.106], [0.113, -0.112], [0.084, -0.115], [0.078, -0.108], [0.077, -0.094], [0.07, -0.084], [0.0695, -0.071], [0.062, -0.061], [0.0615, -0.047], [0.054, -0.034], [0.048, -0.022]];
    this.solid(mat, G.map((p) => [p[0] + d, p[1] + y]), 0.031, 0.0085, { seg: 3, crease: 1 });
    for (const s of [-1, 1]) this.solid(M.rubber, [[0.062, -0.03], [0.09, -0.03], [0.108, -0.09], [0.084, -0.094]].map((p) => [p[0] + d, p[1] + y]), 0.002, 0.0006, { seg: 1, x: s * 0.0152 });
    return this;
  }

  /** Curved box magazine: z = centre, y0 = top, len, d = depth, w = width, bend = how far the foot comes forward. */
  mag(M, mat, z, y0, len, d, w, bend = 0.02, ribs = 3) {
    const n = bend ? 7 : 1, F = [], B = [], at = (t) => z - bend * t * t;
    for (let i = 0; i <= n; i++) { const t = i / n, y = y0 - len * t, tilt = bend * t * 0.35; F.push([at(t) - d / 2, y - tilt]); B.push([at(t) + d / 2, y + tilt]); }
    this.solid(mat, [...F, ...B.reverse()], w, 0.0035, { crease: 0.9 });
    for (let k = 0; k < ribs; k++) {   // long pressed grooves
      const x = (k + 1) / (ribs + 1) - 0.5, G = [], H = [];
      for (let i = 1; i <= n + 1; i++) { const t = 0.18 + (0.7 * (i - 1)) / n, y = y0 - len * t; G.push([at(t) + x * d - 0.0016, y]); H.push([at(t) + x * d + 0.0016, y]); }
      this.solid(M.dark, [...G, ...H.reverse()], w + 0.0016, 0.0004, { seg: 1 });
    }
    const e = at(1), t = bend * 0.35;
    this.solid(M.rubber, [[e - d / 2 - 0.003, y0 - len + 0.003 - t], [e + d / 2 + 0.003, y0 - len + 0.003 + t], [e + d / 2 + 0.003, y0 - len - 0.009 + t], [e - d / 2 - 0.004, y0 - len - 0.009 - t]], w + 0.005, 0.0025);
    return this;
  }

  /** Muzzle brake / flash hider with real ports; front end at z. */
  brake(M, z, y, r = 0.0125, len = 0.06, n = 3) {
    this.tube(M.dark, r, z, z + len, y, { bore: r * 0.52, ch: 0.002 });
    this.turn(M.steel, [[0, z + len - 0.002], [r + 0.001, z + len - 0.002], [r + 0.001, z + len + 0.004], [0, z + len + 0.004]], y);
    for (let i = 0; i < n; i++) { const c = z + 0.012 + i * ((len - 0.018) / n); this.box(M.rubber, r * 2 + 0.0008, r * 0.75, 0.0065, 0, y, c); this.box(M.rubber, r * 0.7, r + 0.0006, 0.0065, 0, y + r / 2, c); }
    return this;
  }

  /** Window reflex sight: optical centre at y, base on `top`. */
  reflex(M, z, y, top, k = 1) {
    const w = 0.0235 * k, h = 0.0195 * k, iw = w - 0.0035, ih = h - 0.0035;
    this.solid(M.dark, [[z - 0.036, top], [z + 0.036, top], [z + 0.036, top + 0.006], [z + 0.028, y - h + 0.002], [z - 0.03, y - h + 0.002], [z - 0.036, top + 0.006]], 0.03, 0.002);
    this.bar(M.dark, [[-w, y - h], [w, y - h], [w, y + h - 0.006], [w - 0.006, y + h], [-w + 0.006, y + h], [-w, y + h - 0.006]], z - 0.026, z + 0.02, 0.002,
      { holes: [[[-iw, y - ih], [-iw, y + ih - 0.004], [-iw + 0.004, y + ih], [iw - 0.004, y + ih], [iw, y + ih - 0.004], [iw, y - ih]]] });
    this.box(M.glass, iw * 2, ih * 2, 0.0012, 0, y, z - 0.018, -0.08);
    this.box(M.dot, 0.0034 * k, 0.0034 * k, 0.001, 0, y, z - 0.0165);
    this.cylX(M.dark, 0.006, 0.012, 0.017, top + 0.007, z + 0.018, 12).cylX(M.steel, 0.0035, 0.034, 0, top + 0.004, z - 0.02, 8);
    return this;
  }

  /** Iron sights: hooded front post at zf and ring aperture at zr, sight line at y; f / r = mounting heights. */
  irons(M, y, zf, f, zr, r) {
    this.solid(M.dark, [[zf - 0.014, f], [zf + 0.016, f], [zf + 0.006, y - 0.012], [zf - 0.006, y - 0.012]], 0.017, 0.0015);
    this.bar(M.dark, [[-0.0125, y - 0.013], [0.0125, y - 0.013], [0.0135, y + 0.004], [0.0105, y + 0.013], [0.0085, y + 0.0125], [0.011, y + 0.003], [0.0095, y - 0.009], [-0.0095, y - 0.009], [-0.011, y + 0.003], [-0.0085, y + 0.0125], [-0.0105, y + 0.013], [-0.0135, y + 0.004]], zf - 0.005, zf + 0.005, 0.0006);
    this.box(M.steel, 0.0022, 0.0105, 0.0022, 0, y - 0.005, zf);
    this.solid(M.dark, [[zr - 0.014, r], [zr + 0.014, r], [zr + 0.008, y - 0.011], [zr - 0.004, y - 0.011]], 0.022, 0.0015);
    const R = [], H = [];
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); R.push([c * 0.0125, y + s * 0.0125]); H.unshift([c * 0.0085, y + s * 0.0085]); }
    this.bar(M.dark, R, zr - 0.002, zr + 0.004, 0.0008, { holes: [H] });
    return this;
  }
}
