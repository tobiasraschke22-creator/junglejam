// Worn-metal / polymer look for the first-person weapons (Mittel und höher, shader patch only, no extra textures):
// bright bare metal rubs through on silhouette edges (flecked by a cell hash), micro-scratch roughness variation and
// extra gloss where the metal is exposed. Environment reflection comes from the material's existing envMap probe.
const FUNCS = /* glsl */`
float wH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float wN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wH(i), wH(i + vec2(1.0, 0.0)), f.x), mix(wH(i + vec2(0.0, 1.0)), wH(i + vec2(1.0, 1.0)), f.x), f.y); }`;
const BODY = /* glsl */`
#include <normal_fragment_maps>
{
  vec3 wNr = normalize(normal);
  float wRim = 1.0 - clamp(abs(dot(wNr, normalize(vViewPosition))), 0.0, 1.0);
  float wh = wN(vMapUv * WEAR_CELLS) * 0.65 + wN(vMapUv * WEAR_CELLS * 3.1) * 0.35;
  float wm = pow(wRim, 2.6) * smoothstep(WEAR_LO + 0.08, 0.85, wh);
  diffuseColor.rgb = mix(diffuseColor.rgb, WEAR_COL, clamp(wm * WEAR_AMT, 0.0, 0.85));
  roughnessFactor = clamp(mix(roughnessFactor, WEAR_ROUGH, wm) + (wh - 0.5) * WEAR_SCR, 0.05, 1.0);
  metalnessFactor = mix(metalnessFactor, WEAR_METAL, wm * 0.8);
}`;

/** mat needs a `map` (vMapUv). o: bare-metal colour, amount, roughness of exposed spots, metalness there, scratch roughness noise, cell scale. */
export function wear(mat, key, o) {
  const defs = `#define WEAR_COL vec3(${o.col.join(',')})\n#define WEAR_AMT ${o.amt.toFixed(2)}\n#define WEAR_ROUGH ${o.rough.toFixed(2)}\n#define WEAR_METAL ${o.metal.toFixed(2)}\n#define WEAR_SCR ${o.scr.toFixed(2)}\n#define WEAR_CELLS ${o.cells.toFixed(1)}\n#define WEAR_LO ${(o.lo ?? 0.4).toFixed(2)}\n`;
  mat.onBeforeCompile = (sh) => { sh.fragmentShader = defs + sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FUNCS).replace('#include <normal_fragment_maps>', BODY); };
  mat.customProgramCacheKey = () => 'wear-' + key;
  mat.needsUpdate = true;
}
