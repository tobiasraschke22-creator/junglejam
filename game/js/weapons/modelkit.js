// Tiny helper to build merged, PBR-materialled models out of boxes / cylinders / spheres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3(1, 1, 1);
const _p = new THREE.Vector3();

export class ModelBuilder {
  constructor() { this.by = new Map(); }

  _add(geo, mat, x, y, z, rx, ry, rz, sx = 1, sy = 1, sz = 1) {
    _e.set(rx || 0, ry || 0, rz || 0, 'YXZ');
    _q.setFromEuler(_e);
    _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
    geo.applyMatrix4(_m);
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
