// Materials for baked vegetation (wind sway, cut-out leaves) and the near-camera grass blades.
import { bleedTexture } from './veg-trees.js';
import * as THREE from 'three';
import { MAP } from '../config.js';
import { FX, BEND_GLSL } from '../render/fxuniforms.js';
import { FEATURES } from './layout.js';
import { isHigh } from './qtier.js';

// Sun direction for the leaf translucency (medium+). The live vector of the atmosphere is plugged in by world/index.js.
const sunU = { value: new THREE.Vector3(0.35, 0.8, 0.45).normalize() };
export function setVegSun(v) { sunU.value = v; }
/** Looking towards the sun through foliage: leaves glow yellow-green (backlit), fades with the sun below the horizon. */
const TRANS_GLSL = `
{
  vec3 rdW = -vViewPosition * mat3(viewMatrix);
  rdW *= inversesqrt(max(dot(rdW, rdW), 1e-8));               // never normalize(0): NaN on Direct3D
  float trd = clamp(dot(rdW, uSunW), 0.0, 1.0);
  float tr = trd * trd * trd * clamp(uSunW.y * 5.0, 0.0, 1.0);   // plain products instead of pow(): no undefined corner cases
  totalEmissiveRadiance += clamp(diffuseColor.rgb, 0.0, 1.0) * vec3(0.95, 1.0, 0.32) * tr * 0.5;
}`;

