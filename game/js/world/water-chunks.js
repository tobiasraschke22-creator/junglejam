// River water of the 3-km maps (FEATURES.farView): the strip of water.js cut into 250 m pieces along the river, ALL pieces in ONE mesh
// (one draw call). Every piece has two index levels (all cells / every 4th row and 5th column); a dynamic index buffer holds the fine cells
// of the pieces near the camera and the coarse cells of the others, so a 3-km river costs ~90k triangles only when seen up close and
// ~5k from afar. The index is rewritten only when a piece changes level. Same material as the single strip (water.js passes it in).
import * as THREE from 'three';
import { MAP } from '../config.js';
import { riverX } from './layout.js';

const ZC = 250, KZ = 4, KX = 5, NEAR = 300, HYST = 25, PERIOD = 0.3;

/** Returns the mesh (name 'water', so scene.getObjectByName('water').material keeps working) with userData.lod = { stats, update(dt) }. */
export function buildWaterChunks(ctx, mat, W, stepX, stepZ) {
  const half = MAP.size / 2, count = Math.round(MAP.size / ZC);
  const rows = Math.ceil(ZC / stepZ / KZ) * KZ + 1, cols = Math.ceil((W * 2) / stepX / KX) * KX + 1;
  const sz = ZC / (rows - 1), sx = (W * 2) / (cols - 1), per = cols * rows;
  const fine = [], coarse = [];
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1;
      fine.push(a, c, b, b, c, d);
      if (j % KZ === 0 && i % KX === 0) { const c2 = a + KZ * cols, b2 = a + KX, d2 = c2 + KX; coarse.push(a, c2, b2, b2, c2, d2); }
    }
  }
  const pos = new Float32Array(count * per * 3), dep = new Float32Array(count * per);
  for (let k = 0; k < count; k++) {
    const z0 = -half + k * ZC;
    for (let j = 0, v = k * per; j < rows; j++) {
      const z = z0 + j * sz, cx = riverX(z);
      for (let i = 0; i < cols; i++, v++) {
        const x = cx - W + i * sx;
        pos[v * 3] = x; pos[v * 3 + 1] = MAP.waterLevel; pos[v * 3 + 2] = z;
        dep[v] = Math.max(0, MAP.waterLevel - ctx.physics.heightAt(x, z));
      }
    }
  }
  const index = new THREE.BufferAttribute(new Uint32Array(count * fine.length), 1);
  index.setUsage(THREE.DynamicDrawUsage);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aDepth', new THREE.BufferAttribute(dep, 1));
  geo.setIndex(index);
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 5; mesh.name = 'water'; mesh.frustumCulled = false;
  ctx.scene.add(mesh);

  const cam = ctx.camera.position, stats = { fine: 0, coarse: 0 }, level = new Int8Array(count).fill(-1);
  let t = PERIOD;
  mesh.userData.lod = {
    stats,
    update(dt) {
      t += dt;
      if (t < PERIOD) return;
      t = 0;
      let changed = false;
      stats.fine = stats.coarse = 0;
      for (let k = 0; k < count; k++) {
        const z0 = -half + k * ZC, dz = Math.max(z0 - cam.z, 0, cam.z - (z0 + ZC));
        const dx = Math.abs(cam.x - riverX(Math.min(z0 + ZC, Math.max(z0, cam.z))));
        const lvl = Math.hypot(dx, dz) < NEAR + (level[k] === 0 ? HYST : -HYST) ? 0 : 1;
        if (lvl !== level[k]) { level[k] = lvl; changed = true; }
        stats[lvl ? 'coarse' : 'fine']++;
      }
      if (!changed) return;
      const arr = index.array;
      let w = 0;
      for (let k = 0; k < count; k++) {
        const src = level[k] === 0 ? fine : coarse, o = k * per;
        for (let i = 0; i < src.length; i++) arr[w++] = src[i] + o;
      }
      geo.setDrawRange(0, w);
      index.needsUpdate = true;
    },
  };
  mesh.userData.lod.update(1);
  return mesh;
}
