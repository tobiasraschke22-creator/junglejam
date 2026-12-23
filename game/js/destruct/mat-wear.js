// Edge wear + weathering for the instanced BOX pools (medium/high only, no extra texture fetch, no draw call).
// The vertex shader hands the fragment shader the scaled local position and the half extents of the box, so the fragment knows
// its exact distance to the nearest edge of the face: chipped / rounded corners that catch light, on every wall block, board,
// slab and (because debris reuses the pools) on every freshly broken piece. World-position noise adds large-scale patina.
//   kind: 'wood' | 'stone' | 'concrete' | 'plaster' | 'brick' | 'metal'
import { BEVEL_FRAG, CHAMFER_VERT } from './mat-bevel.js';
const VARY = 'varying vec3 jwP; varying vec3 jwH; varying vec3 jwN; varying vec3 jwW; varying vec3 jwA;';

// Risse nach Schaden (jwD 0..1): erst feine Linien, dann breite Spalten und abgeplatzte Stellen. Heile Stücke überspringen das ganz.
const CRACK_KINDS = ['stone', 'concrete', 'plaster', 'brick'];
const CRACK_FN = `
varying float jwD;
// Abstand zur nächsten Bruchkante eines unregelmäßigen Scherbenmusters
float jwShard(vec2 p) {
  vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)), h = i + g;
    vec2 o = g + fract(sin(vec2(dot(h, vec2(127.1, 311.7)), dot(h, vec2(269.5, 183.3)))) * 43758.5453) - f;
    float d = length(o);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return b - a;
}`;
const CRACKS = `
    if (jwD > 0.12) {
      vec2 q = jwN.x > 0.5 ? jwP.zy : jwN.y > 0.5 ? jwP.xz : jwP.xy;
      q += (vec2(jwn(jwP * 9.0), jwn(jwP * 9.0 + 5.0)) - 0.5) * 0.14;
      float part = jwn(jwP * 1.7 + 4.0);                                             // Risse laufen aus, statt alles zu überziehen
      float cr = (1.0 - smoothstep(0.012, 0.03 + 0.04 * jwD, jwShard(q * 1.5))) * smoothstep(1.0 - jwD * 1.5, 1.15 - jwD * 1.5, part + 0.25);
      if (jwD > 0.4) cr = max(cr, (1.0 - smoothstep(0.02, 0.07, jwShard(q * 4.3 + 7.0))) * smoothstep(1.25 - jwD, 1.35 - jwD, part + 0.15) * 0.8);
      float sp = smoothstep(0.84 - 0.3 * jwD, 0.87 - 0.3 * jwD, jwn(jwP * 4.4 + 11.0)) * smoothstep(0.35, 0.6, jwD);
      c = mix(c, c * (0.6 + 0.35 * jwn(jwP * 23.0)), sp);
      c *= 1.0 - 0.72 * cr;
    }`;

const vert = (chamfer) => `#include <begin_vertex>
#ifdef USE_INSTANCING
  {
    vec3 jwS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
    ${chamfer ? CHAMFER_VERT : ''}
    jwP = position * jwS; jwH = 0.5 * jwS; jwN = abs(normal);
    jwW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
    jwA = normalize(mat3(modelMatrix) * (mat3(instanceMatrix) * normal));
  }
#else
  jwP = vec3(0.0); jwH = vec3(1.0); jwN = vec3(0.0, 0.0, 1.0); jwW = vec3(0.0); jwA = vec3(0.0, 1.0, 0.0);
#endif`;

const NOISE = `
${VARY}
float jwK = 0.0;
float jwh(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float jwn(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(jwh(i), jwh(i + vec3(1.0, 0.0, 0.0)), f.x), mix(jwh(i + vec3(0.0, 1.0, 0.0)), jwh(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(jwh(i + vec3(0.0, 0.0, 1.0)), jwh(i + vec3(1.0, 0.0, 1.0)), f.x), mix(jwh(i + vec3(0.0, 1.0, 1.0)), jwh(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}
// 0..1 wear mask: 1 on the very edge of the face, ragged, narrower on thin parts
float jwEdge(out float chip) {
  vec3 dd = jwH - abs(jwP) + 100.0 * jwN;
  float e = min(dd.x, min(dd.y, dd.z));
  float mh = min(jwH.x, min(jwH.y, jwH.z));
  float ww = clamp(mh * 1.2, 0.012, WEAR_W);
  float n1 = jwn(jwW * 9.0), n2 = jwn(jwW * 29.0);
  chip = step(0.62, n2);
  return 1.0 - smoothstep(0.0, ww * (0.4 + 1.2 * n1), e);
}`;

