// Schneedecke für Winterkarten der Dschungel-Familie (FEATURES.snow 0..1): färbt nach oben zeigende Flächen aller beleuchteten Materialien weiß.
// Ergänzt einmal die gemeinsame Shader-Stelle `normal_fragment_maps`, bevor das erste Material übersetzt wird: kein zusätzlicher Zeichenaufruf.
// Ausgenommen sind Materialien mit noSnow() (Waffen, Soldaten, Fahrzeuge). SNOW_KEEP (0..1) darf ein Shader vorher selbst festlegen (Gelände: Wege, Krater).
import * as THREE from 'three';

let on = false;

export function installSnow(amount) {
  if (!(amount > 0) || on) return;
  on = true;
  THREE.ShaderChunk.normal_fragment_maps += `
#ifndef NO_SNOW
#ifndef SNOW_KEEP
#define SNOW_KEEP 1.0
#endif
{
  vec3 snP = cameraPosition - vViewPosition * mat3(viewMatrix);
  float snUp = (vec4(normal, 0.0) * viewMatrix).y;
  float snN = 0.5 + 0.25 * sin(snP.x * 0.83 + sin(snP.z * 0.41) * 2.0) + 0.25 * sin(snP.z * 1.07 + sin(snP.x * 0.29) * 2.3);
  float snC = smoothstep(0.24, 0.66, snUp + 0.16 * (snN - 0.5)) * float(SNOW_KEEP) * ${amount.toFixed(2)};
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.85, 0.93) * (0.92 + 0.10 * snN), snC);
}
#endif
`;
}

/** Material ohne Schnee; ohne Winterkarte unverändert. Nach clone()/copy() erneut aufrufen, Three.js setzt `defines` dabei zurück. */
export function noSnow(m) {
  if (on) (m.defines ||= {}).NO_SNOW = 1;
  return m;
}
