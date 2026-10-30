// Sky dome (gradient, sun, drifting clouds), humid jungle haze (exponential fog),
// light tuning and an underwater tint. Tropical late-morning look.
import * as THREE from 'three';
import { MAP } from '../config.js';
import { RIVER, riverDist } from '../world/layout.js';

const VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww * vec4(1.0, 1.0, 0.99999, 1.0);
}`;

const FRAG = /* glsl */`
uniform vec3 uSun, uSunCol, uHorizon, uZenith;
uniform float uTime, uOver, uFlash;
varying vec3 vDir;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += vn(p) * a; p = p * 2.07 + 11.3; a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(vDir);
  float e = d.y;
  vec3 col = mix(uHorizon, uZenith, pow(clamp(e, 0.0, 1.0), 0.42));
  float s = max(dot(d, uSun), 0.0);
  col += uSunCol * (pow(s, 2200.0) * 14.0 + pow(s, 90.0) * 0.45 + pow(s, 7.0) * 0.12) * (1.0 - uOver);
  float cc = 0.5;
  if (e > 0.0) {
    vec2 uv = d.xz / (e + 0.14) * 0.62 + vec2(uTime * 0.006, uTime * 0.002);
    float c = fbm(uv);
    cc = c;
    float cl = smoothstep(0.50 - 0.5 * uOver, 0.82 - 0.3 * uOver, c) * smoothstep(0.0, 0.22, e);
    float lit = 0.80 + 0.35 * pow(s, 3.0);
    vec3 ccol = mix(vec3(0.72, 0.78, 0.82), vec3(1.0, 0.98, 0.93), smoothstep(0.55, 0.9, c)) * lit;
    ccol *= 1.0 - 0.5 * uOver;
    col = mix(col, ccol, cl * (0.78 + 0.2 * uOver));
  }
  col += vec3(0.75, 0.82, 1.0) * uFlash * (0.5 + cc);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function buildAtmosphere(ctx, uTime) {
  const { scene, camera, render } = ctx;
  const q = ctx.quality;

  const sunDir = new THREE.Vector3(0.8, 0.58, -0.18).normalize();
  const horizon = new THREE.Color(0xb4cdbf);
  const zenith = new THREE.Color(0x3d7ec2);
  const sunCol = new THREE.Color(1.0, 0.88, 0.66);

  // --- fog / background
  const dens = 1.55 / q.viewDist;
  scene.fog = new THREE.FogExp2(horizon.clone().multiplyScalar(0.98), dens);
  scene.background = horizon; // shared: weather changes the colour in place
  camera.far = q.key === 'low' ? q.viewDist * 0.88 : q.viewDist;
  camera.updateProjectionMatrix();

  // --- lights
  render.sun.position.copy(sunDir).multiplyScalar(110);
  render.sun.color.setRGB(1.0, 0.93, 0.78);
  render.sun.intensity = 3.1;
  render.hemi.color.set(0xb8d8f4);
  render.hemi.groundColor.set(0x56683a);
  render.hemi.intensity = 1.55;
  ctx.renderer.toneMappingExposure = 0.92;
  render.sun.shadow.bias = -0.0008;
  render.sun.shadow.normalBias = 0.14;
  render.sunOffset = null; // let followShadow re-read the offset from the new sun position

  // --- sky dome
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, depthWrite: false, fog: false,
    uniforms: { uSun: { value: sunDir }, uSunCol: { value: sunCol }, uHorizon: { value: horizon }, uZenith: { value: zenith }, uTime, uOver: { value: 0 }, uFlash: { value: 0 } },
    side: THREE.BackSide,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), mat);
  sky.frustumCulled = false;
  sky.renderOrder = 10; // after opaque geometry: early-z removes hidden sky pixels
  sky.name = 'sky';
  scene.add(sky);

  let baseDens = dens, viewScale = 1;
  const uwColor = new THREE.Color(0x14382e);
  let under = false;
  const hBase = horizon.clone(), zBase = zenith.clone();
  const hGrey = new THREE.Color(0x7b8786), zGrey = new THREE.Color(0x4c5862);
  const SUN0 = 3.1, HEMI0 = 1.55;
  const hemiSky0 = render.hemi.color.clone(), hemiSkyGrey = new THREE.Color(0x9aa8b4);
  let over = 0, flash = 0;
  const fogFromSky = () => { scene.fog.color.copy(horizon).multiplyScalar(0.98); scene.fog.density = baseDens * (1 + 1.2 * over) * (1 + flash * 0.1); };
  /** Governor: shorten the view (camera far + denser fog so the cut-off is hidden). */
  function setViewScale(s) {
    viewScale = s;
    camera.far = (q.key === 'low' ? q.viewDist * 0.88 : q.viewDist) * s;
    camera.updateProjectionMatrix();
    baseDens = dens / s;
    if (!under) fogFromSky();
  }
  /** over: 0 clear .. 1 overcast storm; flash: lightning 0..1. */
  function setWeather(o, f = 0) {
    over = o; flash = f;
    horizon.copy(hBase).lerp(hGrey, over);
    zenith.copy(zBase).lerp(zGrey, over);
    if (flash > 0) { horizon.r += flash * 0.35; horizon.g += flash * 0.38; horizon.b += flash * 0.42; zenith.r += flash * 0.3; zenith.g += flash * 0.33; zenith.b += flash * 0.4; }
    mat.uniforms.uOver.value = over; mat.uniforms.uFlash.value = flash;
    if (!under) fogFromSky();
    render.sun.intensity = SUN0 * (1 - 0.82 * over) + flash * 5;
    render.hemi.intensity = HEMI0 * (1 - 0.18 * over) + flash * 2.4;
    render.hemi.color.copy(hemiSky0).lerp(hemiSkyGrey, over);
  }

  return {
    sunDir, horizon, zenith, sky, setWeather, setViewScale,
    update(dt) {
      sky.position.copy(camera.position);
      const cp = camera.position;
      const nowUnder = cp.y < MAP.waterLevel - 0.04 && riverDist(cp.x, cp.z) < RIVER.halfWidth + RIVER.bankWidth;
      if (nowUnder !== under) {
        under = nowUnder;
        if (under) { scene.fog.color.copy(uwColor); scene.fog.density = 0.16; scene.background = uwColor; }
        else { fogFromSky(); scene.background = horizon; }
      }
    },
  };
}
