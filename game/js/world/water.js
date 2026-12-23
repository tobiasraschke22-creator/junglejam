// River water: a strip mesh following the river, animated normal maps, fresnel sky reflection,
// depth tint and shoreline foam. No render-to-texture (cheap enough for phones).
import * as THREE from 'three';
import { MAP } from '../config.js';
import { RIVER, riverX, FEATURES } from './layout.js';
import { buildWaterChunks } from './water-chunks.js';
import { seaGeometry, seaDepthMap } from './sea.js';
import { buildWaterNormals } from './texgen.js';
import { FX, RIPPLES } from '../render/fxuniforms.js';

const VERT = /* glsl */`
attribute float aDepth;
uniform float uTime;
varying vec3 vWorld; varying float vDepth; varying vec2 vSlope;
#include <fog_pars_vertex>
void main() {
  vec3 pos = position; vSlope = vec2(0.0);
#ifdef WAVES
  // travelling swell: three crossing sine waves, vertical offset + analytic slope (used to tilt the normal)
  float a1 = pos.z * 0.9 - uTime * 1.7 + pos.x * 0.5, a2 = pos.z * 0.55 + pos.x * 1.3 - uTime * 2.3, a3 = pos.x * 2.0 + pos.z * 0.4 - uTime * 3.1;
  pos.y += 0.06 * (sin(a1) * 0.5 + sin(a2) * 0.35 + sin(a3) * 0.15);
  vSlope = 0.06 * vec2(0.25 * cos(a1) + 0.455 * cos(a2) + 0.3 * cos(a3), 0.45 * cos(a1) + 0.19 * cos(a2) + 0.06 * cos(a3));
#endif
  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vWorld = wp.xyz; vDepth = aDepth;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAG = /* glsl */`
