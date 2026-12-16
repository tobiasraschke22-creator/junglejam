// Warm lit windows at dusk / night without any extra light or draw call.
// A window pane marked "lit" has a warm instance tint (red clearly above blue); the glass shader turns those panes into a
// warm emissive, mostly opaque patch - but only when seen from OUTSIDE (the pane's +z axis is the facade normal, see
// b-city-wall.js), so rooms you stand in keep a clear view out.
export const LIT_TINT = (R) => ({ r: 1.3, g: 0.62 + R() * 0.28, b: 0.3 });

export function litGlass(mat, k) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 jsOut; varying vec3 jsPos;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  jsOut = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0));
  jsPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
  jsOut = vec3(0.0); jsPos = vec3(0.0);
#endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 jsOut; varying vec3 jsPos;')
      .replace('#include <color_fragment>', `#include <color_fragment>
  float jsLit = step(0.05, diffuseColor.r - diffuseColor.b) * step(0.0, dot(jsOut, cameraPosition - jsPos));
  vec3 jsWarm = pow(diffuseColor.rgb / max(diffuseColor.r, 0.001), vec3(2.1));
  diffuseColor.a = mix(diffuseColor.a, 0.88, jsLit);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  // Horizontal shade at the top of selected panes, stable in world space.
  float jsShade = smoothstep(0.66,0.78,fract(jsPos.y*0.33+jsWarm.g*1.6));
  totalEmissiveRadiance += jsWarm * (1.22 - 0.65*jsShade) * jsLit * ${k.toFixed(2)};`);
  };
  mat.customProgramCacheKey = () => 'js-litglass' + k;
  return mat;
}
