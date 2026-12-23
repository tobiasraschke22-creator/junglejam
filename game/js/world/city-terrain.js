// Berlin ground mesh: same chunk records as the jungle terrain (crater updates keep working), but shaded from the
// painted control maps: asphalt / cobbles / footway slabs / earth + road markings, wet in rain, scorched by blasts.
import * as THREE from 'three';
import { isHigh } from './qtier.js';
import { MAP } from '../config.js';
import { buildCityTiles, paintCityMaps } from './city-tex.js';
import { FX } from '../render/fxuniforms.js';
import { getWorldEnv } from '../render/envmap.js';
import { MAP_ID, CITY } from './layout.js';

export function buildCityTerrain(ctx) {
  const q = ctx.quality;
  const aniso = Math.min(ctx.renderer.capabilities.getMaxAnisotropy(), isHigh(q) ? 8 : 4);
  const T = buildCityTiles(q.key === 'low' ? 256 : 512, aniso);
  const maps = paintCityMaps(q.key === 'low' ? 1024 : 2048, aniso);
  const g = ctx.grid, half = g.half, n = g.n;
  const step = q.key === 'low' ? 2 : 1;
  const CH = q.key === 'low' ? 1 : 2, per = MAP.size / CH;
  const uniforms = {
    tAsph: { value: T.asphalt }, tCob: { value: T.cobble }, tPav: { value: T.paver }, tDirt: { value: T.dirt },
    tCtrl: { value: maps.ctrl }, tMark: { value: maps.mark }, uWet: FX.uWet, uDirtTint: { value: new THREE.Vector3(...CITY.dirtTint) }, uSnow: { value: CITY.snow || 0 }, uHalf: { value: MAP.size / 2 }, uSize: { value: MAP.size },
  };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  FX.uWet.value = 0;                                  // shared with weather.js: rain wetness 0..1 (also read by the rain shaders)
  // medium / high, not forced clear: wet asphalt mirrors the sky probe (puddles sharper than the road); intensity follows the wetness
  const tod = ['dusk', 'night'].includes(ctx.settings?.timeOfDay) ? ctx.settings.timeOfDay : 'day';
  const env = q.key !== 'low' && ctx.settings?.weather !== 'clear' ? getWorldEnv(ctx.renderer, MAP_ID, tod, ctx.render.sun.position.clone().normalize()) : null;
  if (env) { mat.envMap = env.map; mat.envMapIntensity = 0; mat.defines.WETENV = 1; }
  const RICH = q.key !== 'low';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aScorch;\nvarying float vScorch; varying vec3 vWPos; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvScorch = aScorch; vWPos = position; vWN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D tAsph, tCob, tPav, tDirt, tCtrl, tMark;
uniform float uWet, uHalf, uSize, uSnow;
uniform vec3 uDirtTint;
varying float vScorch; varying vec3 vWPos; varying vec3 vWN;
float gH;
float cH(vec2 p) { return fract(sin(dot(floor(p), vec2(127.1, 311.7))) * 43758.5453); }
float cN(vec2 p) { vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 i = floor(p); return mix(mix(cH(i), cH(i + vec2(1.0, 0.0)), f.x), mix(cH(i + vec2(0.0, 1.0)), cH(i + vec2(1.0, 1.0)), f.x), f.y); }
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
vec2 cuv = (wp + uHalf) / uSize;
vec3 cw = texture2D(tCtrl, cuv).rgb, mk = texture2D(tMark, cuv).rgb;
vec3 a0 = texture2D(tAsph, wp * 0.22).rgb, a1 = texture2D(tAsph, ${RICH ? 'vec2(0.8 * wp.x + 0.6 * wp.y, 0.8 * wp.y - 0.6 * wp.x)' : 'wp'} * 0.031 + 0.3).rgb;
vec3 cb = texture2D(tCob, wp * 0.62).rgb, pv = texture2D(tPav, wp * 0.5).rgb, dt = texture2D(tDirt, wp * 0.3).rgb * uDirtTint;
vec3 asph = a0 * (0.75 + 0.5 * a1.r);
float ws = cw.r + cw.g + cw.b + 1e-3;
vec3 alb = (asph * cw.r + cb * cw.g + pv * cw.b) / ws;
alb = mix(alb, dt, mk.b);
${RICH ? `{ // graphics upgrade (medium+): kerb gutter dirt + dust drift, moss in cobble joints, lived-in patches, sun-bleached slabs
  float ws0 = ws;
  vec2 o = vec2(0.45) / uSize;
  vec3 cE = texture2D(tCtrl, cuv + vec2(o.x, 0.0)).rgb + texture2D(tCtrl, cuv - vec2(o.x, 0.0)).rgb + texture2D(tCtrl, cuv + vec2(0.0, o.x)).rgb + texture2D(tCtrl, cuv - vec2(0.0, o.x)).rgb;
  float edge = clamp(abs(cE.r * 0.25 - cw.r / ws0) * 2.2 + abs(cE.g * 0.25 - cw.g / ws0) * 1.4, 0.0, 1.0) * (1.0 - mk.b);
  float grime = cN(wp * 1.9) * 0.6 + cN(wp * 5.3) * 0.4;
  alb *= 1.0 - edge * (0.28 + 0.2 * grime);
  alb = mix(alb, vec3(0.34, 0.30, 0.24), edge * 0.18 * smoothstep(0.45, 0.8, grime));
  float jt = (cw.g / ws0) * (1.0 - smoothstep(0.1, 0.24, dot(cb, vec3(0.33))));
  alb = mix(alb, vec3(0.13, 0.19, 0.07) * (0.7 + 0.6 * cN(wp * 3.1)), jt * 0.5 * smoothstep(0.35, 0.7, cN(wp * 0.35 + 2.0)) * (1.0 - uSnow));
  float lp = cN(wp * 0.09 + 7.0);
  alb *= mix(vec3(1.0), vec3(1.05, 1.02, 0.94), smoothstep(0.45, 0.75, lp) * (cw.b / ws0 + cw.g / ws0) * 0.8);
  alb *= 1.0 - 0.1 * smoothstep(0.55, 0.8, cN(wp * 0.27 - 3.0)) * (cw.r / ws0);
}` : ''}
float lumH = dot(alb, vec3(0.33));
gH = lumH;
alb = mix(alb, vec3(0.78, 0.78, 0.74), mk.r * 0.85);
alb = mix(alb, vec3(0.82, 0.66, 0.1), mk.g * 0.9);
float macro = texture2D(tAsph, wp * 0.0071).r;
alb *= 0.8 + 0.5 * macro;
if (uSnow > 0.0) {                                                    // winter: snow on everything, thinner on the (ploughed) asphalt, broken up by noise
  float sn = cN(wp * 0.7) * 0.5 + cN(wp * 2.3 + 5.0) * 0.3 + cN(wp * 0.11) * 0.2;
  float cover = uSnow * mix(0.97, 0.55, cw.r / ws * (1.0 - mk.b)) * smoothstep(0.12, 0.45, sn + 0.35 - 0.2 * mk.r);
  alb = mix(alb, vec3(0.56, 0.58, 0.62) * (0.9 + 0.2 * sn), clamp(cover, 0.0, 1.0));
}
alb *= 1.0 - 0.3 * uWet;
float gPud = 0.0;
#ifdef WETENV
{
  float pn = cN(wp * 0.21) * 0.6 + cN(wp * 0.57 + 9.0) * 0.4;
  gPud = smoothstep(0.55, 0.68, pn) * cw.r / ws;                       // puddle patches on asphalt
  float oil = smoothstep(0.7, 0.8, cN(wp * 0.33 + 4.0)) * cw.r / ws;    // dark oil stains where cars stood
  alb *= 1.0 - 0.35 * oil - 0.3 * gPud * uWet;
  gPud = max(gPud * uWet, oil * 0.3);
}
#endif
if (vScorch > 0.003) {
  float sc = clamp(vScorch * 1.15, 0.0, 1.0);
  alb = mix(alb, vec3(0.03) + alb * 0.12, sc * 0.9);
}
diffuseColor.rgb *= alb * vec3(${(CITY.groundTint || [1, 1, 1]).map((v) => (v * 1.5).toFixed(3)).join()});
`)
      .replace('#include <roughnessmap_fragment>', `
float roughnessFactor = mix(0.95, 0.38, clamp(uWet * 0.8 + cw.r * uWet * 0.2, 0.0, 1.0));
${RICH ? 'roughnessFactor = clamp(roughnessFactor + (macro - 0.5) * 0.22 * (1.0 - uWet) - 0.08 * smoothstep(0.7, 0.95, cN(wp * 0.6)) * cw.r / ws, 0.05, 1.0);' : ''}
#ifdef WETENV
roughnessFactor = mix(roughnessFactor, 0.07, smoothstep(0.1, 0.5, gPud));
#endif
`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  float fade = 1.0 - smoothstep(14.0, 55.0, length(vViewPosition));
  normal = bumpN(-vViewPosition, normal, clamp(vec2(dFdx(gH), dFdy(gH)), vec2(-0.1), vec2(0.1)) * (6.0 * fade));
}
`);
  };

  const group = new THREE.Group();
  group.name = 'terrain';
  const chunks = [];
  const normal = new THREE.Vector3();
  for (let cz = 0; cz < CH; cz++) {
    for (let cx = 0; cx < CH; cx++) {
      const x0 = -half + cx * per, z0 = -half + cz * per;
      const m = Math.round(per / step) + 1;
      const pos = new Float32Array(m * m * 3), nor = new Float32Array(m * m * 3), scorch = new Float32Array(m * m);
      let v = 0;
      for (let j = 0; j < m; j++) {
        for (let i = 0; i < m; i++, v++) {
          const x = x0 + i * step, z = z0 + j * step;
          const ix = Math.round(x + half), iz = Math.round(z + half);
          pos[v * 3] = x; pos[v * 3 + 1] = g.data[iz * n + ix]; pos[v * 3 + 2] = z;
          const hl = g.data[iz * n + Math.max(0, ix - 1)], hr = g.data[iz * n + Math.min(n - 1, ix + 1)];
          const hd = g.data[Math.max(0, iz - 1) * n + ix], hu = g.data[Math.min(n - 1, iz + 1) * n + ix];
          normal.set(hl - hr, 2, hd - hu).normalize();
          nor[v * 3] = normal.x; nor[v * 3 + 1] = normal.y; nor[v * 3 + 2] = normal.z;
        }
      }
      const idx = new (m * m > 65535 ? Uint32Array : Uint16Array)((m - 1) * (m - 1) * 6);
      let t = 0;
      for (let j = 0; j < m - 1; j++) {
        for (let i = 0; i < m - 1; i++) {
          const a = j * m + i, b = a + 1, c = a + m, d = c + 1;
          if ((i + j) % 2) { idx[t++] = a; idx[t++] = c; idx[t++] = b; idx[t++] = b; idx[t++] = c; idx[t++] = d; }
          else { idx[t++] = a; idx[t++] = c; idx[t++] = d; idx[t++] = a; idx[t++] = d; idx[t++] = b; }
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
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
  // terrainFx writes a grass mask: keep a harmless dummy
  const mask = new Float32Array(n * n * 2);
  const dataTex = new THREE.DataTexture(new Float32Array(2), 1, 1, THREE.RGFormat, THREE.FloatType);
  return { group, material: mat, uniforms, chunks, mask, dataTex, textures: T, setWetEnv(k) { if (env) mat.envMapIntensity = env.k * 1.6 * k; } };
}