uniform sampler2D tN;
#ifdef SHORE_PROFILE
uniform sampler2D uShoreProfile;
uniform vec2 uPondCentre;
#endif
uniform float uTime;
uniform vec3 uSun, uSunCol, uDeep, uShallow, uHorizon, uZenith;
varying vec3 vWorld; varying float vDepth; varying vec2 vSlope;
#ifdef SEA
uniform sampler2D tSea; uniform vec2 uSeaSize;   // painted depth of the open sea (world/sea.js); beyond the map edge it drops off
float seaDepth; vec2 seaSlope;
#define vDepth seaDepth
#define vSlope seaSlope
#endif
#include <fog_pars_fragment>
#ifdef RIPPLES
uniform vec4 uRip[${RIPPLES}]; uniform float uRipT;
// slope added by the recent shot / splash / footstep rings (same timing as the foam rings of waterfx.js): the reflection bends there
vec2 ripSlope(vec2 p) {
  vec2 o = vec2(0.0);
  for (int i = 0; i < ${RIPPLES}; i++) {
    vec4 r = uRip[i];
    float life = 1.1 + r.w * 0.45, k = (uRipT - r.z) / life;
    if (k < 0.0 || k > 1.0) continue;
    vec2 d = p - r.xy; float l = length(d) + 1e-3;
    float R = r.w * (1.0 - (1.0 - k) * (1.0 - k)), w = 0.3 + 0.06 * r.w;
    float x = (l - R) / w;
    o += d / l * (cos(x * 5.0) * exp(-x * x) * (1.0 - k) * (1.0 - k) * min(1.0, r.w * 0.35 + 0.35) * 0.9);
  }
  return o;
}
#endif
vec3 skyCol(vec3 d) {
  float t = pow(clamp(d.y, 0.0, 1.0), 0.45);
  vec3 c = mix(uHorizon, uZenith, t);
  float s = max(dot(d, uSun), 0.0);
  c += uSunCol * (pow(s, 600.0) * 5.0 + pow(s, 30.0) * 0.25);
  return c;
}
void main() {
#ifdef SEA
  seaDepth = texture2D(tSea, vWorld.xz / uSeaSize.x + 0.5).r + smoothstep(uSeaSize.y - 24.0, uSeaSize.y, max(abs(vWorld.x), abs(vWorld.z))) * 4.0;
  float s1 = vWorld.z * 0.9 - uTime * 1.7 + vWorld.x * 0.5, s2 = vWorld.z * 0.55 + vWorld.x * 1.3 - uTime * 2.3;
  seaSlope = 0.045 * vec2(0.25 * cos(s1) + 0.455 * cos(s2), 0.45 * cos(s1) + 0.19 * cos(s2)) * smoothstep(0.1, 1.2, seaDepth);
#endif
  vec3 V = normalize(cameraPosition - vWorld);
  vec2 p = vWorld.xz;
#ifdef RICH
  // Bend the two moving wave trains by the current, without shifting contact ripples.
  vec2 flowOffset = vec2(0.17*sin(p.y*0.52-uTime*0.81),0.11*sin(p.x*0.79+uTime*0.54));
#else
  vec2 flowOffset = vec2(0.0);
#endif
  vec3 n1 = texture2D(tN, (p + flowOffset) * 0.21 + vec2(0.0, uTime * 0.085)).xyz * 2.0 - 1.0;
  vec3 n2 = texture2D(tN, (p - flowOffset) * 0.47 + vec2(uTime * 0.03, uTime * 0.13) + 0.37).xyz * 2.0 - 1.0;
  vec3 n3 = texture2D(tN, p * 1.3 + vec2(-uTime * 0.05, uTime * 0.22)).xyz * 2.0 - 1.0;
  vec2 nn = n1.xy * 0.55 + n2.xy * 0.4 + n3.xy * 0.18 + vSlope * 5.0;
#ifdef RIPPLES
  nn += ripSlope(p);
#endif
  vec3 N = normalize(vec3(nn.x, 2.1, nn.y));
  if (!gl_FrontFacing) {
    // seen from below: murky green ceiling
    gl_FragColor = vec4(uDeep * 0.9 + vec3(0.02, 0.06, 0.05), 0.82);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
    return;
  }
#ifdef RICH
  float cosT = max(dot(N, V), 0.0);
  float fres = 0.02 + 0.98 * pow(1.0 - cosT, 5.0) * (1.0 - 0.35 * pow(1.0 - cosT, 12.0));   // Schlick, F0 of water 0.02
  fres = mix(fres, min(1.0, fres + 0.08), 1.0 - smoothstep(0.0, 0.35, V.y));                      // glancing view over the surface: a bit more mirror
#else
  float fres = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 4.2);
#endif
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  vec3 refl = skyCol(R);
#ifdef SHORE_PROFILE
  vec2 heading=R.xz+(vWorld.xz-uPondCentre)*.018;
  heading+=.015*vec2(sin(uTime*.91+vWorld.z*1.6),cos(uTime*.63+vWorld.x*1.35))*(.4+.6*smoothstep(0.,1.5,vDepth));
  float bearing=.5+atan(heading.y,heading.x+.00001)*.15915494;
  float elevation=atan(R.y,max(.001,length(heading)))*.63661977;
  vec4 bank=texture2D(uShoreProfile,vec2(bearing,elevation));
  refl=mix(refl,bank.rgb*(.18+uHorizon)*.84,bank.a*.93);
  fres=mix(fres,max(.38,fres),bank.a*.8);
#endif
#ifdef RICH
  // Broken horizon and grazing highlights from the existing wave normals.
  float streak = smoothstep(0.13,0.44,n1.y - n2.x*0.38);
  fres = mix(fres, 1.0, (0.055+0.12*streak)*smoothstep(0.04,1.0,vDepth));
  refl *= mix(vec3(0.74,0.87,0.84),vec3(1.0),smoothstep(0.0,0.28,R.y));
#endif
  float depthT = smoothstep(0.0, 1.5, vDepth);
