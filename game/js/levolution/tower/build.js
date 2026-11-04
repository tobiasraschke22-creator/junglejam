// Tiny mesh builder for the tower interior: boxes / quads with baked face shading (vertex colours), merged into one
// geometry (one draw call per group), plus a "solids" helper that adds the matching physics box.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Bake simple shading into vertex colours: top bright, bottom dark, sides by direction, darker towards the foot. */
function paint(g, [r, gr, b], lo, hi) {
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const ny = n.getY(i);
    let s = ny > 0.5 ? 1 : ny < -0.5 ? 0.55 : 0.8 + 0.1 * n.getX(i) - 0.06 * n.getZ(i);
    if (Math.abs(ny) < 0.5 && hi > lo) s *= 0.84 + 0.16 * Math.min(1, Math.max(0, (p.getY(i) - lo) / (hi - lo)));
    c[i * 3] = r * s; c[i * 3 + 1] = gr * s; c[i * 3 + 2] = b * s;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}

export function createBuilder() {
  const list = [];
  return {
    box(cx, cy, cz, hx, hy, hz, col, yaw = 0) {
      const g = new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2).toNonIndexed();
      if (yaw) g.rotateY(yaw);
      g.translate(cx, cy, cz);
      list.push(paint(g, col, cy - hy, cy + hy));
    },
    /** One flat quad, corners in counter-clockwise order seen from the front. */
    quad(a, b, c, d, col, lo = 0, hi = 0) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
      g.computeVertexNormals();
      list.push(paint(g, col, lo, hi));
    },
    /** Quad facing towards `toward` (a point): winding is chosen automatically. */
    quadFacing(a, b, c, d, toward, col, lo = 0, hi = 0) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2];
      const dot = nx * (toward[0] - m[0]) + ny * (toward[1] - m[1]) + nz * (toward[2] - m[2]);
      if (dot >= 0) this.quad(a, b, c, d, col, lo, hi); else this.quad(d, c, b, a, col, lo, hi);
    },
    get count() { return list.length; },
    build() {
      if (!list.length) return null;
      const g = mergeGeometries(list);
      g.computeBoundingSphere();
      for (const x of list) x.dispose();
      return g;
    },
  };
}

/** Visual + collider in one call. `o` is the tower origin in world space; `defaultData` is used when opt.data is missing. */
export function createSolids(ctx, B, o, defaultData) {
  const ph = ctx.physics, cols = [];
  const S = {
    cols,
    /** opt: yaw, vis (default true), hit (default true), data */
    box(cx, cy, cz, hx, hy, hz, col, opt = {}) {
      if (opt.vis !== false && col) B.box(cx, cy, cz, hx, hy, hz, col, opt.yaw || 0);
      if (opt.hit === false) return null;
      const c = ph.addBox(o.x + cx, o.y + cy, o.z + cz, hx, hy, hz, opt.yaw || 0, opt.data || defaultData);
      cols.push(c);
      return c;
    },
    /** Box placed on a polar position: hx = tangential half width, hz = radial half thickness (r = radius of its centre). */
    polar(a, r, cy, hx, hy, hz, col, opt = {}) {
      return S.box(Math.sin(a) * r, cy, Math.cos(a) * r, hx, hy, hz, col, { ...opt, yaw: a });
    },
    /** Cylinder collider (e.g. lobby floor): local y0..y1. */
    cyl(cx, cz, y0, y1, r, data) {
      const c = ph.addCylinder(o.x + cx, o.z + cz, o.y + y0, o.y + y1, r, data || defaultData);
      cols.push(c);
      return c;
    },
    dispose() { for (const c of cols) ph.remove(c); cols.length = 0; },
  };
  return S;
}
