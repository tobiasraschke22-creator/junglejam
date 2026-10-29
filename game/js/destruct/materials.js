// Shared materials. All pools use a handful of MeshStandardMaterials; boxes/cylinders get
// world-scale UVs in the vertex shader so scaled instances never stretch their textures.
import * as THREE from 'three';
import { createTextures } from './textures.js';

const BOX_UV = `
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

function patch(mat, chunk, tile) {
  mat.customProgramCacheKey = () => 'js-uv-' + (chunk === BOX_UV ? 'box' : 'cyl') + tile;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float jsSeed;\n#define JS_TILE ${tile.toFixed(3)}`)
      .replace('#include <uv_vertex>', chunk);
  };
  return mat;
}

export function createMaterials(ctx) {
  const aniso = Math.min(4, ctx.renderer.capabilities.getMaxAnisotropy?.() || 1);
  const t = createTextures(aniso);
  const bump = ctx.quality?.key !== 'low';
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, ...o });
  const withBump = (map, scale) => (bump ? { bumpMap: map, bumpScale: scale } : {});
  return {
    tex: t,
    wood: patch(std({ map: t.wood, roughness: 0.86, ...withBump(t.wood, 1.6) }), BOX_UV, 1.0),
    stone: patch(std({ map: t.stone, roughness: 0.95, ...withBump(t.stone, 2.2) }), BOX_UV, 0.8),
    thatch: patch(std({ map: t.thatch, roughness: 1.0, ...withBump(t.thatch, 2.0) }), BOX_UV, 0.7),
    bamboo: patch(std({ map: t.bamboo, roughness: 0.55, ...withBump(t.bamboo, 0.8) }), CYL_UV, 1.0),
    trunk: patch(std({ map: t.bark, roughness: 0.95, ...withBump(t.bark, 2.5) }), CYL_UV, 0.7),
    crate: std({ map: t.crate, roughness: 0.88, ...withBump(t.crate, 1.4) }),
    sandbag: std({ map: t.sandbag, roughness: 1.0, ...withBump(t.sandbag, 1.2) }),
    barrel: std({ map: t.barrel, roughness: 0.5, metalness: 0.45, ...withBump(t.barrel, 1.0) }),
    foliage: std({ map: t.leaf, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.8, color: 0xf0ffe0, emissive: 0x153b0c, emissiveIntensity: 0.6 }),
  };
}
