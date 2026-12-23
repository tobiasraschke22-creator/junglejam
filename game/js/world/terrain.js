// Terrain: chunked mesh from the height grid with a splat shader (grass / soil / mud / rock / dirt).
import * as THREE from 'three';
import { MAP } from '../config.js';
import { fbm2, smoothstep, clamp } from '../core/noise.js';
import { BASES, TEMPLE, WEST_RUINS, RIVER, FEATURES, riverDist, pathDist } from './layout.js';
import { buildGroundTextures } from './texgen.js';
import { isHigh, isUltra } from './qtier.js';
import { patchMaterial } from './terrain-shader.js';
import { createTerrainLod, lodIndices } from './terrain-lod.js';
import { createFarTerrain } from './far-terrain.js';
import { skirtRing, withSkirt } from './far-skirt.js';
import { createGroundTint } from './ground-tint.js';

/** Per-grid-point surface classification, shared with vegetation + grass. */
export function classify(x, z, h, ny, rd, pd) {
  const half = MAP.size / 2;
  const edge = Math.max(Math.abs(x), Math.abs(z));
  const n1 = fbm2(x * 0.045, z * 0.045, 3, 31) * 0.5 + 0.5;
  const n2 = fbm2(x * 0.16 + 9, z * 0.16 - 4, 2, 33) * 0.5 + 0.5;

  let rock = smoothstep(0.93, 0.76, ny) + smoothstep(half - 30, half - 6, edge) * 0.55;
  rock += smoothstep(0.93, 0.85, ny) * 0.25 * n2;
  rock = clamp(rock, 0, 1);
  // temple plateau + ruins: paved/rocky ground
  rock = Math.max(rock, (1 - smoothstep(TEMPLE.radius - 3, TEMPLE.radius + 3, Math.hypot(x - TEMPLE.x, z - TEMPLE.z))) * 0.7);
  rock = Math.max(rock, (1 - smoothstep(WEST_RUINS.radius - 4, WEST_RUINS.radius + 2, Math.hypot(x - WEST_RUINS.x, z - WEST_RUINS.z))) * 0.5);

  const sf = FEATURES.surface ? FEATURES.surface(x, z, h) : null; // map hook: { rock, mud, dirt } (rock/dirt raise, mud replaces)
  if (sf && sf.rock) rock = Math.max(rock, sf.rock);
  let mud = clamp((1 - smoothstep(RIVER.halfWidth + 0.5, RIVER.halfWidth + RIVER.bankWidth + 1.5, rd + (n2 - 0.5) * 3)) * 1.2, 0, 1);
  if (sf && sf.mud !== undefined) mud = clamp(sf.mud, 0, 1);

  let grass = smoothstep(0.38, 0.62, n1 + (n2 - 0.5) * 0.25);
  let soil = 1 - grass;
  // lane surroundings are a bit more open and grassy; deep jungle is soil-heavy
  const open = 1 - smoothstep(3, 14, pd);
  grass = clamp(grass * (0.75 + open * 0.5), 0, 1); soil = clamp(1 - grass, 0, 1);
  if (sf && sf.soil !== undefined) soil *= sf.soil;   // map hook: dry steppe has no leaf-litter soil (Gebirge)

  let dirt = 1 - smoothstep(0.7, 2.4 + (n2 - 0.5) * 2.4, pd);
  for (const B of [BASES.A, BASES.B]) {
    dirt = Math.max(dirt, (1 - smoothstep(B.radius - 8, B.radius + 3, Math.hypot(x - B.x, z - B.z))) * (0.55 + n2 * 0.4));
  }
  if (sf && sf.dirt) dirt = Math.max(dirt, sf.dirt);
  dirt *= 1 - rock * 0.6;

  // normalise main layers
  const k = 1 - Math.min(1, rock + mud);
  const gs = grass + soil || 1;
  return { g: (grass / gs) * k, s: (soil / gs) * k, m: mud * (1 - rock), r: rock, d: clamp(dirt * (1 - mud), 0, 1), bare: sf?.bare || 0 };   // bare: Strand, keine Grashalme
}

/** Baked occlusion hint, -1 (crest) .. +1 (crevice): the ground is lower than its surroundings at 3 m and 9 m. */
function concavity(g, n, ix, iz, h) {
  const at = (x, z) => g.data[Math.min(n - 1, Math.max(0, z)) * n + Math.min(n - 1, Math.max(0, x))];
  const ring = (r) => (at(ix - r, iz) + at(ix + r, iz) + at(ix, iz - r) + at(ix, iz + r)) * 0.25 - h;
  return Math.max(-1, Math.min(1, ring(3) * 0.55 + ring(9) * 0.22));
}

