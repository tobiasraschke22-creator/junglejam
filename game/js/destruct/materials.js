// Shared materials. All pools use a handful of MeshStandardMaterials; boxes/cylinders get
// world-scale UVs in the vertex shader so scaled instances never stretch their textures.
import * as THREE from 'three';
import { createTextures } from './textures.js';
import { adobeTexture } from './adobe-mat.js';
import { buildLeafAtlas, buildBarkTexture } from '../world/leafatlas.js';
import { lumaRough } from './rough.js';
import { addWear } from './mat-wear.js';
import { getWorldEnv, applyWorldEnv } from '../render/envmap.js';
import { MAP_ID } from '../world/layout.js';

export const BOX_UV = `
#include <uv_vertex>
{
  vec3 jsS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vec3 jsP = position * jsS;
  vec3 jsA = abs(normal);
  vec2 jsUv; vec2 jsSz;
  if (jsA.x > 0.5) { jsUv = jsP.zy; jsSz = jsS.zy; }
  else if (jsA.y > 0.5) { jsUv = jsP.xz; jsSz = jsS.xz; }
  else { jsUv = jsP.xy; jsSz = jsS.xy; }
  if (jsSz.y > jsSz.x * 1.05) jsUv = jsUv.yx;
  jsUv = jsUv * JS_TILE + vec2(fract(jsSeed * 13.37), fract(jsSeed * 7.77));
  #ifdef USE_MAP
    vMapUv = jsUv;
  #endif
  #ifdef USE_BUMPMAP
    vBumpMapUv = jsUv;
  #endif
}`;

/** Same without the turn along the longer side: masonry courses always run level. */
export const WALL_UV = BOX_UV.replace('if (jsSz.y > jsSz.x * 1.05) jsUv = jsUv.yx;', '');

const CYL_UV = `
#include <uv_vertex>
{
  float jsLen = length(instanceMatrix[1].xyz);
  vec2 jsUv = vec2(uv.x + fract(jsSeed * 13.37), uv.y * jsLen * JS_TILE + fract(jsSeed * 7.77));
  #ifdef USE_MAP
    vMapUv = jsUv;
  #endif
  #ifdef USE_BUMPMAP
    vBumpMapUv = jsUv;
  #endif
}`;

const BARK_UV = `
#include <uv_vertex>
{
  float jsLen = length(instanceMatrix[1].xyz);
  float jsC = max(1.0, floor(3.14159 * length(instanceMatrix[0].xyz) / 1.6 + 0.5));
  vec2 jsUv = vec2(uv.x * jsC + fract(jsSeed * 13.37), uv.y * jsLen / 1.6 + fract(jsSeed * 7.77));
  #ifdef USE_MAP
    vMapUv = jsUv;
  #endif
}`;

export function patch(mat, chunk, tile) {
  mat.customProgramCacheKey = () => 'js-uv-' + (chunk === BOX_UV ? 'box' : chunk === WALL_UV ? 'wall' : chunk === BARK_UV ? 'bark' : 'cyl') + tile;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float jsSeed;\n#define JS_TILE ${tile.toFixed(3)}`)
      .replace('#include <uv_vertex>', chunk);
  };
  return mat;
}

/** Palm foliage: same look and wind as the world vegetation (Lambert, atlas leaf, sway), instanced. */
function foliageMaterial(ctx, aniso, uTime) {
  const atlas = buildLeafAtlas(512, aniso);
  const m = new THREE.MeshLambertMaterial({
    map: atlas, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: !!ctx.quality?.antialias,
  });
  m.customProgramCacheKey = () => 'js-foliage';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSway; uniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  vec3 ip = instanceMatrix[3].xyz;
  float ph = (position.x + ip.x) * 0.21 + (position.z + ip.z) * 0.17;
  float gust = 0.6 + 0.8 * (sin(uTime * 0.6 + ip.x * 0.04 + ip.z * 0.03) * 0.5 + 0.5);
  float w1 = sin(uTime * 1.9 + ph), w2 = sin(uTime * 3.3 + ph * 1.7 + 1.3);
  transformed.x += (w1 * 0.6 + w2 * 0.4) * aSway * gust;
  transformed.z += (cos(uTime * 1.6 + ph * 1.3) * 0.7 + w2 * 0.3) * aSway * gust;
}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(0.10, 0.15, 0.05);');
  };
  return m;
}

