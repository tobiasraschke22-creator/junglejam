// Small geometry accumulator: collects vertices (pos, normal, uv, colour, sway weight) from many
// procedural parts and turns them into ONE BufferGeometry. Used to bake vegetation per map tile.
import * as THREE from 'three';

export class MeshBuilder {
  constructor() {
    this.pos = []; this.nor = []; this.uv = []; this.col = []; this.sway = []; this.idx = [];
    this.count = 0;
  }

  /** Add one vertex, returns its index. */
  v(x, y, z, nx, ny, nz, u, v, r = 1, g = 1, b = 1, sway = 0) {
    this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.uv.push(u, v);
    this.col.push(r, g, b); this.sway.push(sway);
    return this.count++;
  }

  tri(a, b, c) { this.idx.push(a, b, c); }
  quad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }

  get triCount() { return this.idx.length / 3; }

  toGeometry(withSway = true) {
    if (!this.count) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (withSway) g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.sway, 1));
    g.setIndex(this.count > 65000 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/**
 * Axis box rotated about Y with world-scaled UVs (texture repeats every `uvScale` metres).
 * Optional tint [r,g,b] and per-face moss: tops get `topTint`.
 */
export function addBox(b, cx, cy, cz, hx, hy, hz, yaw = 0, o = {}) {
  const uvs = o.uvScale ?? 2.5;
  const tint = o.tint ?? [1, 1, 1];
  const top = o.topTint ?? tint;
  const bottomDark = o.bottomDark ?? 0.0;
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const rot = (lx, lz) => [cx + lx * cs + lz * sn, cz - lx * sn + lz * cs];
  const nrot = (lx, lz) => [lx * cs + lz * sn, -lx * sn + lz * cs];
  const faces = [
    // normal (lx,ly,lz), u axis, v axis, half extents along them
    { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0], hu: hz, hv: hy, d: hx },
    { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], hu: hz, hv: hy, d: hx },
    { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], hu: hx, hv: hy, d: hz },
    { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0], hu: hx, hv: hy, d: hz },
    { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1], hu: hx, hv: hz, d: hy, top: true },
  ];
  if (o.bottom) faces.push({ n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], hu: hx, hv: hz, d: hy });
  for (const f of faces) {
    const base = [];
    // world-space UV axes so coplanar faces of neighbouring boxes get identical texture coordinates
    const ua = [f.u[0] * cs + f.u[2] * sn, f.u[1], -f.u[0] * sn + f.u[2] * cs];
    const va = [f.v[0] * cs + f.v[2] * sn, f.v[1], -f.v[0] * sn + f.v[2] * cs];
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const lx = f.n[0] * f.d + f.u[0] * f.hu * su + f.v[0] * f.hv * sv;
      const ly = f.n[1] * f.d + f.u[1] * f.hu * su + f.v[1] * f.hv * sv;
      const lz = f.n[2] * f.d + f.u[2] * f.hu * su + f.v[2] * f.hv * sv;
      const [wx, wz] = rot(lx, lz);
      const wy = cy + ly;
      const [nx, nz] = nrot(f.n[0], f.n[2]);
      const c = f.top ? top : tint;
      let k = 1;
      if (!f.top && bottomDark > 0) k = 1 - bottomDark * (1 - (sv + 1) * 0.5);
      base.push(b.v(wx, wy, wz, nx, f.n[1], nz,
        (wx * ua[0] + wy * ua[1] + wz * ua[2]) / uvs, (wx * va[0] + wy * va[1] + wz * va[2]) / uvs, c[0] * k, c[1] * k, c[2] * k, 0));
    }
    b.quad(base[0], base[1], base[2], base[3]);
  }
}

/** Vertical tapered cylinder (n sides), UV wraps once around. */
export function addCylinder(b, cx, y0, cz, y1, r0, r1, n = 8, o = {}) {
  const tint = o.tint ?? [1, 1, 1];
  const vrep = o.vrep ?? 1;
  const rows = [];
  for (let j = 0; j < 2; j++) {
    const row = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = j ? r1 : r0;
      const s = Math.sin(a), c = Math.cos(a);
      row.push(b.v(cx + c * r, j ? y1 : y0, cz + s * r, c, 0, s, (i / n) * (o.urep ?? 1), j * vrep, tint[0], tint[1], tint[2], 0));
    }
    rows.push(row);
  }
  for (let i = 0; i < n; i++) b.quad(rows[0][i], rows[1][i], rows[1][i + 1], rows[0][i + 1]);
}
