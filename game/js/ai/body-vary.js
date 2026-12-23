// Per-bot variation + hit flash for the instanced bot material (all quality levels, vertex shader only, same meshes).
// Inputs: instance attribute aVar (0..1, golden-ratio spread per bot), aFx (hit flash 0..1), vertex attribute aPart (body-prim.js PART).
// Variants: skin tone, camo / cloth tone, plate-carrier colour, headgear (helmet / soft hat / bare hair), face wrap, goggles, pack, radio.
// Hidden parts collapse to a point (degenerate triangles) - no extra instances, no extra draw calls.

export const VARY_DECL = 'attribute float aVar;\nattribute float aFx;\nattribute float aPart;\nvarying float vVar;\nvarying float vFx;\nfloat partHide = 0.0;\n';

/** Replaces #include <color_vertex> additions: variation hashes, tones, hide flags, accent colour, hit flash. rich = desaturated accent. */
export function varyColorGlsl(rich) {
  const accent = rich
    ? 'vec3 accN = aAccent; float accL = dot(accN, vec3(0.299, 0.587, 0.114));\naccN = mix(vec3(accL), accN, 0.78) * 0.82;\nvColor.rgb = mix(vColor.rgb, accN, aMask);'
    : 'vColor.rgb = mix(vColor.rgb, aAccent, aMask);';
  return /* glsl */`
vVar = fract(aVar); vFx = aFx;
{
  float hA = fract(vVar * 17.31 + 0.13), hB = fract(vVar * 53.17 + 0.71), hC = fract(vVar * 131.9 + 0.37), hD = fract(vVar * 277.3 + 0.59);
  float hs = fract(hB * 3.1 + hA);                                  // headgear: <0.4 helmet, <0.7 soft hat, else bare hair
  int pk = int(aPart + 0.5);
  vec3 skinT = hA < 0.4 ? vec3(0.70, 0.46, 0.35) : hA < 0.65 ? vec3(0.56, 0.35, 0.25) : hA < 0.85 ? vec3(0.34, 0.19, 0.12) : vec3(0.15, 0.075, 0.048);
  float ct = fract(hC * 3.7 + hB);
  vec3 clothT = ct < 0.5 ? vec3(1.0) : ct < 0.7 ? vec3(1.35, 1.2, 0.85) : ct < 0.88 ? vec3(0.72, 0.8, 0.74) : vec3(1.05, 0.95, 1.1);
  float outfit=mod(floor(aVar),8.0);
  int kitId=int(floor(aVar/8.0));
  if(outfit>.5)clothT=outfit<1.5?vec3(.62,1.05,.72):outfit<2.5?vec3(1.63,1.26,.79):outfit<3.5?vec3(.63,.82,1.24):vec3(1.63,.69,.43);
  float vt = fract(hB * 5.3 + hD);
  vec3 vestT = vt < 0.4 ? vec3(1.0) : vt < 0.75 ? vec3(2.9, 2.35, 1.5) : vec3(0.95, 1.35, 0.8);
  if (pk == 1) vColor.rgb *= skinT * (0.94 + 0.12 * hD);      // vertex colour = shading of the face
  else if (pk == 2 || pk == 8) vColor.rgb *= clothT;
  else if (pk == 3 || pk == 4) { vColor.rgb *= mix(vec3(1.0), clothT, 0.8); partHide = pk == 3 ? step(0.4, hs) : 1.0 - step(0.4, hs) * step(hs, 0.7); }
  else if (pk == 5) { vColor.rgb *= mix(vec3(1.0), clothT, 0.6) * (0.8 + 0.6 * hD); partHide = step(hC, 0.45); }
  else if (pk == 6) partHide = step(fract(hC * 5.7), 0.5);
  else if (pk == 7) vColor.rgb *= vestT;
  else if (pk == 9) partHide = 1.0 - step(0.6, fract(hD * 9.1)) * step(0.15, hD);
  else if (pk == 10) { vColor.rgb *= 0.55 + 1.6 * hD * hD; partHide = 1.0 - step(0.4, hs); }   // also under the soft hat
  if(pk>=11&&pk<=14)partHide=(pk-11==kitId)?0.0:1.0;
  if (pk == 8) partHide = 1.0 - step(0.15, hD);
  ${accent}
  vColor.rgb = mix(vColor.rgb, vec3(1.0, 0.5, 0.4), aFx * 0.25);   // hit flash
}`;
}

/** Fragment: a hit adds a short red-hot emissive glow on top of the vertex tint. */
export const VARY_FRAG_DECL = 'varying float vFx;\n';
export const VARY_EMISSIVE = '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.14, 0.03, 0.015) * vFx;';
