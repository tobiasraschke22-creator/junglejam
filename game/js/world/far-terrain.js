// Terrain streaming for the 3-km maps (map hook FEATURES.farView, Bauplan 19 E4). Every 0.2 s:
//  - fine chunks (world/terrain.js) are shown only within nearR of the camera; inside fullR at full detail, beyond with a coarse interior
//    (terrain-lod.js index levels, border ring stays fine) - only the INDEX buffer changes, no vertex data is moved;
//  - the far mesh (far-terrain-mesh.js) covers the rest of the map and gets a hole under every shown chunk.
// Chunk loading is a visibility flip + one index swap, a hole change is one small index rewrite: nothing is built per frame.
import * as THREE from 'three';
import { lodIndices } from './terrain-lod.js';
import { withSkirt } from './far-skirt.js';
import { buildFarMesh } from './far-terrain-mesh.js';
import { isHigh, isUltra } from './qtier.js';

const PERIOD = 0.2, HYST = 12;

/** T = { mat, g, splat, dirtG, rich, chunks, meshes, group, m, per, CH }, FV = map's FEATURES.farView. Returns { update(dt), stats } (terrain.lod). */
export function createFarTerrain(ctx, T, FV) {
  const q = ctx.quality, lvl = isUltra(q) ? 3 : isHigh(q) ? 2 : q.key === 'medium' ? 1 : 0;
  const nearR = FV.nearR[lvl], fullR = FV.fullR[lvl], step = FV.farStep[lvl];
  const far = buildFarMesh(T, step, FV.skirt, FV.tiles[lvl]);
  const cpc = Math.round(T.per / step);
  const bigIdx = T.m * T.m + 4 * (T.m - 1) > 65535 ? Uint32Array : Uint16Array;
  const coarse = (T.m - 1) % FV.coarse === 0 ? FV.coarse : 1;
  const levels = [1, coarse].map((f) => new THREE.BufferAttribute(new bigIdx(withSkirt(T.m, lodIndices(T.m, f))), 1));
  const cam = ctx.camera.position;
  const shown = new Uint8Array(T.chunks.length), cur = new Int8Array(T.chunks.length).fill(-1);
  const stats = { chunks: 0, full: 0, passes: 0, rebuilds: 0, passMsMax: 0 };
  let t = 0, first = true;
  T.meshes.forEach((m) => { m.visible = false; });

  function pass() {
    const t0 = performance.now();
    const touched = new Set();
    let nShown = 0, nFull = 0;
    for (let i = 0; i < T.chunks.length; i++) {
      const c = T.chunks[i];
      const dx = Math.max(c.x0 - cam.x, 0, cam.x - (c.x0 + c.per)), dz = Math.max(c.z0 - cam.z, 0, cam.z - (c.z0 + c.per));
      const d = Math.hypot(dx, dz), was = shown[i] === 1;
      const want = d < nearR + (was ? HYST : 0);
      if (want !== was) {
        shown[i] = want ? 1 : 0; T.meshes[i].visible = want;
        far.setHole(i % T.CH, Math.floor(i / T.CH), cpc, want, touched);
      }
      if (!want) { cur[i] = -1; continue; }
      nShown++;
      const k = d < fullR + (cur[i] === 0 ? HYST : 0) ? 0 : 1;
      if (k === 0) nFull++;
      if (k !== cur[i]) { cur[i] = k; T.meshes[i].geometry.setIndex(levels[k]); }
    }
    for (const tile of touched) far.rebuild(tile);
    if (first) for (const tile of far.tiles) if (!touched.has(tile)) far.rebuild(tile);   // first pass: every tile gets its index once
    first = false;
    stats.chunks = nShown; stats.full = nFull; stats.rebuilds += touched.size; stats.passes++;
    stats.passMsMax = Math.max(stats.passMsMax, performance.now() - t0);
  }
  pass();
  return {
    stats, far,
    farTris() { return far.tris(); },
    /** Re-evaluate immediately (tests, teleports). */
    refresh: pass,
    update(dt) { t += dt; if (t < PERIOD) return; t = 0; pass(); },
  };
}
