// Sky dome (gradient, sun, drifting clouds), humid jungle haze (exponential fog),
// light tuning and an underwater tint. Tropical late-morning look.
import * as THREE from 'three';
import { MAP } from '../config.js';
import { RIVER, riverDist, MAP_ID, FEATURES } from '../world/layout.js';
import { getGrade, installChunkGrade } from './grade.js';
import { createBlobShadows } from './blobshadow.js';

const VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww * vec4(1.0, 1.0, 0.99999, 1.0);
}`;

const FRAG = /* glsl */`
uniform vec3 uSun, uSunCol, uHorizon, uZenith;
uniform float uTime, uOver, uFlash, uNight;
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
  col += uSunCol * (pow(s, 2200.0) * 14.0 * (1.0 - uNight) + pow(s, 90.0) * 0.45 + pow(s, 7.0) * 0.12) * (1.0 - uOver);
  float cc = 0.5;
  if (uNight > 0.01) {
    // stars (cell-hashed points, twinkling) and a moon disc at the light direction
    vec3 sp = d * 260.0;
    vec3 cell = floor(sp), fr = fract(sp) - 0.5;
    float h = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    float st = step(0.987, h) * smoothstep(0.34, 0.0, length(fr)) * (0.55 + 0.45 * sin(uTime * 2.0 + h * 90.0));
    col += vec3(0.85, 0.9, 1.0) * st * smoothstep(0.02, 0.25, e) * uNight * (1.0 - uOver * 0.95);
    float md = smoothstep(0.99935, 0.99965, s);
    col += vec3(0.82, 0.88, 1.0) * md * 2.2 * uNight * (1.0 - uOver * 0.8);
    col += vec3(0.35, 0.45, 0.7) * pow(s, 60.0) * 0.5 * uNight * (1.0 - uOver);
  }
  if (e > 0.0) {
    vec2 uv = d.xz / (e + 0.14) * 0.62 + vec2(uTime * 0.006, uTime * 0.002);
    float c = fbm(uv);
    cc = c;
    float cl = smoothstep(0.50 - 0.5 * uOver, 0.82 - 0.3 * uOver, c) * smoothstep(0.0, 0.22, e);
    float lit = 0.80 + 0.35 * pow(s, 3.0);
    vec3 ccol = mix(vec3(0.72, 0.78, 0.82), vec3(1.0, 0.98, 0.93), smoothstep(0.55, 0.9, c)) * lit;
    ccol *= (1.0 - 0.5 * uOver) * (1.0 - 0.93 * uNight);
    col = mix(col, ccol, cl * (0.78 + 0.2 * uOver));
  }
  col += vec3(0.75, 0.82, 1.0) * uFlash * (0.5 + cc);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Time-of-day presets. */
const TOD = {
  day: {
    dir: [0.8, 0.58, -0.18], sunCol: 0xffe0a8, light: [1.0, 0.93, 0.78], sun: 3.1, hemi: 1.55, hemiSky: 0xb8d8f4, hemiGround: 0x56683a,
    horizon: 0xb4cdbf, zenith: 0x3d7ec2, greyH: 0x7b8786, greyZ: 0x4c5862, greySky: 0x9aa8b4, exposure: 0.92, fog: 1, night: 0, bright: 1, shadows: true,
  },
  dusk: {
    dir: [0.9, 0.17, -0.38], sunCol: 0xff8a40, light: [1.0, 0.56, 0.3], sun: 2.5, hemi: 1.05, hemiSky: 0xf0a888, hemiGround: 0x3c3a2c,
    horizon: 0xe29a72, zenith: 0x4b5f9c, greyH: 0x8a6e66, greyZ: 0x3e4260, greySky: 0x8c7f88, exposure: 1.0, fog: 1.45, night: 0, bright: 0.7, shadows: true,
  },
  night: {
    dir: [-0.5, 0.66, 0.35], sunCol: 0x9fb4ff, light: [0.5, 0.64, 1.0], sun: 1.0, hemi: 0.62, hemiSky: 0x4a6ca8, hemiGround: 0x142018,
    horizon: 0x0d1830, zenith: 0x040a1c, greyH: 0x0b121e, greyZ: 0x04070e, greySky: 0x34445c, exposure: 1.38, fog: 1.35, night: 1, bright: 0.28, shadows: false,
  },
};

/** Berlin: grey concrete bounce light and a paler, hazier horizon instead of the green jungle tones. */
const CITY_TOD = {
  day: { hemiSky: 0xb4cce8, hemiGround: 0x908d88, horizon: 0xc3cacf, greyH: 0x858b90, fog: 1.05 },
  // golden hour: sun lower (long shadows), amber light, warm sky fill
  dusk: { dir: [0.92, 0.13, -0.36], sunCol: 0xffc468, light: [1.0, 0.7, 0.4], sun: 2.7, hemiSky: 0xf0c4a6, hemiGround: 0x5a5250, horizon: 0xe0a070, fog: 1.3 },
  night: { hemiGround: 0x232a36, fog: 1.2 },
};

