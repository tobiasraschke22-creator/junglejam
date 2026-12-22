// Tiny helper to build merged, PBR-materialled models out of boxes / cylinders / spheres.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3(1, 1, 1);
const _p = new THREE.Vector3();

/** Options for vehicle bodies on medium+ (smooth bevel shading, 3 bevel segments). */
export const SOFT = { crease: 0.8, bevSeg: 3 };

export class ModelBuilder {
  /** opts.crease (rad): smooth the normals of rbox/profile bevels (vertex count unchanged); opts.bevSeg: bevel segments for bevels >= 4 cm (default 2). Default = old behaviour. */
  constructor(opts = {}) { this.by = new Map(); this.crease = opts.crease || 0; this.bevSeg = opts.bevSeg || 2; }

  _add(geo, mat, x, y, z, rx, ry, rz, sx = 1, sy = 1, sz = 1) {
    _e.set(rx || 0, ry || 0, rz || 0, 'YXZ');
    _q.setFromEuler(_e);
    _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
    geo.applyMatrix4(_m);
    if (geo.index) geo = geo.toNonIndexed();
    if (geo.attributes.uv1) geo.deleteAttribute('uv1');
    let list = this.by.get(mat);
    if (!list) { list = []; this.by.set(mat, list); }
    list.push(geo);
    return this;
  }

  box(mat, w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this._add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
  }

  /** Cylinder along Z. rFront is the end toward -Z (the muzzle side). */
  cylZ(mat, rFront, rBack, len, x = 0, y = 0, z = 0, seg = 14, rx = 0, ry = 0, rz = 0) {
    const g = new THREE.CylinderGeometry(rBack, rFront, len, seg, 1);
    g.rotateX(Math.PI / 2);
    return this._add(g, mat, x, y, z, rx, ry, rz);
  }

  /** Cylinder along Y (rTop up). */
  cylY(mat, rTop, rBot, h, x = 0, y = 0, z = 0, seg = 14, rx = 0, ry = 0, rz = 0) {
    return this._add(new THREE.CylinderGeometry(rTop, rBot, h, seg, 1), mat, x, y, z, rx, ry, rz);
  }

  /** Cylinder along X. */
  cylX(mat, r, len, x = 0, y = 0, z = 0, seg = 12) {
    const g = new THREE.CylinderGeometry(r, r, len, seg, 1);
    g.rotateZ(Math.PI / 2);
    return this._add(g, mat, x, y, z, 0, 0, 0);
  }

  sphere(mat, r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 14) {
    return this._add(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 4)), mat, x, y, z, 0, 0, 0, sx, sy, sz);
  }

  torus(mat, r, tube, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this._add(new THREE.TorusGeometry(r, tube, 6, 14), mat, x, y, z, rx, ry, rz);
  }

  /** Rounded box (bevelled extrusion): outer size w*h*d, corner radius r. */
  rbox(mat, w, h, d, r, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    r = Math.min(r, w * 0.49, h * 0.49, d * 0.49);
    const sh = new THREE.Shape();
    const hw = w / 2 - r, hh = h / 2 - r;
    sh.moveTo(-hw, -hh); sh.lineTo(hw, -hh); sh.lineTo(hw, hh); sh.lineTo(-hw, hh); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.0001, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: r >= 0.04 ? this.bevSeg : 2, curveSegments: 1 });
    g.translate(0, 0, -(d - 2 * r) / 2);
    return this._add(this.crease ? toCreasedNormals(g, this.crease) : g, mat, x, y, z, rx, ry, rz);
  }

  /**
   * Side profile (pts = [[z, y], ...] in gun space) extruded across X by `width`, bevelled.
   * Points must not self-intersect; order either way.
   */
  profile(mat, pts, width, bevel = 0.004, x = 0, y = 0, z = 0) {
    const sh = new THREE.Shape();
    pts.forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])));
    sh.closePath();
    const depth = Math.max(0.0001, width - 2 * bevel);
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: bevel >= 0.04 ? this.bevSeg : 2, curveSegments: 4 });
    g.translate(0, 0, -depth / 2);
    g.rotateY(-Math.PI / 2);   // shape x -> gun z, extrusion -> gun x
    return this._add(this.crease ? toCreasedNormals(g, this.crease) : g, mat, x, y, z, 0, 0, 0);
  }

  /** Surface of revolution around the Z axis. pts = [[radius, z], ...]; either direction works (a profile that runs toward -Z is reversed, otherwise it would be inside out). */
  lathe(mat, pts, seg = 16, x = 0, y = 0, z = 0, sx = 1, sy = 1) {
    let run = 0;
    for (let i = 1; i < pts.length; i++) run += (pts[i][0] ** 2 + pts[i - 1][0] ** 2) * (pts[i][1] - pts[i - 1][1]);
    if (run < 0) pts = pts.slice().reverse();
    const g = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg);
    g.rotateX(Math.PI / 2);
    return this._add(g, mat, x, y, z, 0, 0, 0, sx, sy, 1);
  }

  /** One Mesh per material, merged. */
  build(group = new THREE.Group()) {
    for (const [mat, list] of this.by) {
      const geo = list.length === 1 ? list[0] : mergeGeometries(list, false);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      group.add(mesh);
    }
    return group;
  }
}

export function holder(x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.userData.rest = new THREE.Vector3(x, y, z);
  return g;
}