#ifdef RICH
  // depth colour: red is absorbed first, then green; shallow water shows the lit sand / mud below (translucent green)
  vec3 absorb = exp(-vec3(1.15, 0.38, 0.22) * clamp(vDepth, 0.0, 12.0) * 1.3);   // negative depth would overflow exp()
  vec3 body = uDeep * (1.0 - absorb) + uShallow * absorb * 1.15;
  body = mix(body, mix(uShallow, uDeep, depthT), 0.35);
  body += uSunCol * (0.05 * (1.0 - depthT) + 0.03 * pow(max(dot(vec3(0.0, 1.0, 0.0), uSun), 0.0), 2.0) * (1.0 - 0.5 * depthT));
  // caustic glints on the shallow bed
  float cau = n1.x * n2.y + n2.x * n3.y;
  body += uSunCol * 0.09 * smoothstep(0.1, 0.55, cau * 1.4 + 0.2) * (1.0 - smoothstep(0.0, 0.9, vDepth));
#else
  vec3 body = mix(uShallow, uDeep, depthT);
  // a little brightening from the sun in shallow water
  body += uSunCol * 0.04 * (1.0 - depthT);
#endif
  vec3 col = mix(body, refl, fres);
  float glimmer = smoothstep(.72,.99,n1.x*n2.y+.45)*smoothstep(.12,.75,fres);
  col += vec3(.23,.20,.14)*glimmer;
#ifdef RICH
  // sun glitter: tight highlight on the wave facets, scaled with sun height so it does not light up at night
  vec3 Hh = normalize(uSun + V);
  float spec = pow(max(dot(N, Hh), 0.0), 700.0) * 3.0 + pow(max(dot(N, Hh), 0.0), 90.0) * 0.18;
  col += uSunCol * spec * smoothstep(0.02, 0.2, uSun.y) * (0.4 + 0.6 * fres);
#endif
  // shoreline foam + faint foam streaks
  float wob = n2.x * 0.08 + n3.y * 0.05;
#ifdef RICH
  // shore foam: lapping band that pulses along the bank + a ragged outer edge, plus bubbles
  float lap = 0.5 + 0.5 * sin(uTime * 1.4 + vWorld.z * 0.9 + n2.x * 3.0);
  float wash=.5+.5*sin(uTime*1.83-vDepth*21.+n2.z*2.1);
  float edgeW = 0.20 + 0.10 * lap + .055*wash;
  col=mix(col,col*vec3(.77,.90,.86),.42*(1.-smoothstep(.0,.68,vDepth)));
  float foam = (1.0 - smoothstep(0.02, edgeW, vDepth + wob * 1.4)) * (0.6 + 0.4 * n1.z);
  foam += (1.0 - smoothstep(0.0, 0.07, abs(vDepth - 0.34 - 0.08 * lap + wob * 0.8))) * 0.28 * smoothstep(0.35, 0.7, n3.y * 0.5 + 0.5);
#else
  float foam = (1.0 - smoothstep(0.02, 0.30, vDepth + wob)) * (0.65 + 0.35 * n1.z);
#endif
  foam += smoothstep(0.62, 0.9, n3.x * 0.5 + n1.y * 0.5 + 0.5) * 0.12 * (1.0 - depthT);
  col = mix(col, vec3(0.88, 0.93, 0.9), clamp(foam, 0.0, 0.85));
  float alpha = mix(0.50, 0.93, depthT);
#ifdef SEA
  alpha = mix(alpha, 1.0, smoothstep(2.0, 4.0, vDepth));
