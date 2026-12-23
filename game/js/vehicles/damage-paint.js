// Einschläge im Fahrzeuglack: bis zu sechs Treffer je Netz (Ort im Netz, Stärke) schwärzen das Blech, in der Mitte blankes Metall.
// Die Materialien sind für alle Fahrzeuge gemeinsam; ein getroffenes Fahrzeug bekommt eigene Kopien (gleiches Programm, gleich viele Zeichenaufrufe).
import * as THREE from 'three';
import { noSnow } from '../world/snow-cover.js';

export const MAX_HITS = 6;
const NONE = Array.from({ length: MAX_HITS }, () => new THREE.Vector4());

const FRAG = `
  if (uHitN > 0) {
    float soot = 0.0, core = 0.0;
    float n = fract(sin(dot(floor(vHit * 16.0), vec3(12.99, 78.23, 37.72))) * 43758.5);
    float w = 0.5 + 0.25 * sin(vHit.x * 11.0 + vHit.z * 7.0) + 0.25 * sin(vHit.y * 13.0 - vHit.z * 9.0 + 1.7);
    for (int i = 0; i < ${MAX_HITS}; i++) {
      if (i >= uHitN) break;
      float r = 0.5 + uHit[i].w * 2.0, d = distance(vHit, uHit[i].xyz) + (w - 0.5) * r * 0.55;
      soot = max(soot, (1.0 - smoothstep(r * 0.25, r, d)) * min(1.0, 0.6 + uHit[i].w * 1.6));
      core = max(core, 1.0 - smoothstep(r * 0.1, r * 0.2, d));
    }
    float streak = 0.5 + 0.5 * sin(vHit.x * 3.1 + sin(vHit.z * 2.3) * 2.0 + vHit.y * 1.7);      // Ruß und Schmutz über alles, je mehr Schaden, desto dichter
    soot = max(soot, uHitG * smoothstep(0.7 - uHitG * 0.75, 0.95 - uHitG * 0.3, w * 0.55 + streak * 0.45));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02, 0.018, 0.016), soot * 0.93);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.19, 0.18) * (0.35 + 0.9 * n), core * 0.45 * (1.0 - 0.6 * w));
  }`;

function patch(mat, base, u) {
  mat.userData.hit = base;
  mat.onBeforeCompile = (sh, r) => {
    base.prev.call(mat, sh, r);
    sh.uniforms.uHit = u.hits; sh.uniforms.uHitN = u.n; sh.uniforms.uHitG = u.worn;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHit;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vHit = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vHit; uniform vec4 uHit[${MAX_HITS}]; uniform int uHitN; uniform float uHitG;`)
      .replace('#include <roughnessmap_fragment>', FRAG + '\n#include <roughnessmap_fragment>');
  };
  mat.customProgramCacheKey = () => base.key + '|hit';
  return mat;
}
const uniforms = () => ({ hits: { value: NONE }, n: { value: 0 }, worn: { value: 0 } });

/** Einmal je Fahrzeugmaterial (jeep-model.js): Programm steht damit schon vor dem ersten Treffer bereit. */
export function hitPaint(mat) { return patch(mat, { prev: mat.onBeforeCompile, key: mat.customProgramCacheKey() }, uniforms()); }

/** Eigene Kopie des Lacks für ein getroffenes Netz. */
export function ownPaint(o) {
  const src = o.material, base = src.userData.hit, m = noSnow(src.clone()), h = uniforms();
  h.hits.value = Array.from({ length: MAX_HITS }, () => new THREE.Vector4());
  o.material = patch(m, base, h);
  o.userData.hits = h;
}

/** Treffer (Ort in Netzkoordinaten) eintragen; sind alle Plätze belegt, weicht der schwächste. */
export function addHit(o, p, w, worn) {
  const h = o.userData.hits, L = h.hits.value;
  h.worn.value = worn;
  for (let k = 0; k < h.n.value; k++) if (Math.hypot(L[k].x - p.x, L[k].y - p.y, L[k].z - p.z) < 0.35) { L[k].w = Math.min(0.5, L[k].w + w * 0.6); return; }
  let i = h.n.value;
  if (i >= MAX_HITS) { i = 0; for (let k = 1; k < MAX_HITS; k++) if (L[k].w < L[i].w) i = k; if (L[i].w > w) return; } else h.n.value++;
  L[i].set(p.x, p.y, p.z, w);
}

/** Reparatur: k = verbleibender Anteil. */
export function fadeHits(o, k) {
  const h = o.userData.hits;
  for (let i = 0; i < h.n.value; i++) h.hits.value[i].w *= k;
  h.worn.value *= k;
  if (k < 0.05) h.n.value = 0;
}
