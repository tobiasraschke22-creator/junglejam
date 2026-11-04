// Free grime for the Berlin wall materials (no extra draw call, no texture fetch): dirt is computed from the WORLD position
// of the fragment, so it runs seamlessly across every wall piece of a facade.
//   - soot / splash band: walls get darker and a little warmer-brown towards the ground
//   - rain streaks: vertical dark runs below sills and parapets
//   - large-scale patchiness: damp patches / faded paint, breaks up the per-piece colour jitter
// `cheap` (quality low) keeps only the height gradient + one noise lookup.
// `band` = height of the splash band in metres (2.4 walls; 0.8 for cars: road dirt only on the lower body, no rain runs).
const GLSL = (cheap, band, runs) => `
varying vec3 jsWP;
float jsH(vec2 p) { return fract(sin(dot(floor(p), vec2(127.1, 311.7))) * 43758.5453); }
float jsN(vec2 p) { vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 i = floor(p);
  return mix(mix(jsH(i), jsH(i + vec2(1.0, 0.0)), f.x), mix(jsH(i + vec2(0.0, 1.0)), jsH(i + vec2(1.0, 1.0)), f.x), f.y); }
vec3 jsGrime(vec3 c, vec3 wp, float strength) {
  float h = wp.y;
  float along = wp.x + wp.z;
  float low = 1.0 - smoothstep(0.1, ${band.toFixed(2)}, h);                       // soot + splash band above the pavement
  float edge = jsN(vec2(along * 1.7, h * 3.0));                     // ragged top edge of the band
  float band = low * (0.55 + 0.45 * edge);
  c *= 1.0 - strength * 0.42 * band;
  c = mix(c, c * vec3(0.92, 0.88, 0.78), band * 0.5);              // brownish splash
  ${cheap || !runs ? '' : `
  float st = jsN(vec2(along * 5.3, h * 0.45)) * jsN(vec2(along * 1.3 + 7.0, h * 0.15));   // vertical rain runs
  c *= 1.0 - strength * 0.30 * smoothstep(0.30, 0.62, st) * smoothstep(1.5, 4.0, h);
  float dmp = jsN(vec2(along * 0.21, h * 0.17)) * 0.6 + jsN(vec2(along * 0.63 + 3.0, h * 0.5)) * 0.4;
  c *= 1.0 + strength * (dmp - 0.5) * 0.30;                        // damp / faded patches`}
  return c;
}`;

export function addGrime(mat, { strength = 1, cheap = false, band = 2.4, runs = true } = {}) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 jsWP;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  jsWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
  jsWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GLSL(cheap, band, runs))
      .replace('#include <map_fragment>', `#include <map_fragment>
  diffuseColor.rgb = jsGrime(diffuseColor.rgb, jsWP, ${strength.toFixed(2)});`);
  };
  mat.customProgramCacheKey = () => (key ? key.call(mat) : '') + '|grime' + (cheap ? 'c' : 'f') + strength + band + runs;
  return mat;
}