export function makeVegMaterial(atlas, quality, uTime) {
  const m = new THREE.MeshLambertMaterial({
    map: atlas, vertexColors: true, side: THREE.DoubleSide,
    alphaTest: 0.5, alphaToCoverage: !!quality.antialias,
  });
  const bend = quality.key !== 'low';   // medium / high: low plants lean away from people and vehicles
  if (bend) m.customProgramCacheKey = () => 'js-veg-bend';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    if (bend) { sh.uniforms.uWalk = FX.walk; sh.uniforms.uSunW = sunU; }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSway; uniform float uTime;' + (bend ? BEND_GLSL : ''))
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  float ph = position.x * 0.21 + position.z * 0.17;
  float gust = 0.6 + 0.8 * (sin(uTime * 0.6 + position.x * 0.04 + position.z * 0.03) * 0.5 + 0.5);
  float w1 = sin(uTime * 1.9 + ph), w2 = sin(uTime * 3.3 + ph * 1.7 + 1.3);
  transformed.x += (w1 * 0.6 + w2 * 0.4) * aSway * gust;
  transformed.z += (cos(uTime * 1.6 + ph * 1.3) * 0.7 + w2 * 0.3) * aSway * gust;
${bend ? `  { // colour variety: dry / lush patches across the canopy, low-frequency in world space
    // folded into the vertex colour (no own varying: an extra custom varying broke the leaf colours on Direct3D, Windows 1.0.12)
    // Broad travelling gusts, then a smaller flutter at the tips.
    float pulse=smoothstep(.35,1.,sin(ph*.37-uTime*.91));
    float flex=clamp(aSway*3.,0.,1.);
    transformed.xz+=vec2(.72,.32)*aSway*pulse;
    transformed.y+=aSway*flex*(.19*sin(uTime*5.2+ph*2.)-.21*pulse);
    float crown=smoothstep(1.,13.,position.y);
    vColor.rgb*=mix(vec3(.78,.93,1.08),vec3(1.19,1.06,.78),crown)*(.96+.09*pulse*flex);
    float n1 = sin(position.x * 0.23 + position.z * 0.31 + sin(position.z * 0.17) * 2.0), n2 = sin(position.x * 0.11 - position.z * 0.19 + 1.7);
    vColor = clamp(vColor, 0.0, 1.5) * clamp(mix(vec3(1.0), vec3(1.14, 1.04, 0.72), smoothstep(0.45, 0.95, n1 * 0.5 + 0.5) * 0.55) * (0.93 + 0.09 * n2), 0.0, 1.5);
  }
` : ''}${bend ? `  if (aSway > 0.0) { vec2 jb = jsBend(position, min(aSway * 4.0, 1.0)); transformed.x += jb.x; transformed.z += jb.y; }` : ''}
}`);
    // soft light bleeding through leaves + ambient bounce so shadowed foliage stays green
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(0.10, 0.15, 0.05);' + (bend ? TRANS_GLSL : ''));
    if (bend) sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSunW;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = clamp(diffuseColor.rgb, 0.0, 1.5);');   // leaf albedo never signed / absurd
  };
  return m;
}

/** Grass card: many thin curved blades; red = brightness of the blade, alpha = blade. */
function grassCardTexture() {
  const W = 256, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); let s = 77; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 92; i++) {
    const x = 14 + rnd() * (W - 28), h = H * (0.35 + 0.63 * rnd()) * (1 - Math.abs(x / W - 0.5) * 0.7), lean = (rnd() - 0.5) * 60, w = 1.6 + rnd() * 2, k = Math.round(90 + 150 * (i / 92) * (0.6 + 0.4 * rnd()));
    g.fillStyle = `rgb(${k},${k},${k})`; g.beginPath(); g.moveTo(x - w, H); g.quadraticCurveTo(x - w * 0.6 + lean * 0.25, H - h * 0.6, x + lean, H - h); g.quadraticCurveTo(x + w * 0.6 + lean * 0.25, H - h * 0.6, x + w, H); g.fill();
  }
  return bleedTexture(g.getImageData(0, 0, W, H).data, W, H, [150, 150, 150]);
}

/**
 * Grass blades around the camera: one InstancedBufferGeometry whose instances wrap around the
 * camera in a toroidal grid. Height and density come from a float data texture (height, mask).
 */
export function makeGrass(count, quality, terrain, uTime) {
  const cards = !!FEATURES.grassCards;                         // map hook: dense tufts (2 crossed cards, many thin blades) instead of single blades
  const R = cards ? (isHigh(quality) ? 44 : 34) : isHigh(quality) ? 30 : 24;   // side of the wrapped square, metres
  count = Math.floor(count * (cards ? 0.3 : isHigh(quality) ? 0.45 : 0.55));
  const g = new THREE.InstancedBufferGeometry();
  if (cards) {                                                 // position = (side -1..1, height 0..1, card 0 / 1)
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0, -1, 0, 1, 1, 0, 1, 1, 1, 1, -1, 1, 1], 3));
    g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  } else {
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -0.7, 0.5, 0, 0.7, 0.5, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  }
  const inst = new Float32Array(count * 4), v = new Float32Array(count);
  let s = 12345;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < count; i++) { inst[i * 4] = rnd(); inst[i * 4 + 1] = rnd(); inst[i * 4 + 2] = rnd() * 6.283; inst[i * 4 + 3] = rnd(); v[i] = rnd(); }
  g.setAttribute('aInst', new THREE.InstancedBufferAttribute(inst, 4));
  g.setAttribute('aVar', new THREE.InstancedBufferAttribute(v, 1));
  g.instanceCount = count;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);

  const uniforms = {
    uTime, uCam: { value: new THREE.Vector3() }, uR: { value: R },
    tH: { value: terrain.dataTex }, uHalf: { value: MAP.size / 2 / (terrain.gridStep || 1) }, uN: { value: MAP.size / (terrain.gridStep || 1) + 1 }, uIS: { value: 1 / (terrain.gridStep || 1) },   // uIS: 1 / grid spacing (0.5 on 3-km maps)
    uWalk: FX.walk, uSunW: sunU,
    uGT: { value: new THREE.Vector3(...(FEATURES.grassTint || [1, 1, 1])) },   // map hook: dry steppe colour (Gebirge)
  };
  const bend = quality.key !== 'low';
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, color: 0xffffff });
  if (cards) {
    mat.alphaTest = 0.35; uniforms.tCard = { value: grassCardTexture() };
    if (terrain.uniforms.uGroundTint) { uniforms.uGroundTint = terrain.uniforms.uGroundTint; uniforms.uGroundSize = terrain.uniforms.uGroundSize; }
  }
  const tint = !!uniforms.uGroundTint;
  mat.customProgramCacheKey = () => 'js-grass' + (bend ? '-bend' : '') + (cards ? '-cards' : '') + (tint ? '-tint' : '');
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aInst; attribute float aVar;
uniform float uTime, uR, uHalf, uN, uIS; uniform vec3 uCam, uGT; uniform highp sampler2D tH;
varying vec3 vGC; varying float vGY;${cards ? ' varying vec2 vCard;' : ''}${tint ? ' uniform sampler2D uGroundTint; uniform float uGroundSize;' : ''}${bend ? BEND_GLSL : ''}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', `
vec2 o = aInst.xy * uR;
vec2 base = floor((uCam.xz - o) / uR + 0.5) * uR + o;
float dist = length(base - uCam.xz);
float fade = 1.0 - smoothstep(uR * 0.30, uR * 0.47, dist);
vec2 gp = clamp(base * uIS + uHalf, vec2(0.0), vec2(uN - 2.0));
ivec2 i0 = ivec2(floor(gp)); vec2 f = fract(gp);
vec2 a00 = texelFetch(tH, i0, 0).rg, a10 = texelFetch(tH, i0 + ivec2(1, 0), 0).rg;
vec2 a01 = texelFetch(tH, i0 + ivec2(0, 1), 0).rg, a11 = texelFetch(tH, i0 + ivec2(1, 1), 0).rg;
vec2 hm = mix(mix(a00, a10, f.x), mix(a01, a11, f.x), f.y);
float hh = (0.32 + 0.5 * aInst.w) * fade * smoothstep(0.12, 0.5, hm.y + (aVar - 0.5) * 0.3);
float ca = cos(aInst.z), sa = sin(aInst.z);
float y = position.y;
float sway = (sin(uTime * 2.1 + base.x * 0.45 + base.y * 0.37) * 0.6 + sin(uTime * 3.4 + base.y * 0.8) * 0.4) * 0.09 * y * y;
vec3 transformed = vec3(base.x + ca * position.x * 0.05 * (1.0 - y * 0.55) + sa * (y * y * 0.16 * aVar + sway),
                        hm.x + y * hh - 0.03,
                        base.y - sa * position.x * 0.05 * (1.0 - y * 0.55) + ca * (y * y * 0.16 * aVar + sway));
