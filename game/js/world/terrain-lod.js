// Terrain level of detail (map hook FEATURES.terrainLod, Frontlinie Nord): all chunks of one size share the vertex layout, so the LOD only
// swaps the INDEX buffer of a chunk (no extra vertex memory; index buffers are shared by every chunk). Coarse levels use every f-th vertex
// inside the chunk; the one-cell border ring of the chunk keeps all fine vertices, so neighbours of any level always meet without cracks.
import * as THREE from 'three';

/** Index data of an m x m vertex chunk: factor 1 = full resolution, f > 1 = coarse interior (f must divide m - 1) + fine border ring. */
export function lodIndices(m, f) {
  const N = m - 1, out = [];
  const v = (i, j) => j * m + i;
  const quad = (a, b, c, d, odd) => { if (odd) out.push(a, c, b, b, c, d); else out.push(a, c, d, a, d, b); };   // same winding / diagonals as terrain.js
  if (f === 1) { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) quad(v(i, j), v(i + 1, j), v(i, j + 1), v(i + 1, j + 1), (i + j) % 2); return out; }
  const C = N / f;
  for (let cz = 0; cz < C; cz++) {
    for (let cx = 0; cx < C; cx++) {
      const i = cx * f, j = cz * f, last = C - 1;
      if (cx > 0 && cz > 0 && cx < last && cz < last) { quad(v(i, j), v(i + f, j), v(i, j + f), v(i + f, j + f), (cx + cz) % 2); continue; }
      // border cell: polygon a -> c -> d -> b with the fine vertices of the edges that lie on the chunk border, fan from a clean corner
      const eAC = cx === 0, eCD = cz === last, eDB = cx === last, eBA = cz === 0;
      const poly = [], corner = {};
      corner.a = poly.length; poly.push(v(i, j));
      if (eAC) for (let k = 1; k < f; k++) poly.push(v(i, j + k));
      corner.c = poly.length; poly.push(v(i, j + f));
      if (eCD) for (let k = 1; k < f; k++) poly.push(v(i + k, j + f));
      corner.d = poly.length; poly.push(v(i + f, j + f));
      if (eDB) for (let k = 1; k < f; k++) poly.push(v(i + f, j + f - k));
      corner.b = poly.length; poly.push(v(i + f, j));
      if (eBA) for (let k = 1; k < f; k++) poly.push(v(i + f - k, j));
      const apex = !eAC && !eBA ? corner.a : !eAC && !eCD ? corner.c : !eCD && !eDB ? corner.d : corner.b;
      const L = poly.length;
      for (let k = 1; k < L - 1; k++) out.push(poly[apex], poly[(apex + k) % L], poly[(apex + k + 1) % L]);
    }
  }
  return out;
}

/**
 * cfg: { levels: [{ f, below }], hyst } - level 0 is always f = 1; `below` = nearest chunk distance (m) up to which the level is used
 * (the last level has no limit). Returns { update(dt), stats }.
 */
export function createTerrainLod(ctx, chunks, meshes, m, cfg) {
  const N = m - 1, bigIdx = (m * m > 65535 ? Uint32Array : Uint16Array);
  const levels = cfg.levels.filter((l) => l.f === 1 || N % l.f === 0);
  const attrs = levels.map((l) => new THREE.BufferAttribute(new bigIdx(lodIndices(m, l.f)), 1));
  const cur = new Int8Array(chunks.length).fill(0);
  const stats = { tris: attrs.map((a) => a.count / 3), changes: 0 };
  const cam = ctx.camera.position, hyst = cfg.hyst ?? 6;
  let t = 0, first = true;

  const levelFor = (d, prev) => {
    for (let k = 0; k < levels.length - 1; k++) {
      const lim = levels[k].below + (prev === null ? 0 : prev > k ? -hyst : prev < k ? hyst : 0);   // stay on the current level a little longer
      if (d < lim) return k;
    }
    return levels.length - 1;
  };
  function pass() {
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      const dx = Math.max(c.x0 - cam.x, 0, cam.x - (c.x0 + c.per)), dz = Math.max(c.z0 - cam.z, 0, cam.z - (c.z0 + c.per));
      const k = levelFor(Math.hypot(dx, dz), first ? null : cur[i]);
      if (k !== cur[i] || first) { cur[i] = k; meshes[i].geometry.setIndex(attrs[k]); stats.changes++; }
    }
    first = false;
  }
  pass();
  return { stats, update(dt) { t += dt; if (t < 0.25) return; t = 0; pass(); } };
}