export function buildAtmosphere(ctx, uTime) {
  const { scene, camera, render } = ctx;
  let mat0Night = 0;
  const q = ctx.quality;

  const todKey = ['dusk', 'night'].includes(ctx.settings?.timeOfDay) ? ctx.settings.timeOfDay : 'day';
  const P = MAP_ID === 'berlin' ? { ...TOD[todKey], ...CITY_TOD[todKey] } : { ...TOD[todKey], ...(FEATURES.tod?.[todKey] || {}) };   // FEATURES.tod: per-map sky / light overrides (Gebirge)
  const sunDir = new THREE.Vector3(...P.dir).normalize();
  const horizon = new THREE.Color(P.horizon);
  const zenith = new THREE.Color(P.zenith);
  const sunCol = new THREE.Color(P.sunCol);

  // --- fog / background
  const dens = 1.55 * P.fog / q.viewDist;
  scene.fog = new THREE.FogExp2(horizon.clone().multiplyScalar(0.98), dens);
  scene.background = horizon; // shared: weather changes the colour in place
  camera.far = q.key === 'low' ? q.viewDist * 0.88 : q.viewDist;
  camera.updateProjectionMatrix();

  // --- lights
  render.sun.position.copy(sunDir).multiplyScalar(110);
  render.sun.color.setRGB(...P.light);
  render.sun.intensity = P.sun;
  render.hemi.color.set(P.hemiSky);
  render.hemi.groundColor.set(P.hemiGround);
  render.hemi.intensity = P.hemi;
  ctx.renderer.toneMappingExposure = P.exposure;
  if (MAP_ID === 'berlin' && q.key !== 'low') { ctx.renderer.toneMapping = THREE.AgXToneMapping; ctx.renderer.toneMappingExposure = P.exposure * 1.12; } // softer shoulder + less saturation for the grey city (low keeps ACES)
  render.grade = getGrade(MAP_ID, todKey); // high: applied inside OutputPass (postfx.js); medium: baked into the tone-mapping chunk; low: none
  if (q.key === 'medium') installChunkGrade(render.grade);
  if (!P.shadows && q.key !== 'high') render.sun.castShadow = false; // moonlight only casts shadows on high
  mat0Night = P.night;
  render.sun.shadow.bias = -0.0008;
  render.sun.shadow.normalBias = 0.14;
  render.sunOffset = null; // let followShadow re-read the offset from the new sun position

  // --- sky dome
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, depthWrite: false, fog: false,
    uniforms: { uSun: { value: sunDir }, uSunCol: { value: sunCol }, uHorizon: { value: horizon }, uZenith: { value: zenith }, uTime, uOver: { value: 0 }, uFlash: { value: 0 }, uNight: { value: 0 } },
    side: THREE.BackSide,
  });
  mat.uniforms.uNight.value = mat0Night;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), mat);
  sky.frustumCulled = false;
  sky.renderOrder = 10; // after opaque geometry: early-z removes hidden sky pixels
  sky.name = 'sky';
  scene.add(sky);

  const blobs = q.key !== 'high' ? createBlobShadows(ctx) : null; // contact shadows where there are no (or only far) sun shadows

  let baseDens = dens, viewScale = 1;
  const uwColor = new THREE.Color(0x14382e);
  let under = false;
  const hBase = horizon.clone(), zBase = zenith.clone();
  const hGrey = new THREE.Color(P.greyH), zGrey = new THREE.Color(P.greyZ);
  const SUN0 = P.sun, HEMI0 = P.hemi;
  const hemiSky0 = render.hemi.color.clone(), hemiSkyGrey = new THREE.Color(P.greySky);
  let over = 0, flash = 0;
  const fogFromSky = () => { scene.fog.color.copy(horizon).multiplyScalar(0.98); scene.fog.density = baseDens * (1 + 0.7 * over) * (1 + flash * 0.1); };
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
    horizon.copy(hBase).lerp(hGrey, over * 0.8);
    zenith.copy(zBase).lerp(zGrey, over * 0.8);
    if (flash > 0) { horizon.r += flash * 0.35; horizon.g += flash * 0.38; horizon.b += flash * 0.42; zenith.r += flash * 0.3; zenith.g += flash * 0.33; zenith.b += flash * 0.4; }
    mat.uniforms.uOver.value = over; mat.uniforms.uFlash.value = flash;
    if (!under) fogFromSky();
    render.sun.intensity = SUN0 * (1 - 0.68 * over) + flash * 5;
    render.hemi.intensity = HEMI0 * (1 + 0.1 * over) + flash * 2.4;
    render.hemi.color.copy(hemiSky0).lerp(hemiSkyGrey, over);
  }

  return {
    sunDir, horizon, zenith, sky, setWeather, setViewScale, blobs,
    tod: todKey, bright: P.bright, sunTint: new THREE.Color(P.sunCol), night: P.night,
    update(dt) {
      sky.position.copy(camera.position);
      blobs?.update(dt);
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
