// Rain on the Berlin materials, no new draw call: a fragment-shader add-on for the existing glass and car paint.
//   glass: standing beads + a few drops that slide down and leave a thin trail (outside faces only)
//   roof:  upward-facing paint gets a wet sheen and small splash rings that pulse where drops land
// Everything is guarded by `uWet` (FX.uWet, set by weather.js): dry weather costs one uniform test per fragment.
import { FX } from '../render/fxuniforms.js';

const COMMON = `
varying vec3 jsRW; varying vec3 jsRN; varying vec3 jsRA;
uniform float uWet; uniform float jsRT;
float rH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float jsBeads(vec2 uv) {
  vec2 id = floor(uv), f = fract(uv) - 0.5;
  vec2 c = (vec2(rH(id), rH(id + 7.3)) - 0.5) * 0.5;
  float rad = 0.1 + 0.2 * rH(id + 3.1);
  return smoothstep(rad, rad * 0.45, length(f - c)) * step(0.5, rH(id + 1.7));
}
float jsRuns(float along, float h) {
  float cell = floor(along / 0.2), xx = (fract(along / 0.2) - 0.5) * 0.2;
  float on = step(0.62, rH(vec2(cell, 3.0)));
  float head = fract(rH(vec2(cell, 9.0)) + jsRT * (0.012 + 0.02 * rH(vec2(cell, 5.0))));
  float dm = fract(h / 3.0 - head) * 3.0;
  float body = (1.0 - smoothstep(0.0, 0.06, dm)) * smoothstep(0.024, 0.0, abs(xx));
  float trail = exp(-dm * 5.0) * smoothstep(0.006, 0.0, abs(xx)) * step(0.06, dm);
  return on * (body + trail * 0.6);
}
float jsSplash(vec2 uv) {
  vec2 id = floor(uv), f = fract(uv) - 0.5;
  float ph = fract(jsRT * (0.6 + 0.9 * rH(id)) + rH(id + 9.0));
  float dd = length(f - (vec2(rH(id + 1.3), rH(id + 2.6)) - 0.5) * 0.3);
  return smoothstep(0.07, 0.0, abs(dd - ph * 0.45)) * (1.0 - ph) * step(0.4, rH(id + 4.4));
}`;

const GLASS_FRAG = `#include <color_fragment>
  if (uWet > 0.01 && dot(jsRA, cameraPosition - jsRW) > 0.0) {
    vec2 t = normalize(vec2(-jsRA.z, jsRA.x) + 1e-4);
    float al = dot(jsRW.xz, t);
    float dr = max(jsBeads(vec2(al, jsRW.y) / 0.075), jsRuns(al, jsRW.y)) * uWet;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.7 + 0.3, dr);
    diffuseColor.a = max(diffuseColor.a, dr * 0.72 + uWet * 0.08);
  }`;
const ROOF_FRAG = `#include <color_fragment>
  float jsUp = smoothstep(0.7, 0.95, jsRN.y) * uWet;
  if (jsUp > 0.01) {
    float dr = jsSplash(jsRW.xz / 0.12) * 0.7 + jsBeads(jsRW.xz / 0.07) * 0.5;
    diffuseColor.rgb = diffuseColor.rgb * (1.0 - 0.1 * jsUp) + dr * jsUp * 0.2;
  }`;

/** kind: 'glass' | 'roof'. `uTime` = the shared time uniform object. Call AFTER other onBeforeCompile / cache-key patches. */
export function addRain(mat, kind, uTime) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uWet = FX.uWet; sh.uniforms.jsRT = uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 jsRW; varying vec3 jsRN; varying vec3 jsRA;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  mat3 jsM = mat3(modelMatrix) * mat3(instanceMatrix);
  jsRW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
  mat3 jsM = mat3(modelMatrix);
  jsRW = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif
  jsRN = normalize(jsM * objectNormal); jsRA = normalize(jsM * vec3(0.0, 0.0, 1.0));`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + COMMON)
      .replace('#include <color_fragment>', kind === 'glass' ? GLASS_FRAG : ROOF_FRAG);
    if (kind === 'roof') sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, 0.16, smoothstep(0.7, 0.95, jsRN.y) * uWet);`);
  };
  mat.customProgramCacheKey = () => (key ? key.call(mat) : '') + '|rain' + kind;
  return mat;
}
