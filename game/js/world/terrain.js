// Terrain: chunked mesh from the height grid with a splat shader (grass / soil / mud / rock / dirt).
import * as THREE from 'three';
import { MAP } from '../config.js';
import { fbm2, smoothstep, clamp } from '../core/noise.js';
import { BASES, TEMPLE, WEST_RUINS, RIVER, FEATURES, riverDist, pathDist } from './layout.js';
import { buildGroundTextures } from './texgen.js';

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
  return { g: (grass / gs) * k, s: (soil / gs) * k, m: mud * (1 - rock), r: rock, d: clamp(dirt * (1 - mud), 0, 1) };
}

function patchMaterial(mat, T, quality, uniforms) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aSplat; attribute float aDirt; attribute float aScorch;
varying float vScorch;
varying vec4 vSplat; varying float vDirt; varying vec3 vWPos; varying vec3 vWN;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vSplat = aSplat; vDirt = aDirt; vScorch = aScorch; vWPos = position; vWN = normal;`);
    const hi = quality.key !== 'low';
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D tGrass, tSoil, tMud, tRock, tDirt, tMacro;
uniform float uWet; uniform vec3 uGrassTint, uRockTint;
varying float vScorch;
varying vec4 vSplat; varying float vDirt; varying vec3 vWPos; varying vec3 vWN;
float gH;
vec4 dual(sampler2D t, vec2 p) {
  vec4 a = texture2D(t, p * 0.27);
  ${hi ? 'vec4 b = texture2D(t, p * 0.043 + vec2(0.37, 0.61)); a.rgb *= (0.55 + 0.9 * b.a); a.a = a.a * 0.65 + b.a * 0.35;' : ''}
  ${quality.key === 'high' ? 'vec4 d = texture2D(t, p * 1.37 + vec2(0.11, 0.73)); a.rgb *= (0.72 + 0.56 * d.a); a.a = a.a * 0.7 + d.a * 0.3;' : ''}
  return a;
}
vec3 bumpN(vec3 sp, vec3 sn, vec2 dh) {
  vec3 sx = normalize(dFdx(sp)), sy = normalize(dFdy(sp));
  vec3 r1 = cross(sy, sn), r2 = cross(sn, sx);
  float det = dot(sx, r1);
  vec3 gr = sign(det) * (dh.x * r1 + dh.y * r2);
  vec3 nn = abs(det) * sn - gr;
  float nl = length(nn);
  return nl > 1e-5 ? nn / nl : sn;
}`)
      .replace('#include <map_fragment>', `
vec2 wp = vWPos.xz;
vec4 cg = dual(tGrass, wp), cs = dual(tSoil, wp + 17.0), cm = dual(tMud, wp * 0.8), cd = dual(tDirt, wp * 1.1);
cg.rgb *= uGrassTint;
vec3 wn = normalize(vWN);
vec4 cr;
{
  vec4 rx = texture2D(tRock, vWPos.zy * 0.27), rz = texture2D(tRock, vWPos.xy * 0.27);
  vec4 ry = ${hi ? 'texture2D(tRock, vWPos.xz * 0.27)' : 'rx'};
  vec3 bw = pow(abs(wn), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
  cr = rx * bw.x + ry * bw.y + rz * bw.z;
  cr.rgb *= uRockTint;
}
float macro = texture2D(tMacro, vWPos.xz * 0.0063).r;
float steep = 1.0 - smoothstep(0.66, 0.86, wn.y);
vec4 W = vec4(vSplat.xyz * (1.0 - steep), vSplat.w + (1.0 - vSplat.w) * steep);
float wd = vDirt * (1.0 - steep);
vec4 hh = vec4(cg.a, cs.a, cm.a, cr.a);
vec4 bw4 = W * (0.15 + hh * hh * 1.6);
float bd = wd * (0.15 + cd.a * cd.a * 1.6) * 1.6;
float tot = bw4.x + bw4.y + bw4.z + bw4.w + bd + 1e-4;
vec3 albedo = (cg.rgb * bw4.x + cs.rgb * bw4.y + cm.rgb * bw4.z + cr.rgb * bw4.w + cd.rgb * bd) / tot;
gH = (cg.a * bw4.x + cs.a * bw4.y + cm.a * bw4.z + cr.a * bw4.w + cd.a * bd) / tot;
albedo *= 0.72 + 0.56 * macro;
albedo *= 1.0 - 0.32 * uWet; // rain-wet ground is darker
float pud = smoothstep(0.5, 0.62, macro + 0.12 * (cs.a - 0.5)) * smoothstep(0.9, 0.97, wn.y) * uWet;
albedo *= 1.0 - 0.4 * pud;
if (vScorch > 0.003) { // blast craters: scorched, dark soil
  float sc = clamp(vScorch * (0.75 + 0.5 * macro) * 1.15, 0.0, 1.0);
  albedo = mix(albedo, vec3(0.045, 0.036, 0.03) + albedo * 0.1, sc * 0.92);
}
diffuseColor.rgb *= albedo * 1.35;
float wet = clamp(W.z + 0.0, 0.0, 1.0);
`)
      .replace('#include <roughnessmap_fragment>', `
float roughnessFactor = mix(0.97, 0.42, clamp(wet * 0.85 + uWet * 0.55, 0.0, 1.0));
roughnessFactor = mix(roughnessFactor, 0.06, pud);
`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  float fade = 1.0 - smoothstep(18.0, 70.0, length(vViewPosition));
  normal = bumpN(-vViewPosition, normal, clamp(vec2(dFdx(gH), dFdy(gH)), vec2(-0.08), vec2(0.08)) * (7.0 * fade));
}
`);
  };
}

export function buildTerrain(ctx) {
  const q = ctx.quality;
  const aniso = Math.min(ctx.renderer.capabilities.getMaxAnisotropy(), q.key === 'high' ? 8 : q.key === 'medium' ? 4 : 2);
  const T = buildGroundTextures(q.key === 'low' ? 256 : 512, aniso);
  const g = ctx.grid, half = g.half, n = g.n;
  const step = q.key === 'high' ? 1 : 2; // 2 m mesh on phones (physics height differs by a few cm)
  const CH = Math.max(1, Math.round(MAP.size / (q.key === 'low' ? 240 : 120))); // chunks per side (fewer draw calls): 240 m chunks on low, 120 m otherwise
  const per = MAP.size / CH; // metres per chunk

  // ---- classification on the full 1 m grid (also feeds grass + vegetation)
  const cls = new Array(n * n);
  const mask = new Float32Array(n * n * 2);
  const pathGrid = new Float32Array(n * n);
  const normal = new THREE.Vector3();
  for (let iz = 0; iz < n; iz++) {
    for (let ix = 0; ix < n; ix++) {
      const x = ix - half, z = iz - half, h = g.data[iz * n + ix];
      ctx.physics.normalAt(x, z, normal);
      const pd = pathDist(x, z);
      pathGrid[iz * n + ix] = pd;
      const c = classify(x, z, h, normal.y, riverDist(x, z), pd);
      cls[iz * n + ix] = c;
      const m = Math.max(0, c.g * (1 - c.d * 1.2)) * (h > MAP.waterLevel + 0.35 ? 1 : 0) * smoothstep(0.84, 0.93, normal.y);
      mask[(iz * n + ix) * 2] = h;
      mask[(iz * n + ix) * 2 + 1] = Math.min(1, m * 1.2 + (c.s * 0.25) * (1 - c.d));
    }
  }

  const uniforms = {
    tGrass: { value: T.grass }, tSoil: { value: T.soil }, tMud: { value: T.mud },
    tRock: { value: T.rock }, tDirt: { value: T.dirt }, tMacro: { value: T.macro }, uWet: { value: 0 },
    uGrassTint: { value: new THREE.Vector3(...(FEATURES.grassTint || [1, 1, 1])) },
    uRockTint: { value: new THREE.Vector3(...(FEATURES.rockTint || [1, 1, 1])) },   // map hook: sandstone instead of dark jungle rock   // map hook: dry steppe grass (Gebirge) instead of jungle green
  };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  patchMaterial(mat, T, q, uniforms);

  const group = new THREE.Group();
  group.name = 'terrain';
  const chunks = [];
  for (let cz = 0; cz < CH; cz++) {
    for (let cx = 0; cx < CH; cx++) {
      const x0 = -half + cx * per, z0 = -half + cz * per;
      const m = Math.round(per / step) + 1;
      const pos = new Float32Array(m * m * 3), nor = new Float32Array(m * m * 3);
      const spl = new Float32Array(m * m * 4), dirt = new Float32Array(m * m), scorch = new Float32Array(m * m);
      let v = 0;
      for (let j = 0; j < m; j++) {
        for (let i = 0; i < m; i++, v++) {
          const x = x0 + i * step, z = z0 + j * step;
          const ix = Math.round(x + half), iz = Math.round(z + half);
          const hgt = g.data[iz * n + ix];
          pos[v * 3] = x; pos[v * 3 + 1] = hgt; pos[v * 3 + 2] = z;
          // normals from the 1 m grid (seamless across chunks)
          const hl = g.data[iz * n + Math.max(0, ix - 1)], hr = g.data[iz * n + Math.min(n - 1, ix + 1)];
          const hd = g.data[Math.max(0, iz - 1) * n + ix], hu = g.data[Math.min(n - 1, iz + 1) * n + ix];
          normal.set(hl - hr, 2, hd - hu).normalize();
          nor[v * 3] = normal.x; nor[v * 3 + 1] = normal.y; nor[v * 3 + 2] = normal.z;
          const c = cls[iz * n + ix];
          spl[v * 4] = c.g; spl[v * 4 + 1] = c.s; spl[v * 4 + 2] = c.m; spl[v * 4 + 3] = c.r;
          dirt[v] = c.d;
        }
      }
      const idx = new (m * m > 65535 ? Uint32Array : Uint16Array)((m - 1) * (m - 1) * 6);
      let t = 0;
      for (let j = 0; j < m - 1; j++) {
        for (let i = 0; i < m - 1; i++) {
          const a = j * m + i, b = a + 1, c = a + m, d = c + 1;
          // alternate the diagonal to avoid directional artefacts; winding gives +Y normals
          if ((i + j) % 2) { idx[t++] = a; idx[t++] = c; idx[t++] = b; idx[t++] = b; idx[t++] = c; idx[t++] = d; }
          else { idx[t++] = a; idx[t++] = c; idx[t++] = d; idx[t++] = a; idx[t++] = d; idx[t++] = b; }
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('aSplat', new THREE.BufferAttribute(spl, 4));
      geo.setAttribute('aDirt', new THREE.BufferAttribute(dirt, 1));
      geo.setAttribute('aScorch', new THREE.BufferAttribute(scorch, 1));
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      group.add(mesh);
      chunks.push({ geo, x0, z0, m, step, per, pos, nor, scorch, base: new Float32Array(m * m), born: new Float32Array(m * m), active: new Set() });
    }
  }
  ctx.scene.add(group);

  // height + grass mask data texture for the grass blade shader
  const dataTex = new THREE.DataTexture(mask, n, n, THREE.RGFormat, THREE.FloatType);
  dataTex.minFilter = dataTex.magFilter = THREE.NearestFilter;
  dataTex.needsUpdate = true;

  return { group, material: mat, uniforms, cls, pathGrid, dataTex, mask, chunks, textures: T };
}