export function buildTerrain(ctx) {
  const q = ctx.quality;
  const aniso = Math.min(ctx.renderer.capabilities.getMaxAnisotropy(), isUltra(q) ? 16 : isHigh(q) ? 8 : q.key === 'medium' ? 4 : 2);
  const T = buildGroundTextures(q.key === 'low' ? 256 : 512, aniso);
  const g = ctx.grid, half = g.half, n = g.n, gs = g.step || 1;   // gs: height grid spacing (1 m; 2 m on 3-km maps)
  const step0 = Math.max(gs, FEATURES.terrainStep || 1, isHigh(q) ? 1 : q.key === 'low' && FEATURES.terrainStepLow || 2); // 2 m mesh on phones (physics height differs by a few cm); map hook terrainStep: coarser mesh on 3-km maps
  const lodCfg = FEATURES.terrainLod && q.key !== 'low' && !/[?&]terrainlod=0\b/.test(location.search) ? FEATURES.terrainLod : null;   // map hook: distance levels (world/terrain-lod.js)
  const FV = FEATURES.farView || null;   // map hook (3-km maps, world/far-terrain.js): fixed chunk grid + skirts + coarse far mesh
  const chunkM = FV ? FV.chunk : q.key === 'low' ? 240 : lodCfg && isHigh(q) ? lodCfg.chunkHigh : 120;
  const CH = Math.max(1, Math.round(MAP.size / chunkM)); // chunks per side (fewer draw calls): 240 m chunks on low, 120 m otherwise (LOD map on Hoch: smaller)
  const per = MAP.size / CH; // metres per chunk
  const step = FV ? per / (FV.verts - 1) : step0;   // farView: chunk edges land exactly on the far-mesh grid
  const rich = q.key !== 'low';

  // ---- classification on the full 1 m grid (also feeds grass + vegetation)
  const splat = new Float32Array(n * n * 4), dirtG = new Float32Array(n * n);   // packed classification (no object per grid point)
  const mask = new Float32Array(n * n * 2);
  const pathGrid = new Float32Array(n * n);
  const normal = new THREE.Vector3();
  for (let iz = 0; iz < n; iz++) {
    for (let ix = 0; ix < n; ix++) {
      const x = ix * gs - half, z = iz * gs - half, h = g.data[iz * n + ix];
      ctx.physics.normalAt(x, z, normal);
      const pd = pathDist(x, z);
      pathGrid[iz * n + ix] = pd;
      const c = classify(x, z, h, normal.y, riverDist(x, z), pd);
      const o = (iz * n + ix) * 4;
      splat[o] = c.g; splat[o + 1] = c.s; splat[o + 2] = c.m; splat[o + 3] = c.r; dirtG[iz * n + ix] = c.d;
      const m = Math.max(0, c.g * (1 - c.d * 1.2)) * (h > MAP.waterLevel + 0.35 ? 1 : 0) * smoothstep(0.84, 0.93, normal.y);
      mask[(iz * n + ix) * 2] = h;
      mask[(iz * n + ix) * 2 + 1] = Math.min(1, m * 1.2 + (c.s * 0.25) * (1 - c.d)) * (1 - c.bare);
    }
  }

  const uniforms = {
    tGrass: { value: T.grass }, tSoil: { value: T.soil }, tMud: { value: T.mud },
    tRock: { value: T.rock }, tDirt: { value: T.dirt }, tMacro: { value: T.macro }, uWet: { value: 0 }, uWaterY: { value: MAP.waterLevel },
    uGrassTint: { value: new THREE.Vector3(...(FEATURES.grassTint || [1, 1, 1])) },
    uRockTint: { value: new THREE.Vector3(...(FEATURES.rockTint || [1, 1, 1])) },   // map hook: sandstone instead of dark jungle rock   // map hook: dry steppe grass (Gebirge) instead of jungle green
  };
  if (FEATURES.groundTint) { uniforms.uGroundTint = { value: createGroundTint(g, FEATURES.groundTint) }; uniforms.uGroundSize = { value: half * 2 }; }   // map hook: land-cover colour map
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  patchMaterial(mat, T, q, uniforms);

  const group = new THREE.Group();
  group.name = 'terrain';
  const chunks = [], meshes = [];
  let sharedIdx = null, chunkM1 = 0;
  for (let cz = 0; cz < CH; cz++) {
    for (let cx = 0; cx < CH; cx++) {
      const x0 = -half + cx * per, z0 = -half + cz * per;
      const m = FV ? FV.verts : Math.round(per / step) + 1;
      const mv = FV ? m * m + 4 * (m - 1) : m * m;   // farView: + one lowered twin per border vertex (skirt, see skirtLayout)
      const pos = new Float32Array(mv * 3), nor = new Float32Array(mv * 3);
      const spl = new Float32Array(mv * 4), dirt = new Float32Array(mv), scorch = new Float32Array(mv), ao = rich ? new Float32Array(mv) : null;
      let v = 0;
      for (let j = 0; j < m; j++) {
        for (let i = 0; i < m; i++, v++) {
          const x = x0 + i * step, z = z0 + j * step;
          const ix = Math.min(n - 1, Math.round((x + half) / gs)), iz = Math.min(n - 1, Math.round((z + half) / gs));   // clamp: chunk size need not divide the mesh step (3-km maps)
          const hgt = g.data[iz * n + ix];
          pos[v * 3] = x; pos[v * 3 + 1] = hgt; pos[v * 3 + 2] = z;
          // normals from the 1 m grid (seamless across chunks)
          const hl = g.data[iz * n + Math.max(0, ix - 1)], hr = g.data[iz * n + Math.min(n - 1, ix + 1)];
          const hd = g.data[Math.max(0, iz - 1) * n + ix], hu = g.data[Math.min(n - 1, iz + 1) * n + ix];
          normal.set(hl - hr, 2 * gs, hd - hu).normalize();
          nor[v * 3] = normal.x; nor[v * 3 + 1] = normal.y; nor[v * 3 + 2] = normal.z;
          const o = (iz * n + ix) * 4;
          spl[v * 4] = splat[o]; spl[v * 4 + 1] = splat[o + 1]; spl[v * 4 + 2] = splat[o + 2]; spl[v * 4 + 3] = splat[o + 3];
          dirt[v] = dirtG[iz * n + ix];
          if (ao) ao[v] = concavity(g, n, ix, iz, hgt);
        }
      }
      if (FV) skirtRing(m).forEach((src, k) => {   // lowered twin of every border vertex
        const t = m * m + k;
        for (const [arr, w] of [[pos, 3], [nor, 3], [spl, 4], [dirt, 1], [scorch, 1], [ao, 1]]) if (arr) for (let c = 0; c < w; c++) arr[t * w + c] = arr[src * w + c];
        pos[t * 3 + 1] -= FV.skirt;
      });
      sharedIdx ||= new THREE.BufferAttribute(new (mv > 65535 ? Uint32Array : Uint16Array)(FV ? withSkirt(m, lodIndices(m, 1)) : lodIndices(m, 1)), 1);   // alternating diagonals, +Y winding; one buffer for all chunks
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('aSplat', new THREE.BufferAttribute(spl, 4));
      geo.setAttribute('aDirt', new THREE.BufferAttribute(dirt, 1));
      geo.setAttribute('aScorch', new THREE.BufferAttribute(scorch, 1));
      if (ao) geo.setAttribute('aAO', new THREE.BufferAttribute(ao, 1));
      geo.setIndex(sharedIdx);
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      group.add(mesh); meshes.push(mesh); chunkM1 = m;
      chunks.push({ geo, x0, z0, m, step, per, pos, nor, scorch, base: null, born: null, active: new Set() });   // base / born: made on the first crater (terrainfx.js)
    }
  }
  ctx.scene.add(group);

  // height + grass mask data texture for the grass blade shader
  const dataTex = new THREE.DataTexture(mask, n, n, THREE.RGFormat, THREE.FloatType);
  dataTex.minFilter = dataTex.magFilter = THREE.NearestFilter;
  dataTex.needsUpdate = true;

  const lod = FV ? createFarTerrain(ctx, { mat, g, splat, dirtG, rich, chunks, meshes, group, m: chunkM1, per, CH }, FV)
    : lodCfg ? createTerrainLod(ctx, chunks, meshes, chunkM1, isHigh(q) ? lodCfg.high : lodCfg.medium) : null;
  return { group, material: mat, uniforms, lod, pathGrid, dataTex, mask, chunks, textures: T, gridStep: gs };
}
