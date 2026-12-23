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
    this.dmg = null; this.dmgDirty = false;   // Schadensbild je Stück (0..1): Risse im Shader (mat-wear.js)
    this.mesh = null;
    this.free = [];
    this.dMin = Infinity; this.dMax = -1; this.colDirty = false;
    this.bb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];  // bounds of every position written (grows with debris)
    this.bbDirty = false;
    this.sphere = new THREE.Sphere(new THREE.Vector3(), 0);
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
    this.setDamage(i, 0);
    return i;
  }

  _grow() {
    this.cap *= 2;
    const m = new Float32Array(this.cap * 16); m.set(this.mat); this.mat = m;
    const c = new Float32Array(this.cap * 3).fill(1); c.set(this.col); this.col = c;
  }

  set(i, pos, quat, size) {
    _m.compose(pos, quat, size).toArray(this.mat, i * 16);
    const b = this.bb;
    if (pos.x < b[0]) { b[0] = pos.x; this.bbDirty = true; } if (pos.x > b[3]) { b[3] = pos.x; this.bbDirty = true; }
    if (pos.y < b[1]) { b[1] = pos.y; this.bbDirty = true; } if (pos.y > b[4]) { b[4] = pos.y; this.bbDirty = true; }
    if (pos.z < b[2]) { b[2] = pos.z; this.bbDirty = true; } if (pos.z > b[5]) { b[5] = pos.z; this.bbDirty = true; }
    if (i < this.dMin) this.dMin = i;
    if (i > this.dMax) this.dMax = i;
  }

  setColor(i, c, k = 1) {
    this.col[i * 3] = c.r * k; this.col[i * 3 + 1] = c.g * k; this.col[i * 3 + 2] = c.b * k;
    this.colDirty = true;
  }

  setDamage(i, d) {
    if (!this.dmg || this.dmg.array[i] === d) return;
    this.dmg.array[i] = d;
    this.dmgDirty = true;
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
    if (this.material.userData.cracks) geo.setAttribute('jsDmg', this.dmg = new THREE.InstancedBufferAttribute(new Float32Array(total), 1).setUsage(THREE.DynamicDrawUsage));
    const mesh = new THREE.InstancedMesh(geo, this.material, total);
    mesh.instanceMatrix = new THREE.InstancedBufferAttribute(mat, 16).setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage);
    mesh.count = this.n;
    mesh.boundingSphere = this.sphere;
    this._updateSphere();
    mesh.frustumCulled = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = 'destruct-' + this.name;
    scene.add(mesh);
    this.mesh = mesh;
    for (let i = total - 1; i >= this.n; i--) this.free.push(i);
    this.dMin = Infinity; this.dMax = -1; this.colDirty = false;
  }

  _updateSphere() {
    const b = this.bb;
    if (b[0] === Infinity) { this.sphere.center.set(0, -1000, 0); this.sphere.radius = 0; }
    else {
      this.sphere.center.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2);
      this.sphere.radius = Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / 2 + 2.5;
    }
    this.bbDirty = false;
  }

  /** Upload changed instance data (once per frame). */
  flush() {
    const mesh = this.mesh;
    if (!mesh) return;
    if (this.bbDirty) this._updateSphere();
    if (this.dMax >= 0) {
      const a = mesh.instanceMatrix;
      // Three clears ranges after upload. A hidden batch or several physics
      // steps per frame may still have an earlier change waiting for the GPU.
      let start = this.dMin * 16, end = (this.dMax + 1) * 16;
      for (const range of a.updateRanges) {
        start = Math.min(start, range.start);
        end = Math.max(end, range.start + range.count);
      }
      a.clearUpdateRanges();
      a.addUpdateRange(start, end - start);
      a.needsUpdate = true;
      this.dMin = Infinity; this.dMax = -1;
    }
    if (this.dmgDirty) { this.dmg.needsUpdate = true; this.dmgDirty = false; }
    if (this.colDirty) {
      mesh.instanceColor.clearUpdateRanges();
      mesh.instanceColor.needsUpdate = true;
      this.colDirty = false;
    }
  }
}
