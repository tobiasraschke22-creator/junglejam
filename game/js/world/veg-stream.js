// Forest streaming for the 3-km maps (Bauplan 19 E4). The map is cut into 120 m tiles; tiles are generated on demand (nearest first, at most
// `budgetMs` per frame, the first frames get more), kept while they are within the far radius and dropped beyond it.
// Rendering: all trees within `nearR` of the camera = one InstancedMesh with a low-poly conifer, trees between nearR and `farR` = one
// InstancedMesh of crossed silhouette cards (thinned with distance). The two instance buffers are re-packed from the tile cache when the
// camera has moved 20 m or a tile arrived (~0.3 ms, never per tree work per frame). Trees here are scenery: no colliders, no felling.
import * as THREE from 'three';
import { createTreeMeshes, TREE_H, TREE_R } from './veg-stream-meshes.js';
import { generateTile, STRIDE } from './veg-stream-gen.js';
import { isHigh, isUltra } from './qtier.js';

const MOVE = 20, PERIOD = 0.2;
const shade = (r) => 0.8 + 0.4 * r;

/** cfg: { tile, cell, seed, scale: [a, b], chance, nearR[4], farR[4], capNear[4], capFar[4], budgetMs } (index = Niedrig..Ultra). */
export function createVegStream(ctx, cfg) {
  const q = ctx.quality, lvl = isUltra(q) ? 3 : isHigh(q) ? 2 : q.key === 'medium' ? 1 : 0;
  const nearR = cfg.nearR[lvl], farR = cfg.farR[lvl];
  const { near, far } = createTreeMeshes(q.key === 'low', cfg.capNear[lvl], cfg.capFar[lvl]);
  const group = new THREE.Group();
  group.name = 'vegetation'; group.add(near, far);
  ctx.scene.add(group);
  const cam = ctx.camera.position, heightAt = (x, z) => ctx.physics.heightAt(x, z);
  const tiles = new Map();                      // "tx,tz" -> Float32Array
  const stats = { tiles: 0, near: 0, far: 0, built: 0, buildMsMax: 0, frameMsMax: 0, composes: 0 };
  const last = new THREE.Vector2(1e9, 1e9);
  let dirty = true, t = 0, boost = 24;           // boost: first frames may use a big budget (loading screen)
  const R = Math.ceil((farR + cfg.tile) / cfg.tile);

  function wanted() {                            // missing tiles within farR, nearest first
    const cx = Math.floor(cam.x / cfg.tile), cz = Math.floor(cam.z / cfg.tile), list = [];
    for (let dz = -R; dz <= R; dz++) {
      for (let dx = -R; dx <= R; dx++) {
        const tx = cx + dx, tz = cz + dz, key = tx + ',' + tz;
        if (tiles.has(key)) continue;
        const mx = Math.max((tx) * cfg.tile - cam.x, 0, cam.x - (tx + 1) * cfg.tile), mz = Math.max(tz * cfg.tile - cam.z, 0, cam.z - (tz + 1) * cfg.tile);
        const d = Math.hypot(mx, mz);
        if (d < farR) list.push([d, tx, tz, key]);
      }
    }
    return list.sort((a, b) => a[0] - b[0]);
  }

  function compose() {
    stats.composes++;
    const nm = near.instanceMatrix.array, nc = near.instanceColor.array, fm = far.instanceMatrix.array, fc = far.instanceColor.array;
    const capN = near.instanceMatrix.count, capF = far.instanceMatrix.count;
    const n2 = nearR * nearR, f2 = farR * farR, mid2 = (farR * 0.45) ** 2, out2 = (farR * 0.75) ** 2;
    let nn = 0, nf = 0;
    for (const data of tiles.values()) {
      for (let o = 0; o < data.length; o += STRIDE) {
        const dx = data[o] - cam.x, dz = data[o + 2] - cam.z, d2 = dx * dx + dz * dz;
        if (d2 >= f2) continue;
        const s = data[o + 3], yaw = data[o + 4], c = Math.cos(yaw), sn = Math.sin(yaw), rank = data[o + 5];
        const k = shade((yaw * 7.3) % 1);
        if (d2 < n2) {
          if (nn >= capN) continue;
          const m = nn * 16;
          nm[m] = c * s; nm[m + 1] = 0; nm[m + 2] = -sn * s; nm[m + 3] = 0; nm[m + 4] = 0; nm[m + 5] = s; nm[m + 6] = 0; nm[m + 7] = 0;
          nm[m + 8] = sn * s; nm[m + 9] = 0; nm[m + 10] = c * s; nm[m + 11] = 0; nm[m + 12] = data[o]; nm[m + 13] = data[o + 1]; nm[m + 14] = data[o + 2]; nm[m + 15] = 1;
          nc[nn * 3] = k; nc[nn * 3 + 1] = k; nc[nn * 3 + 2] = k; nn++;
        } else {
          const keep = d2 < mid2 ? 4 : d2 < out2 ? 2 : 1;      // thinning: every tree / every 2nd / every 4th, the rest grows bigger
          if (rank >= keep || nf >= capF) continue;
          const w = s * TREE_R * 2 * (keep === 4 ? 1 : keep === 2 ? 1.25 : 1.6), h = s * TREE_H * (keep === 4 ? 1 : 1.1), m = nf * 16;
          fm[m] = c * w; fm[m + 1] = 0; fm[m + 2] = -sn * w; fm[m + 3] = 0; fm[m + 4] = 0; fm[m + 5] = h; fm[m + 6] = 0; fm[m + 7] = 0;
          fm[m + 8] = sn * w; fm[m + 9] = 0; fm[m + 10] = c * w; fm[m + 11] = 0; fm[m + 12] = data[o]; fm[m + 13] = data[o + 1]; fm[m + 14] = data[o + 2]; fm[m + 15] = 1;
          fc[nf * 3] = k; fc[nf * 3 + 1] = k; fc[nf * 3 + 2] = k; nf++;
        }
      }
    }
    for (const [mesh, n] of [[near, nn], [far, nf]]) {
      mesh.count = n; mesh.visible = n > 0;
      for (const a of [mesh.instanceMatrix, mesh.instanceColor]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    }
    stats.near = nn; stats.far = nf;
    last.set(cam.x, cam.z); dirty = false;
  }

  function update(dt) {
    const t0 = performance.now();
    t += dt;
    if (t < PERIOD && !dirty && boost <= 0) return;
    t = 0;
    const budget = boost > 0 ? 14 : cfg.budgetMs;
    if (boost > 0) boost--;
    for (const [, tx, tz, key] of wanted()) {
      const b0 = performance.now();
      tiles.set(key, generateTile(cfg, heightAt, tx, tz));
      stats.built++; dirty = true;
      const now = performance.now();
      stats.buildMsMax = Math.max(stats.buildMsMax, now - b0);
      if (now - t0 > budget) break;
    }
    if (dirty || Math.hypot(cam.x - last.x, cam.z - last.y) > MOVE) {
      for (const [key] of tiles) {                 // drop tiles far behind
        const [tx, tz] = key.split(',').map(Number);
        const mx = Math.max(tx * cfg.tile - cam.x, 0, cam.x - (tx + 1) * cfg.tile), mz = Math.max(tz * cfg.tile - cam.z, 0, cam.z - (tz + 1) * cfg.tile);
        if (Math.hypot(mx, mz) > farR + cfg.tile * 1.5) tiles.delete(key);
      }
      compose();
    }
    stats.tiles = tiles.size;
    stats.frameMsMax = Math.max(stats.frameMsMax, performance.now() - t0);
  }

  /** Build every missing tile now and re-pack (tests, teleports, loading screen). */
  function refresh() {
    for (const [, tx, tz, key] of wanted()) { tiles.set(key, generateTile(cfg, heightAt, tx, tz)); stats.built++; }
    stats.tiles = tiles.size;
    compose();
  }
  return { group, stats, update, refresh, nearR, farR };
}
