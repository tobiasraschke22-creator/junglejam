// Vehicle paint upgrade (medium/high only; low keeps the plain standard materials): clear coat on the body paint and a
// weathering shader computed from the LOCAL position of the part (so it rides along with the vehicle, unlike world dirt):
// mud splashed up the lower body, dust on upward faces, chipped paint with bare metal, patchy gloss. Material only, no logic.
import * as THREE from 'three';
import { noSnow } from '../world/snow-cover.js';

const VARY = 'varying vec3 jvL; varying float jvUp;';
const FUNCS = `${VARY}
float jvM = 0.0;
float jvh(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float jvn(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(jvh(i), jvh(i + vec3(1.0, 0.0, 0.0)), f.x), mix(jvh(i + vec3(0.0, 1.0, 0.0)), jvh(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(jvh(i + vec3(0.0, 0.0, 1.0)), jvh(i + vec3(1.0, 0.0, 1.0)), f.x), mix(jvh(i + vec3(0.0, 1.0, 1.0)), jvh(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}`;

/** Keep the standard fields, add a clear coat. */
function toPhysical(m, coat, rough) {
  const p = new THREE.MeshPhysicalMaterial();
  THREE.MeshStandardMaterial.prototype.copy.call(p, m);
  p.clearcoat = coat; p.clearcoatRoughness = rough;
  return noSnow(p);                                              // Three.js verwirft die Ausnahme beim Kopieren
}

/** Add the weathering shader to a vehicle paint material (call once per material). `dirt` 0..1 scales mud + dust. */
export function weatherPaint(mat, dirt = 1) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${VARY}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  jvL = position; { vec3 jvN = mat3(modelMatrix) * normal; jvUp = clamp(jvN.y * inversesqrt(max(dot(jvN, jvN), 1e-12)), -1.0, 1.0); }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${FUNCS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 c = diffuseColor.rgb;
    float n = jvn(jvL * 6.0), n2 = jvn(jvL * 21.0), n3 = jvn(jvL * 3.0);
    float low = 1.0 - smoothstep(-0.3, 0.12, jvL.y);
    float mud = low * smoothstep(0.5, 0.9, n * 0.65 + n2 * 0.45) * ${dirt.toFixed(2)};
    c = mix(c, vec3(0.27, 0.21, 0.14), mud * 0.6);
    float dust = smoothstep(0.55, 0.95, jvUp) * (0.3 + 0.7 * n3) * ${dirt.toFixed(2)};
    c = mix(c, vec3(0.5, 0.45, 0.35) * (0.6 + dot(c, vec3(0.5))), dust * 0.2);
    float chip = smoothstep(0.8, 0.9, n2 * 0.55 + jvn(jvL * 55.0) * 0.5) * smoothstep(0.5, 0.65, n3) * (1.0 - mud);
    c = mix(c, vec3(0.2, 0.2, 0.19), chip * 0.5);
    c *= 0.94 + 0.12 * n3;
    jvM = mud + chip * 0.6;
    diffuseColor.rgb = c;
  }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = clamp(roughnessFactor + jvM * 0.35 + (jvn(jvL * 2.0) - 0.5) * 0.3, 0.1, 1.0);`);
  };
  mat.customProgramCacheKey = () => (key ? key.call(mat) : '') + '|weather' + dirt;
  return mat;
}

/** Called once from jeep-model.js materials() when quality is not low. Replaces the body paint / team colours in the shared set. */
export function upgradeVehicleMaterials(M) {
  M.paint = weatherPaint(toPhysical(M.paint, 0.18, 0.5));
  M.plate = weatherPaint(toPhysical(M.plate, 0.18, 0.5));
  M.air = weatherPaint(toPhysical(M.air, 0.3, 0.4), 0.25);
  M.team = { A: weatherPaint(toPhysical(M.team.A, 0.5, 0.25), 0.5), B: weatherPaint(toPhysical(M.team.B, 0.5, 0.25), 0.5) };
  weatherPaint(M.canvas, 0.8);
  weatherPaint(M.dark, 0.6);
  return M;
}
