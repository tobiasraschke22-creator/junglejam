// Forest streaming for the 3-km maps (Bauplan 19 E4). The map is cut into 120 m tiles; tiles are generated on demand (nearest first, at most
// `budgetMs` per frame, the first frames get more), kept while they are within the far radius and dropped beyond it.
// Rendering: every plant kind within `nearR` (x kind.nearMul) of the camera = one InstancedMesh with its low-poly model, trees between nearR and
// `farR` = one InstancedMesh of crossed silhouette cards per silhouette group (thinned with distance). The instance buffers are re-packed from
// the tile cache when the camera has moved 20 m or a tile arrived (~0.3 ms, never per tree work per frame). Plants are scenery: no colliders.
// Without cfg.kinds (bigtest) it is the E4 single-kind forest; Havelheide (E6) has pine / birch / oak / shrub / reed kinds.
import * as THREE from 'three';
import { createKindMeshes, TREE_H, TREE_R } from './veg-stream-meshes.js';
import { generateTile, generateCover, STRIDE } from './veg-stream-gen.js';
import { isHigh, isUltra } from './qtier.js';

const MOVE = 12, PERIOD = 0.2;
const shade = (r) => 0.8 + 0.4 * r;
const lerp3 = (a, b, t, k, o) => { for (let i = 0; i < 3; i++) o[i] = k * (a[i] + (b[i] - a[i]) * t); };

/** E4 default: one spruce-cone kind (colour 1:1, no tint), caps and scale from the flat config. */
function defaultKinds(cfg) {
  return [{ geo: 'conifer', far: 'conifer', nearMul: 1, capNear: cfg.capNear, scale: cfg.scale, sink: 0.2, tintA: [1, 1, 1], tintB: [1, 1, 1], unitH: TREE_H, unitR: TREE_R }];
}

/**
 * cfg: { tile, cell, seed, chance | pick, scale, nearR[4], farR[4], capNear[4], capFar[4], budgetMs, kinds? } (index = Niedrig..Ultra).
 * cover (E13, optional): { cell, R[4], budgetMs, maxHeight, pick } = ground cover layer (kinds with cover: true, only within R[lvl] m of the camera, not while the camera is
 * higher than maxHeight above the ground; R = 0 switches the layer off = Niedrig costs nothing extra).
 * kinds (E6, optional): [{ geo, far, nearMul, capNear[4], scale, sink, tintA, tintB, unitH, unitR }] - the plant kinds a map's pick() can return
 * (kind = index); nearMul scales the near radius (reeds, shrubs: short), far = silhouette group or null (kind has no far impostor).
 */
