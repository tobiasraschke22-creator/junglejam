// Materials for baked vegetation (wind sway, cut-out leaves) and the near-camera grass blades.
import * as THREE from 'three';
import { MAP } from '../config.js';
import { FX, BEND_GLSL } from '../render/fxuniforms.js';
import { FEATURES } from './layout.js';

export function makeVegMaterial(atlas, quality, uTime) {
  const m = new THREE.MeshLambertMaterial({
    map: atlas, vertexColors: true, side: THREE.DoubleSide,
    alphaTest: 0.5, alphaToCoverage: !!quality.antialias,
  });
  const bend = quality.key !== 'low';   // medium / high: low plants lean away from people and vehicles
  if (bend) m.customProgramCacheKey = () => 'js-veg-bend';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    if (bend) sh.uniforms.uWalk = FX.walk;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSway; uniform float uTime;' + (bend ? BEND_GLSL : ''))
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  float ph = position.x * 0.21 + position.z * 0.17;
  float gust = 0.6 + 0.8 * (sin(uTime * 0.6 + position.x * 0.04 + position.z * 0.03) * 0.5 + 0.5);
  float w1 = sin(uTime * 1.9 + ph), w2 = sin(uTime * 3.3 + ph * 1.7 + 1.3);
  transformed.x += (w1 * 0.6 + w2 * 0.4) * aSway * gust;
  transformed.z += (cos(uTime * 1.6 + ph * 1.3) * 0.7 + w2 * 0.3) * aSway * gust;
${bend ? `  if (aSway > 0.0) { vec2 jb = jsBend(position, min(aSway * 4.0, 1.0)); transformed.x += jb.x; transformed.z += jb.y; }` : ''}
}`);
    // soft light bleeding through leaves + ambient bounce so shadowed foliage stays green
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(0.10, 0.15, 0.05);');
  };
  return m;
}

/**
 * Grass blades around the camera: one InstancedBufferGeometry whose instances wrap around the
 * camera in a toroidal grid. Height and density come from a float data texture (height, mask).
 */
export function makeGrass(count, quality, terrain, uTime) {
  const R = quality.key === 'high' ? 30 : 24;
  count = Math.floor(count * (quality.key === 'high' ? 0.45 : 0.55)); // side of the wrapped square, metres
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -0.7, 0.5, 0, 0.7, 0.5, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  const inst = new Float32Array(count * 4), v = new Float32Array(count);
  let s = 12345;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < count; i++) { inst[i * 4] = rnd(); inst[i * 4 + 1] = rnd(); inst[i * 4 + 2] = rnd() * 6.283; inst[i * 4 + 3] = rnd(); v[i] = rnd(); }
  g.setAttribute('aInst', new THREE.InstancedBufferAttribute(inst, 4));
  g.setAttribute('aVar', new THREE.InstancedBufferAttribute(v, 1));
  g.instanceCount = count;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);

  const uniforms = {
    uTime, uCam: { value: new THREE.Vector3() }, uR: { value: R },
    tH: { value: terrain.dataTex }, uHalf: { value: MAP.size / 2 }, uN: { value: MAP.size + 1 },
    uWalk: FX.walk,
    uGT: { value: new THREE.Vector3(...(FEATURES.grassTint || [1, 1, 1])) },   // map hook: dry steppe colour (Gebirge)
  };
  const bend = quality.key !== 'low';
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, color: 0xffffff });
  if (bend) mat.customProgramCacheKey = () => 'js-grass-bend';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aInst; attribute float aVar;
uniform float uTime, uR, uHalf, uN; uniform vec3 uCam, uGT; uniform highp sampler2D tH;
varying vec3 vGC;${bend ? BEND_GLSL : ''}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', `
vec2 o = aInst.xy * uR;
vec2 base = floor((uCam.xz - o) / uR + 0.5) * uR + o;
float dist = length(base - uCam.xz);
float fade = 1.0 - smoothstep(uR * 0.30, uR * 0.47, dist);
vec2 gp = clamp(base + uHalf, vec2(0.0), vec2(uN - 2.0));
ivec2 i0 = ivec2(floor(gp)); vec2 f = fract(gp);
vec2 a00 = texelFetch(tH, i0, 0).rg, a10 = texelFetch(tH, i0 + ivec2(1, 0), 0).rg;
vec2 a01 = texelFetch(tH, i0 + ivec2(0, 1), 0).rg, a11 = texelFetch(tH, i0 + ivec2(1, 1), 0).rg;
vec2 hm = mix(mix(a00, a10, f.x), mix(a01, a11, f.x), f.y);
float hh = (0.32 + 0.5 * aInst.w) * fade * smoothstep(0.12, 0.5, hm.y + (aVar - 0.5) * 0.3);
float ca = cos(aInst.z), sa = sin(aInst.z);
float y = position.y;
float sway = (sin(uTime * 2.1 + base.x * 0.45 + base.y * 0.37) * 0.6 + sin(uTime * 3.4 + base.y * 0.8) * 0.4) * 0.09 * y * y;
vec3 transformed = vec3(base.x + ca * position.x * 0.05 * (1.0 - y * 0.55) + sa * (y * y * 0.16 * aVar + sway),
                        hm.x + y * hh - 0.03,
                        base.y - sa * position.x * 0.05 * (1.0 - y * 0.55) + ca * (y * y * 0.16 * aVar + sway));
${bend ? `vec2 jb = jsBend(vec3(base.x, hm.x, base.y), y * y * 1.3 + y * 0.4);
transformed.x += jb.x; transformed.z += jb.y; transformed.y -= length(jb) * 0.35;` : ''}
vGC = mix(vec3(0.025, 0.05, 0.012), mix(vec3(0.07, 0.14, 0.025), vec3(0.13, 0.20, 0.04), aVar), y) * (0.75 + 0.5 * fract(aInst.w * 7.0)) * uGT;
`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGC;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vGC;')
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.name = 'grass';
  return { mesh, uniforms, R };
}