${cards ? `{
  float an = aInst.z + position.z * 1.5708, w = 0.34 + 0.2 * aVar;
  vec2 side = vec2(cos(an), -sin(an)) * position.x * w, lean = vec2(sa, ca) * (y * y * 0.14 * aVar + sway);
  hh = (0.26 + 0.34 * aInst.w) * smoothstep(0.0, 0.35, fade) * smoothstep(0.12, 0.5, hm.y + (aVar - 0.5) * 0.3);
  vec2 q = clamp((base + side) * uIS + uHalf, vec2(0.0), vec2(uN - 2.0)), slope = vec2(a10.x - a00.x, a01.x - a00.x);   // foot follows the slope
  transformed = vec3(base.x + side.x + lean.x, hm.x + dot(side * uIS, slope) + y * hh - 0.04, base.y + side.y + lean.y);
  vCard = vec2(position.x * 0.5 + 0.5, y);
}` : ''}
${bend ? `vec2 jb = jsBend(vec3(base.x, hm.x, base.y), y * y * 1.3 + y * 0.4);
transformed.x += jb.x; transformed.z += jb.y; transformed.y -= length(jb) * 0.35;` : ''}
vGC = mix(vec3(0.025, 0.05, 0.012), mix(vec3(0.07, 0.14, 0.025), vec3(0.13, 0.20, 0.04), aVar), y) * (0.75 + 0.5 * fract(aInst.w * 7.0)) * uGT;
vGY = y;
${bend ? `{ // meadow patches (lush / dry) and soft, lighter blade tips
  float pv = sin(base.x * 0.045 + sin(base.y * 0.031) * 2.0) * sin(base.y * 0.052 + 1.3) * 0.5 + 0.5;
  vGC *= mix(vec3(0.92, 1.05, 0.9), vec3(1.15, 1.02, 0.78), smoothstep(0.3, 0.75, pv));
  vGC = mix(vGC, vGC * vec3(1.5, 1.45, 1.1) + vec3(0.012, 0.016, 0.0), y * y * 0.6);
}` : ''}
${tint ? `{ // roots take the ground colour of the map, tips stay grass: no hard edge between ground and grass
  vec3 gt = textureLod(uGroundTint, base / uGroundSize + 0.5, 0.0).rgb;
  vec3 own = mix(vec3(0.10, 0.15, 0.045), vec3(0.24, 0.22, 0.085), aVar) * (0.8 + 0.4 * fract(aInst.w * 7.0));
  vGC = mix(gt * 0.62, mix(gt * 1.1, own, 0.5), y);
}` : ''}
`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGC; varying float vGY;' + (cards ? 'varying vec2 vCard; uniform sampler2D tCard;' : '') + (bend ? 'uniform vec3 uSunW;' : ''))
      .replace('#include <color_fragment>', cards ? 'vec4 cc = texture2D(tCard, vCard); diffuseColor.rgb *= vGC * (0.55 + 0.9 * cc.r); diffuseColor.a = cc.a;' : 'diffuseColor.rgb *= vGC;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (bend ? 'totalEmissiveRadiance += diffuseColor.rgb * vec3(0.08, 0.12, 0.03) * vGY;' + TRANS_GLSL : ''))
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.name = 'grass';
  if (cards) mesh.receiveShadow = !!quality.shadows;   // tree shadows fall on the grass, not only on the bare ground between it
  return { mesh, uniforms, R };
}
