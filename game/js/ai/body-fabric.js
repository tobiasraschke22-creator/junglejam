// Uniform fabric for the instanced bot material (Mittel und höher, shader only, same meshes and instances):
// per-bot brightness / tone variation (instance attribute aVar), woven cloth grain, wrinkle folds and more
// (the restrained team accent colour and per-bot tone / part variants are in body-vary.js). Detail fades out with distance (fwidth) so it never shimmers.
export const FABRIC_VERT_DECL = 'varying vec3 vObj;\n';   // aVar / vVar are declared in body-vary.js

const FRAG_BODY = /* glsl */`
#include <color_fragment>
{
  float fw = fwidth(vObj.x * 240.0) + fwidth(vObj.y * 240.0);
  float fade = 1.0 - smoothstep(0.7, 1.8, fw);
  float weave = sin(vObj.x * 240.0 + vObj.z * 90.0) * sin(vObj.y * 240.0 - vObj.z * 60.0);
  float fold = sin(vObj.y * 34.0 + sin(vObj.x * 19.0 + vVar * 9.0) * 1.8 + vObj.z * 15.0);
  float crease = smoothstep(0.6, 1.0, fold);
  float seam=sin(vObj.x*166.+19.*vObj.y)*sin(vObj.z*153.-vObj.y*31.);
  float shade = (0.9 + 0.2 * vVar) * (1.0 + (0.066 * weave + .045*seam) * fade) * (1.0 - 0.13 * crease);
  diffuseColor.rgb *= shade * vec3(1.0 + 0.07 * (vVar - 0.5), 1.0, 1.0 - 0.07 * (vVar - 0.5));
}`;
const ROUGH_BODY = /* glsl */`
#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor + 0.06 * sin(vObj.y * 34.0 + vVar * 5.0), 0.3, 1.0);`;

/** Patch an onBeforeCompile shader object. */
export function patchFabric(sh) {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\n' + FABRIC_VERT_DECL)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = transformed;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vVar;\nvarying vec3 vObj;')
    .replace('#include <color_fragment>', FRAG_BODY)
    .replace('#include <roughnessmap_fragment>', ROUGH_BODY);
}
