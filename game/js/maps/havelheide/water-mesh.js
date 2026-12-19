// Havelheide extra water (Bauplan 19 E5): lakes, canal, pit lake and the creek of the gorge in ONE mesh (one draw call) with the material of the
// river (world/water.js, scene object 'water'). The river itself stays the strip of world/water-chunks.js. Water level is global (MAP.waterLevel),
// so every grid cell whose corners lie above the ground is dropped (aDepth = depth under the surface, 0 = shore, fades out in the shader).
// The creek is a thin ribbon that follows the gorge floor (its own height, visual only, ankle deep).
import * as THREE from 'three';
import { MAP } from '../../config.js';
import { LAKES, PIT, CANAL, GORGE, gorgeFloor } from './plan.js';

const STEP = 6;

export function buildHavelWater(ctx, mat) {
  const ph = ctx.physics, wl = MAP.waterLevel, pos = [], dep = [], idx = [];
  const grids = [];
  for (const L of LAKES) { const r = Math.max(L.rx, L.ry) * 1.5; grids.push([L.x - r, L.x + r, L.z - r, L.z + r]); }
  grids.push([PIT.x - PIT.rx * 0.6, PIT.x + PIT.rx * 0.6, PIT.z - PIT.ry * 0.6, PIT.z + PIT.ry * 0.6]);
  const cb = CANAL.line.reduce((b, [x, z]) => [Math.min(b[0], x), Math.max(b[1], x), Math.min(b[2], z), Math.max(b[3], z)], [1e9, -1e9, 1e9, -1e9]);
  grids.push([cb[0] - 30, cb[1] + 30, cb[2] - 30, cb[3] + 30]);
  const d = (x, z) => Math.max(0, wl - ph.heightAt(x, z));
  for (const [x0, x1, z0, z1] of grids) {
    const nx = Math.ceil((x1 - x0) / STEP), nz = Math.ceil((z1 - z0) / STEP), dd = new Float32Array((nx + 1) * (nz + 1));
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) dd[j * (nx + 1) + i] = d(x0 + i * STEP, z0 + j * STEP);
    const map = new Int32Array((nx + 1) * (nz + 1)).fill(-1);
    const vert = (i, j) => {
      const k = j * (nx + 1) + i;
      if (map[k] < 0) { map[k] = pos.length / 3; pos.push(x0 + i * STEP, wl, z0 + j * STEP); dep.push(dd[k]); }
      return map[k];
    };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      if (dd[a] + dd[a + 1] + dd[a + nx + 1] + dd[a + nx + 2] <= 0) continue;
      const va = vert(i, j), vb = vert(i + 1, j), vc = vert(i, j + 1), vd = vert(i + 1, j + 1);
      idx.push(va, vc, vb, vb, vc, vd);
    }
  }
  // creek ribbon along the lower gorge (3 m wide, 0.12 m above the floor), gaps where the land bridge crosses
  const line = GORGE.line;
  let prev = -1;
  for (let i = 0; i < line.length; i++) {
    const t = GORGE.cum[i] / GORGE.cum[GORGE.cum.length - 1];
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nxv = -(b[1] - a[1]) / len * 1.6, nzv = (b[0] - a[0]) / len * 1.6, [x, z] = line[i], y = ph.heightAt(x, z);
    if (t < 0.4 || y > gorgeFloor(t) + 1.6) { prev = -1; continue; }
    const v0 = pos.length / 3;
    pos.push(x - nxv, y + 0.12, z - nzv, x + nxv, y + 0.12, z + nzv); dep.push(0.5, 0.5);
    if (prev >= 0) idx.push(prev, v0, prev + 1, prev + 1, v0, v0 + 1);
    prev = v0;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('aDepth', new THREE.BufferAttribute(new Float32Array(dep), 1));
  geo.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 5; mesh.name = 'water-lakes'; mesh.frustumCulled = false;
  ctx.scene.add(mesh);
  return mesh;
}
