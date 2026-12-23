// Height fog + sun in-scattering for Mittel and up. Replaces the shared fog shader chunks (once, before the first program
// compiles, like the colour grade in grade.js); every fogged material picks it up, no extra uniform, no extra pass.
//  - near the ground the haze is denser (valley mist), higher up the plain distance fog stays: density x (1 + k * e^(-h/H)).
//    The multiplier never drops below 1, so the far-plane cut-off stays hidden exactly as before.
//  - looking toward the sun the fog glows in the sun colour (soft Mie lobe).
// Niedrig keeps the stock chunks. Values per map in FOG; sun direction/colour are baked in as constants.
import * as THREE from 'three';

const FOG = {                       // k: extra ground density, H: falloff height (m), glow: sun in-scatter strength
  jungle:  { k: 0.34, H: 16, glow: 0.30 },
  berlin:  { k: 0.20, H: 24, glow: 0.22 },
  'urban-industrie': { k: 0.5, H: 18, glow: 0.0 },        // grey drizzle mist over the ruins
  'urban-neon': { k: 0.55, H: 14, glow: 0.0 },            // rain haze hugging the street canyons
  'urban-altstadt': { k: 0.38, H: 18, glow: 0.38 },        // dust haze between the walls, strong sun glow
  insel: { k: 0.10, H: 14, glow: 0.35 },
  gebirge: { k: 0.42, H: 70, glow: 0.28 },
  'frontline-nord': { k: 0.30, H: 40, glow: 0.26 },
  'jungle-swamp': { k: 0.52, H: 10, glow: 0.30 },
  'jungle-caves': { k: 0.22, H: 14, glow: 0.18 },
};
export const fogParams = (variant, family) => FOG[variant] || FOG[family] || FOG.jungle;

const f = (v) => v.toFixed(4);

/** sunDir: normalised THREE.Vector3 (world), sunCol: THREE.Color, night: 0/1, over: unused (fog colour follows the weather already). */
export function installHeightFog(p, sunDir, sunCol, night) {
  const glow = night > 0.5 ? 0 : p.glow;
  const sd = `vec3(${f(sunDir.x)}, ${f(sunDir.y)}, ${f(sunDir.z)})`;
  const sc = `vec3(${f(sunCol.r)}, ${f(sunCol.g)}, ${f(sunCol.b)})`;
  const S = THREE.ShaderChunk;
  S.fog_pars_vertex = `
#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vFogRel;
#endif`;
  S.fog_vertex = `
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vFogRel = transpose( mat3( viewMatrix ) ) * mvPosition.xyz;   // camera-relative world position
#endif`;
  S.fog_pars_fragment = `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec3 vFogRel;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif`;
  S.fog_fragment = `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogH = max( cameraPosition.y + vFogRel.y, 0.0 );
    float fogD = fogDensity * ( 1.0 + ${f(p.k)} * exp( - fogH / ${f(p.H)} ) );
    ${p === FOG.jungle ? `vec2 patchXZ = cameraPosition.xz + vFogRel.xz;
    float banks = smoothstep(0.18, 0.87, sin(dot(patchXZ,vec2(0.095,0.062))) * cos(patchXZ.y*0.14));
    fogD *= 1.0 + banks * 0.46 * (1.0-smoothstep(1.0,11.0,fogH)) * smoothstep(7.0,26.0,vFogDepth);` : ''}
  float fogFactor = 1.0 - exp( - min( fogD * fogD * vFogDepth * vFogDepth, 80.0 ) );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  ${glow > 0 ? `float fogS = max( dot( vFogRel * inversesqrt( max( dot( vFogRel, vFogRel ), 1e-8 ) ), ${sd} ), 0.0 );
  vec3 fogCol = fogColor + ${sc} * ( pow( fogS, 6.0 ) * ${f(glow)} + pow( fogS, 24.0 ) * ${f(glow * 0.8)} ) * fogFactor;` : 'vec3 fogCol = fogColor;'}
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogCol, fogFactor );
#endif`;
}