// per kind: colour recipe, runs with c (diffuse rgb after tint), k = edge mask, ch = chip, m = macro noise, up = world normal y
const KIND = {
  stone: `c = mix(c, c * 1.3 + 0.03, k * 0.6); c = mix(c, c * 0.68, k * ch * 0.7);
    c = mix(c, c * vec3(1.06, 1.03, 0.97) + 0.02, smoothstep(0.7, 1.0, up) * 0.22);`,
  concrete: `c = mix(c, c * 1.32 + 0.035, k * 0.55); c = mix(c, c * 0.66, k * ch * 0.75);
    c = mix(c, c * vec3(1.05, 1.04, 1.0) + 0.015, smoothstep(0.7, 1.0, up) * 0.2); c *= 1.0 - 0.12 * smoothstep(-0.6, -1.0, up);`,
  plaster: `c = mix(c, c * 1.18 + 0.03, k * 0.5); c = mix(c * vec3(1.0), vec3(0.58, 0.42, 0.36) * dot(c, vec3(0.45)), k * ch * 0.55);   // chipped render shows brick
    vec3 pc = floor(vec3(jwW.x + jwW.z, jwW.y, 0.0) * vec3(0.6, 0.5, 1.0)); float pr = step(0.93, jwh(pc));
    c *= mix(1.0, 0.9 + 0.2 * jwh(pc + 3.1), pr);                              // repainted / patched rectangles`,
  brick: `c = mix(c, c * 1.25 + 0.03, k * 0.5); c = mix(c, c * 0.7, k * ch * 0.6);
    c = mix(c, c * vec3(0.9, 0.9, 1.1), smoothstep(0.55, 0.9, jwn(jwW * vec3(0.9, 0.35, 0.9))) * 0.18 * (1.0 - smoothstep(0.0, 3.0, jwW.y)));`,
  wood: `c = mix(c, vec3(c.r * 1.2 + 0.03, c.g * 1.12 + 0.02, c.b * 1.0), k * 0.55); c = mix(c, c * 0.6, k * ch * 0.35);
    float sv = (smoothstep(0.55, 0.85, jwn(jwW * vec3(0.5, 0.9, 0.5))) * 0.45 + smoothstep(0.65, 1.0, up) * 0.3);   // sun-bleached silver, strongest on top
    float lm = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(c, vec3(lm * 1.0, lm * 0.97, lm * 0.92) * 1.04, sv * 0.45);`,
  metal: `vec3 bare = vec3(0.5, 0.5, 0.52) * dot(c, vec3(0.4)) * 1.4 + 0.08;
    float rs = k * step(0.78, jwn(jwW * 3.0) + ch * 0.25);
    c = mix(c, bare, k * 0.5); c = mix(c, vec3(0.34, 0.17, 0.08), rs * 0.6);`,
};
const MACRO = { stone: 0.26, concrete: 0.34, plaster: 0.2, brick: 0.26, wood: 0.22, metal: 0.0 };
const WIDTH = { stone: 0.07, concrete: 0.06, plaster: 0.05, brick: 0.05, wood: 0.035, metal: 0.03 };

const BEV = { stone: 0.09, concrete: 0.08, plaster: 0.08, brick: 0.07, wood: 0.05, metal: 0.06 };   // bevel width (m) per kind

/**
 * opts.bevel (default true): soft edge normals (mat-bevel.js). opts.chamfer = radius in m: the pool uses chamferBox() geometry, the
 * vertex shader rounds the silhouette to that radius (then the fragment bevel is skipped, the geometry already shades smooth).
 */
export function addWear(mat, kind, opts = {}) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  const crack = CRACK_KINDS.includes(kind);
  mat.userData.cracks = crack;
  const body = (KIND[kind] || KIND.stone) + (crack ? CRACKS : ''), macro = (MACRO[kind] || 0).toFixed(2);
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    if (opts.chamfer) sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n#define JW_CHAMFER ${opts.chamfer.toFixed(3)}`);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${VARY}`).replace('#include <begin_vertex>', vert(!!opts.chamfer));
    if (crack) {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float jsDmg; varying float jwD;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  jwD = jsDmg;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>${CRACK_FN}`);
    }
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n#define WEAR_W ${(WIDTH[kind] || 0.05).toFixed(3)}\n${opts.chamfer ? '' : `#define BEV_W ${(BEV[kind] || 0.05).toFixed(3)}\n#define BEV_K 0.92\n`}${NOISE}`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>${opts.bevel === false || opts.chamfer ? '' : BEVEL_FRAG}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 c = diffuseColor.rgb; float ch = 0.0;
    float k = jwEdge(ch); jwK = k;
    float up = jwA.y;
    float m = jwn(jwW * 0.23) * 0.65 + jwn(jwW * 0.9) * 0.35;
    c *= 1.0 + (m - 0.5) * ${macro};
    ${body}
    diffuseColor.rgb = c;
  }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = clamp(roughnessFactor + jwK * 0.18 + ${kind === 'metal' ? '(jwn(jwW * 2.3) - 0.5) * 0.35' : '0.0'}, 0.05, 1.0);`);
  };
  mat.customProgramCacheKey = () => (key ? key.call(mat) : '') + '|wear' + kind + (opts.chamfer ? 'c' + opts.chamfer : opts.bevel === false ? 'n' : 'b');
  return mat;
}
