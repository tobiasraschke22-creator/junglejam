// Coarse far mesh of the 3-km maps (FEATURES.farView): the whole map in 3 x 3 tiles at a coarse step (25 / 12.5 m), same material and vertex
// attributes as the fine chunks (world/terrain.js), so lighting, fog and ground texture match. Cells under a loaded fine chunk are a HOLE in the
// index buffer (no overlap, no z-fighting); the cells next to a hole get a skirt strip that hangs down into the hole's edge (far-skirt.js).
// A tile's index buffer is rebuilt only when its holes change (~0.3 ms).
import * as THREE from 'three';
import { MAP } from '../config.js';
import { pushStrip } from './far-skirt.js';

/** T = terrain build data { mat, g, splat, dirtG, rich, group }, step = far cell size (m), skirt = strip depth (m), NT = tiles per side
 *  (3 = 1 km tiles with frustum culling; 1 = one draw call for the whole map, Niedrig: calls are scarcer than triangles). */
export function buildFarMesh(T, step, skirt, NT) {
  const { g } = T, n = g.n, half = g.half, gs = g.step || 1;
  const FC = Math.round(MAP.size / step), TS = FC / NT, VS = TS + 1, V = VS * VS;
  const hole = new Uint8Array(FC * FC);
  const tiles = [];
  const k = 3, span = 2 * k * gs;                                   // normals from +-3 grid cells: smooth at the coarse step
  const at = (ix, iz) => g.data[Math.min(n - 1, Math.max(0, iz)) * n + Math.min(n - 1, Math.max(0, ix))];
  for (let tz = 0; tz < NT; tz++) {
    for (let tx = 0; tx < NT; tx++) {
      const pos = new Float32Array(V * 6), nor = new Float32Array(V * 6), spl = new Float32Array(V * 8), dirt = new Float32Array(V * 2);
      const ao = T.rich ? new Float32Array(V * 2) : null, scorch = new Float32Array(V * 2);
      for (let j = 0, v = 0; j < VS; j++) {
        for (let i = 0; i < VS; i++, v++) {
          const x = -half + (tx * TS + i) * step, z = -half + (tz * TS + j) * step;
          const ix = Math.min(n - 1, Math.round((x + half) / gs)), iz = Math.min(n - 1, Math.round((z + half) / gs));
          const nx = at(ix - k, iz) - at(ix + k, iz), nz = at(ix, iz - k) - at(ix, iz + k), il = 1 / Math.hypot(nx, span, nz);
          const o = (iz * n + ix) * 4;
          for (const t of [v, v + V]) {                             // second half = lowered twin (skirt)
            pos[t * 3] = x; pos[t * 3 + 1] = at(ix, iz) - (t === v ? 0 : skirt); pos[t * 3 + 2] = z;
            nor[t * 3] = nx * il; nor[t * 3 + 1] = span * il; nor[t * 3 + 2] = nz * il;
            spl[t * 4] = T.splat[o]; spl[t * 4 + 1] = T.splat[o + 1]; spl[t * 4 + 2] = T.splat[o + 2]; spl[t * 4 + 3] = T.splat[o + 3];
            dirt[t] = T.dirtG[iz * n + ix];
          }
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('aSplat', new THREE.BufferAttribute(spl, 4));
      geo.setAttribute('aDirt', new THREE.BufferAttribute(dirt, 1));
      geo.setAttribute('aScorch', new THREE.BufferAttribute(scorch, 1));
      if (ao) geo.setAttribute('aAO', new THREE.BufferAttribute(ao, 1));
      const index = new THREE.BufferAttribute(new Uint32Array(TS * TS * 6 + 24 * TS * NT), 1);
      index.setUsage(THREE.DynamicDrawUsage);
      geo.setIndex(index);
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, T.mat);
      mesh.receiveShadow = true; mesh.name = 'terrain-far'; mesh.visible = false;
      T.group.add(mesh);
      tiles.push({ mesh, index, tx, tz });
    }
  }

  /** Rewrite the index buffer of one tile from the hole flags. */
  function rebuild(t) {
    const idx = t.index.array, cap = idx.length - 24;
    let w = 0;
    const strip = [];
    for (let cj = 0; cj < TS && w < cap; cj++) {
      for (let ci = 0; ci < TS; ci++) {
        const gi = t.tx * TS + ci, gj = t.tz * TS + cj;
        if (hole[gj * FC + gi]) continue;
        const a = cj * VS + ci, b = a + 1, c = a + VS, d = c + 1;
        if ((ci + cj) & 1) { idx[w++] = a; idx[w++] = c; idx[w++] = b; idx[w++] = b; idx[w++] = c; idx[w++] = d; }
        else { idx[w++] = a; idx[w++] = c; idx[w++] = d; idx[w++] = a; idx[w++] = d; idx[w++] = b; }
        strip.length = 0;
        if (gj > 0 && hole[(gj - 1) * FC + gi]) pushStrip(strip, a, b, a + V, b + V);                      // hole to the -z side
        if (gj < FC - 1 && hole[(gj + 1) * FC + gi]) pushStrip(strip, d, c, d + V, c + V);                 // +z
        if (gi > 0 && hole[gj * FC + gi - 1]) pushStrip(strip, c, a, c + V, a + V);                        // -x
        if (gi < FC - 1 && hole[gj * FC + gi + 1]) pushStrip(strip, b, d, b + V, d + V);                   // +x
        for (let s = 0; s < strip.length && w < idx.length; s++) idx[w++] = strip[s];
      }
    }
    t.mesh.geometry.setDrawRange(0, w);
    t.index.needsUpdate = true;
    t.mesh.visible = w > 0;
  }

  /** Mark the cells of the fine chunk (cx, cz) (cpc cells per side) as hole / filled; returns the tiles whose cells changed. */
  function setHole(cx, cz, cpc, on, touched) {
    for (let j = cz * cpc; j < (cz + 1) * cpc; j++) for (let i = cx * cpc; i < (cx + 1) * cpc; i++) hole[j * FC + i] = on ? 1 : 0;
    for (let tz = Math.max(0, Math.floor((cz * cpc - 1) / TS)); tz <= Math.min(NT - 1, Math.floor(((cz + 1) * cpc) / TS)); tz++) {
      for (let tx = Math.max(0, Math.floor((cx * cpc - 1) / TS)); tx <= Math.min(NT - 1, Math.floor(((cx + 1) * cpc) / TS)); tx++) touched.add(tiles[tz * NT + tx]);
    }
  }
  return { tiles, rebuild, setHole, FC, step, tris: () => tiles.reduce((s, t) => s + (t.mesh.visible ? t.mesh.geometry.drawRange.count / 3 : 0), 0) };
}