export function createMaterials(ctx) {
  const aniso = Math.min(4, ctx.renderer.capabilities.getMaxAnisotropy?.() || 1);
  const bump = ctx.quality?.key !== 'low';
  const t = createTextures(aniso, bump);                     // medium/high: knotty boards, lichen sandstone, spalled concrete
  const uTime = { value: 0 };
  const barkTex = buildBarkTexture(ctx.quality?.key === 'low' ? 256 : 512, aniso);
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, ...o });
  const withBump = (map, scale) => (bump ? { bumpMap: map, bumpScale: scale } : {});
  const lr = (m, lo, hi) => (bump ? lumaRough(m, lo, hi) : m); // medium/high only
  const M = {
    tex: t, uTime,
    wood: patch(std({ map: t.wood, roughness: 0.86, ...withBump(t.wood, 1.6) }), BOX_UV, 1.0),
    stone: patch(std({ map: t.stone, roughness: 0.95, ...withBump(t.stone, 2.2) }), BOX_UV, 0.8),
    concrete: patch(std({ map: t.concrete, roughness: 0.97, ...withBump(t.concrete, 1.6) }), BOX_UV, 0.9),
    adobe: patch(std({ map: adobeTexture(aniso), roughness: 0.98, ...withBump(t.concrete, 1.2) }), BOX_UV, 0.9),
    drum: patch(std({ map: t.stone, roughness: 0.95, ...withBump(t.stone, 2.2) }), CYL_UV, 0.8),
    thatch: patch(std({ map: t.thatch, roughness: 1.0, ...withBump(t.thatch, 2.0) }), BOX_UV, 0.7),
    bamboo: patch(std({ map: t.bamboo, roughness: 0.55, ...withBump(t.bamboo, 0.8) }), CYL_UV, 1.0),
    trunk: patch(new THREE.MeshLambertMaterial({ map: barkTex, emissive: 0x2a2118 }), BARK_UV, 1.0),
    crate: std({ map: t.crate, roughness: 0.88, ...withBump(t.crate, 1.4) }),
    sandbag: std({ map: t.sandbag, roughness: 1.0, ...withBump(t.sandbag, 1.2) }),
    tank: std({ map: t.tank, roughness: 0.45, metalness: 0.3, ...withBump(t.tank, 0.8) }),
    barrel: std({ map: t.barrel, roughness: 0.5, metalness: 0.45, ...withBump(t.barrel, 1.0) }),
    foliage: foliageMaterial(ctx, aniso, uTime),
  };
  for (const k of ['wood', 'stone', 'concrete', 'adobe', 'drum', 'thatch', 'crate', 'sandbag']) lr(M[k]);
  lr(M.tank, 0.7, 1.15); lr(M.barrel, 0.6, 1.2); lr(M.bamboo, 0.85, 1.05);
  if (bump) for (const [k, kind] of [['wood', 'wood'], ['stone', 'stone'], ['adobe', 'stone'], ['concrete', 'concrete']]) addWear(M[k], kind);   // chipped edges + patina (box pools only)
  if (bump) addWear(M.crate, 'wood', { chamfer: 0.035 });   // crates: rounded silhouette (chamferBox pool geometry, index.js) instead of the fragment bevel
  if (bump) { // medium/high: glossy materials reflect a small tinted sky probe (no extra draw call or pass)
    const sd = ctx.render?.sun ? ctx.render.sun.position.clone().normalize() : new THREE.Vector3(0.8, 0.58, -0.18).normalize();
    const tod = ['dusk', 'night'].includes(ctx.settings?.timeOfDay) ? ctx.settings.timeOfDay : 'day';
    M.env = getWorldEnv(ctx.renderer, MAP_ID, tod, sd);
    applyWorldEnv(M.env, [[M.tank, 0.8], [M.barrel, 0.8], [M.bamboo, 0.3]]);
  }
  return M;
}
