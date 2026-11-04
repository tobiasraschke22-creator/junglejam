// Free roughness variation (medium/high): the roughness is modulated by the albedo luminance that the shader already
// has (dark stains / mortar / crevices are damper and a little glossier, bright worn spots rougher). No extra texture fetch.
export function lumaRough(mat, lo = 0.78, hi = 1.1) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
{
  float jsL = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  roughnessFactor = clamp(roughnessFactor * mix(${lo.toFixed(2)}, ${hi.toFixed(2)}, smoothstep(0.015, 0.45, jsL)), 0.08, 1.0);
}`);
  };
  mat.customProgramCacheKey = () => (key ? key.call(mat) : '') + '|lr' + lo + hi;
  return mat;
}