export function createVegStream(ctx, cfgIn) {
  const cfg = cfgIn.kinds ? cfgIn : { ...cfgIn, kinds: defaultKinds(cfgIn) };
  const q = ctx.quality, lvl = isUltra(q) ? 3 : isHigh(q) ? 2 : q.key === 'medium' ? 1 : 0;
  const nearR = cfg.nearR[lvl], farR = cfg.farR[lvl];
  const kinds = cfg.kinds.map((k) => ({ ...k, capNear: k.capNear[lvl], capClose: k.capClose?.[lvl] || 0 }));
  const { nears, closes, fars } = createKindMeshes(ctx, kinds, cfg.capFar[lvl]);
  const group = new THREE.Group();
  group.name = 'vegetation'; group.add(...nears, ...closes.filter(Boolean), ...Object.values(fars));
  ctx.scene.add(group);
  const cam = ctx.camera.position, heightAt = (x, z) => ctx.physics.heightAt(x, z);
  const tiles = new Map();                      // "tx,tz" -> Float32Array
  const covers = new Map(), coverR = cfg.cover ? cfg.cover.R[lvl] : 0;   // ground cover tiles (generateCover), only near the camera
  const stats = { tiles: 0, cover: 0, near: 0, far: 0, built: 0, buildMsMax: 0, frameMsMax: 0, composes: 0 };
  const last = new THREE.Vector2(1e9, 1e9);
  let dirty = true, t = 0, boost = 24;           // boost: first frames may use a big budget (loading screen)
  const R = Math.ceil((farR + cfg.tile) / cfg.tile);
  const nn = new Int32Array(kinds.length), col = [0, 0, 0], farCount = {};
  const near2 = kinds.map((k) => (nearR * k.nearMul) ** 2), close2 = (cfg.closeR?.[lvl] || 0) ** 2, nc = new Int32Array(kinds.length);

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

  function* allData() { yield* tiles.values(); yield* covers.values(); }

  /** Ground cover tiles within coverR that are still missing, nearest first (none while the camera is high above the ground: jet, helicopter, RTS). */
  function wantedCover() {
    if (!coverR || cam.y - heightAt(cam.x, cam.z) > cfg.cover.maxHeight) return [];
    const cx = Math.floor(cam.x / cfg.tile), cz = Math.floor(cam.z / cfg.tile), r = Math.ceil(coverR / cfg.tile), list = [];
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      const tx = cx + dx, tz = cz + dz, key = tx + ',' + tz;
      if (covers.has(key)) continue;
      const mx = Math.max(tx * cfg.tile - cam.x, 0, cam.x - (tx + 1) * cfg.tile), mz = Math.max(tz * cfg.tile - cam.z, 0, cam.z - (tz + 1) * cfg.tile), d = Math.hypot(mx, mz);
      if (d < coverR) list.push([d, tx, tz, key]);
    }
    return list.sort((a, b) => a[0] - b[0]);
  }

  function compose() {
    stats.composes++;
    const f2 = farR * farR, mid2 = (farR * 0.45) ** 2, out2 = (farR * 0.75) ** 2;
    nn.fill(0); nc.fill(0); for (const g in fars) farCount[g] = 0;
    for (const data of allData()) {
      for (let o = 0; o < data.length; o += STRIDE) {
        const dx = data[o] - cam.x, dz = data[o + 2] - cam.z, d2 = dx * dx + dz * dz;
        if (d2 >= f2) continue;
        const ki = data[o + 6], kd = kinds[ki], s = data[o + 3], yaw = data[o + 4], c = Math.cos(yaw), sn = Math.sin(yaw), rank = data[o + 5];
        lerp3(kd.tintA, kd.tintB, data[o + 7], shade((yaw * 7.3) % 1), col);
        let arr, n, m, w, h;
        if (d2 < close2 && closes[ki] && nc[ki] < kd.capClose) {
          arr = closes[ki]; n = nc[ki]++; w = h = s;
        } else if (d2 < near2[ki] && (nn[ki] < kd.capNear || !kd.far)) {
          if (kd.cover) { const f = d2 / near2[ki]; if (rank >= (f < 0.25 ? 4 : f < 0.5 ? 3 : f < 0.75 ? 2 : 1)) continue; }   // ground cover thins out towards its radius (no hard cap edge)
          if (nn[ki] >= kd.capNear) continue;
          arr = nears[ki]; n = nn[ki]++; w = h = s;
        } else {
          if (!kd.far) continue;
          const keep = d2 < mid2 ? 4 : d2 < out2 ? 2 : 1;      // thinning: every tree / every 2nd / every 4th, the rest grows bigger
          if (rank >= keep || farCount[kd.far] >= fars[kd.far].instanceMatrix.count) continue;
          arr = fars[kd.far]; n = farCount[kd.far]++;
          w = s * kd.unitR * 2 * (keep === 4 ? 1 : keep === 2 ? 1.25 : 1.6); h = s * kd.unitH * (keep === 4 ? 1 : 1.1);
        }
        const mm = arr.instanceMatrix.array, cc = arr.instanceColor.array;
        m = n * 16;
        mm[m] = c * w; mm[m + 1] = 0; mm[m + 2] = -sn * w; mm[m + 3] = 0; mm[m + 4] = 0; mm[m + 5] = h; mm[m + 6] = 0; mm[m + 7] = 0;
        mm[m + 8] = sn * w; mm[m + 9] = 0; mm[m + 10] = c * w; mm[m + 11] = 0; mm[m + 12] = data[o]; mm[m + 13] = data[o + 1]; mm[m + 14] = data[o + 2]; mm[m + 15] = 1;
        cc[n * 3] = col[0]; cc[n * 3 + 1] = col[1]; cc[n * 3 + 2] = col[2];
      }
    }
    let sumN = 0, sumF = 0;
    const set = (mesh, n) => {
      mesh.count = n; mesh.visible = n > 0;
      for (const a of [mesh.instanceMatrix, mesh.instanceColor]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    };
    nears.forEach((mesh, i) => { set(mesh, nn[i]); sumN += nn[i]; if (closes[i]) { set(closes[i], nc[i]); sumN += nc[i]; } });
    for (const g in fars) { set(fars[g], farCount[g]); sumF += farCount[g]; }
    stats.near = sumN; stats.far = sumF;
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
    if (coverR) {                                  // ground cover: own small budget per update
      const c0 = performance.now();
      for (const [, tx, tz, key] of wantedCover()) {
        covers.set(key, generateCover(cfg, heightAt, tx, tz)); stats.cover++; dirty = true;
        if (performance.now() - c0 > (boost > 0 ? 10 : cfg.cover.budgetMs)) break;
      }
    }
    if (dirty || Math.hypot(cam.x - last.x, cam.z - last.y) > MOVE) {
      for (const [key] of covers) {
        const [tx, tz] = key.split(',').map(Number);
        const mx = Math.max(tx * cfg.tile - cam.x, 0, cam.x - (tx + 1) * cfg.tile), mz = Math.max(tz * cfg.tile - cam.z, 0, cam.z - (tz + 1) * cfg.tile);
        if (Math.hypot(mx, mz) > coverR + cfg.tile * 1.5) covers.delete(key);
      }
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
    for (const [, tx, tz, key] of wantedCover()) { covers.set(key, generateCover(cfg, heightAt, tx, tz)); stats.cover++; }
    stats.tiles = tiles.size;
    compose();
  }
  return { group, stats, update, refresh, nearR, farR, kinds: nears };
}