#endif
  alpha = max(alpha, fres);
  alpha = max(alpha * smoothstep(0.0, 0.10, vDepth), clamp(foam, 0.0, 0.8) * smoothstep(0.0, 0.03, vDepth + 0.04));
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** The whole river as one strip mesh (z from -half to +half). */
function stripGeometry(ctx, half, W, stepX, stepZ) {
  const cols = Math.round((W * 2) / stepX) + 1, rows = Math.round(MAP.size / stepZ) + 1;
  const pos = new Float32Array(cols * rows * 3), dep = new Float32Array(cols * rows);
  let v = 0;
  for (let j = 0; j < rows; j++) {
    const z = -half + j * stepZ, cx = riverX(z);
    for (let i = 0; i < cols; i++, v++) {
      const x = cx - W + i * stepX;
      pos[v * 3] = x; pos[v * 3 + 1] = MAP.waterLevel; pos[v * 3 + 2] = z;
      dep[v] = Math.max(0, MAP.waterLevel - ctx.physics.heightAt(x, z));
    }
  }
  const idx = new Uint32Array((cols - 1) * (rows - 1) * 6);
  let t = 0;
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
    const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1;
    idx[t++] = a; idx[t++] = c; idx[t++] = b; idx[t++] = b; idx[t++] = c; idx[t++] = d;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aDepth', new THREE.BufferAttribute(dep, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  return geo;
}

export function buildWater(ctx, sky, uTime) {
  const q = ctx.quality;
  const aniso = Math.min(4, ctx.renderer.capabilities.getMaxAnisotropy());
  const normals = buildWaterNormals(q.key === 'low' ? 128 : 256, aniso);
  const half = MAP.size / 2;
  const W = RIVER.halfWidth + RIVER.bankWidth + 0.8;
  const stepZ = q.key === 'low' ? 3 : 2, stepX = q.key === 'low' ? 1.2 : 0.8;
  const sea = FEATURES.sea;
  const geo = FEATURES.farView ? null : sea ? seaGeometry(ctx, half) : stripGeometry(ctx, half, W, stepX, stepZ);   // 3-km maps: chunked strip, world/water-chunks.js

  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      tN: { value: normals }, uTime,
      uSun: { value: sky.sunDir }, uSunCol: { value: new THREE.Color(1.0, 0.86, 0.62) },
      uDeep: { value: new THREE.Color(sea ? sea.deep : FEATURES.snow ? 0x101c24 : ctx.settings.map.startsWith('kiefernbruch')?0x193a32:0x0b3434) }, uShallow: { value: new THREE.Color(sea ? sea.shallow : FEATURES.snow ? 0x4c5c64 : 0x457764) },
      uHorizon: { value: sky.horizon }, uZenith: { value: sky.zenith },
    }]),
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
    defines: { ...(q.key === 'low' ? {} : { RIPPLES: 1, RICH: 1, ...(sea ? {} : { WAVES: 1 }) }), ...(sea ? { SEA: 1 } : {}) },
  });
  // merge() clones values: re-link the shared ones
  mat.uniforms.uTime = uTime;
  mat.uniforms.tN = { value: normals };
  mat.uniforms.uSun = { value: sky.sunDir };
  mat.uniforms.uHorizon = { value: sky.horizon };
  mat.uniforms.uZenith = { value: sky.zenith };
  mat.uniforms.uRip = FX.rip; mat.uniforms.uRipT = FX.ripT;
  if (sea) { const k = { night: 0.16, dusk: 0.6 }[ctx.settings.timeOfDay] || 1; for (const u of ['uDeep', 'uShallow']) mat.uniforms[u].value.multiplyScalar(k); mat.uniforms.tSea = { value: seaDepthMap(ctx, sea) }; mat.uniforms.uSeaSize = { value: new THREE.Vector2(MAP.size, half) }; }
  if (!geo) return buildWaterChunks(ctx, mat, W, stepX, stepZ);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 5;
  mesh.name = 'water';
  if (sea && ctx.settings.timeOfDay === 'cycle') mesh.onBeforeRender = () => { const k = 1 - 0.84 * (ctx.nightMix || 0); mat.uniforms.uDeep.value.set(sea.deep).multiplyScalar(k); mat.uniforms.uShallow.value.set(sea.shallow).multiplyScalar(k); };
  ctx.scene.add(mesh);
  return mesh;
}
