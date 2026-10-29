// One InstancedMesh per geometry/material. Build phase collects slots; finalize() creates the
// mesh with spare capacity. Broken parts keep their slot as debris; freed slots are recycled.
import * as THREE from 'three';

const _m = new THREE.Matrix4();
const ZERO = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -500, 0, 1];

export class Pool {
  constructor(name, geometry, material, spare = 200) {
    this.name = name;
    this.geometry = geometry;
    this.material = material;
    this.spare = spare;
    this.n = 0;                       // static slots
    this.cap = 128;
    this.mat = new Float32Array(this.cap * 16);
    this.col = new Float32Array(this.cap * 3).fill(1);
    this.mesh = null;
    this.free = [];
    this.dMin = Infinity; this.dMax = -1; this.colDirty = false;
  }

  alloc() {
    if (!this.mesh) {
      if (this.n >= this.cap) this._grow();
      const i = this.n++;
      this.mat.set(ZERO, i * 16);
      return i;
    }
    if (!this.free.length) return -1;
    const i = this.free.pop();
    if (i >= this.mesh.count) this.mesh.count = i + 1;
    return i;
  }

  _grow() {
    this.cap *= 2;
    const m = new Float32Array(this.cap * 16); m.set(this.mat); this.mat = m;
    const c = new Float32Array(this.cap * 3).fill(1); c.set(this.col); this.col = c;
  }

  set(i, pos, quat, size) {
    _m.compose(pos, quat, size).toArray(this.mat, i * 16);
    if (i < this.dMin) this.dMin = i;
    if (i > this.dMax) this.dMax = i;
  }

  setColor(i, c, k = 1) {
    this.col[i * 3] = c.r * k; this.col[i * 3 + 1] = c.g * k; this.col[i * 3 + 2] = c.b * k;
    this.colDirty = true;
  }

  release(i) {
    if (i < 0) return;
    this.mat.set(ZERO, i * 16);
    if (i < this.dMin) this.dMin = i;
    if (i > this.dMax) this.dMax = i;
    if (this.mesh) this.free.push(i);
  }

  finalize(scene) {
    const total = this.n + this.spare;
    const mat = new Float32Array(total * 16);
    const col = new Float32Array(total * 3).fill(1);
    for (let i = 0; i < total; i++) mat.set(ZERO, i * 16);
    mat.set(this.mat.subarray(0, this.n * 16));
    col.set(this.col.subarray(0, this.n * 3));
    this.mat = mat; this.col = col;
    const seeds = new Float32Array(total);
    for (let i = 0; i < total; i++) seeds[i] = Math.random();
    const geo = this.geometry;
    geo.setAttribute('jsSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    const mesh = new THREE.InstancedMesh(geo, this.material, total);
    mesh.instanceMatrix = new THREE.InstancedBufferAttribute(mat, 16).setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage);
    mesh.count = this.n;
    // fixed culling sphere around the static instances (+ margin for flying debris)
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < this.n; i++) {
      const x = mat[i * 16 + 12], y = mat[i * 16 + 13], z = mat[i * 16 + 14];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    mesh.boundingSphere = this.n
      ? new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 32)
      : new THREE.Sphere(new THREE.Vector3(), 400);
    mesh.frustumCulled = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = 'destruct-' + this.name;
    scene.add(mesh);
    this.mesh = mesh;
    for (let i = total - 1; i >= this.n; i--) this.free.push(i);
    this.dMin = Infinity; this.dMax = -1; this.colDirty = false;
  }

  /** Upload changed instance data (once per frame). */
  flush() {
    const mesh = this.mesh;
    if (!mesh) return;
    if (this.dMax >= 0) {
      const a = mesh.instanceMatrix;
      a.clearUpdateRanges();
      a.addUpdateRange(this.dMin * 16, (this.dMax - this.dMin + 1) * 16);
      a.needsUpdate = true;
      this.dMin = Infinity; this.dMax = -1;
    }
    if (this.colDirty) {
      mesh.instanceColor.clearUpdateRanges();
      mesh.instanceColor.needsUpdate = true;
      this.colDirty = false;
    }
  }
}
