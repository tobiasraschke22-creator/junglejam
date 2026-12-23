// Jungle ambient life in ONE Points mesh (one draw call, fully animated in the vertex shader, zero CPU per frame):
// a few birds circling high above the map (day / dusk, not in rain) and fireflies drifting around the camera
// (dusk / night). Not created on quality "low". Hidden (no draw call) while neither kind is active.
import * as THREE from 'three';
import { isHigh } from './qtier.js';
const VERT = /* glsl */`
attribute vec4 aP; attribute float aK;
uniform float uTime, uScale, uBird, uFly; uniform vec3 uCam;
varying float vK, vFlap, vA;
void main() {
  vec3 p; float size; vK = aK; vFlap = 0.0; vA = 1.0;
  if (aK < 0.5) {
    float hs = fract(aP.w * 7.3), sp = (0.10 + 0.06 * fract(aP.w * 3.1)) * (hs > 0.5 ? 1.0 : -1.0);
    float ang = aP.w * 6.2831 + uTime * sp;
    p = vec3(aP.x + cos(ang) * aP.z, 52.0 + 22.0 * hs + sin(uTime * 0.3 + aP.w * 9.0) * 3.0, aP.y + sin(ang) * aP.z);
    vFlap = sin(uTime * (5.0 + 2.0 * hs) + aP.w * 40.0) * 0.5 + 0.1;
    size = 2.4 * uScale; vA = uBird;
  } else {
    vec2 base = aP.xz * 40.0;
    vec2 off = mod(base - uCam.xz + vec2(sin(uTime * 0.21 + aP.w * 30.0), cos(uTime * 0.17 + aP.w * 20.0)) * 1.6, 40.0) - 20.0;
    p = vec3(uCam.x + off.x, uCam.y - 2.4 + aP.y * 3.4 + sin(uTime * 0.7 + aP.w * 50.0) * 0.4, uCam.z + off.y);
    float blink = smoothstep(0.35, 0.95, sin(uTime * 1.5 + aP.w * 80.0) * 0.5 + 0.5);
    vA = blink * uFly * (1.0 - smoothstep(10.0, 19.0, length(off)));
    size = 0.3 * uScale;
  }
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(size / max(0.5, -mv.z), 1.0, 44.0) * step(0.004, vA);
}`;

const FRAG = /* glsl */`
varying float vK, vFlap, vA;
void main() {
  vec2 c = gl_PointCoord - 0.5; vec2 v = vec2(c.x, -c.y);
  if (vK < 0.5) {
    float d = abs(v.y + 0.12 - abs(v.x) * vFlap * 1.4);
    float a = smoothstep(0.10, 0.04, d) * step(abs(v.x), 0.5) * vA;
    if (a < 0.05) discard;
    gl_FragColor = vec4(0.06, 0.06, 0.07, a);
  } else {
    float r = length(c) * 2.0, a = (1.0 - smoothstep(0.0, 1.0, r)); a = min(1.0, a * 1.6) * vA;
    if (a < 0.02) discard;
    gl_FragColor = vec4(1.0, 0.95, 0.4, a);
  }
  #include <colorspace_fragment>
}`;

export function createAmbientFx(ctx, atmo, weatherKind) {
  const q = ctx.quality;
  if (q.key === 'low') return null;
  const night = atmo.tod === 'night', dusk = atmo.tod === 'dusk';
  const birdOn = !night && weatherKind !== 'rain';
  const flyOn = night || dusk;
  if (!birdOn && !flyOn) return null;
  const nB = birdOn ? 6 : 0, nF = flyOn ? (isHigh(q) ? 70 : 42) : 0, N = nB + nF;
  let s = 987654;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const aP = new Float32Array(N * 4), aK = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const bird = i < nB;
    aK[i] = bird ? 0 : 1;
    if (bird) { aP[i * 4] = (rnd() - 0.5) * 120; aP[i * 4 + 1] = (rnd() - 0.5) * 120; aP[i * 4 + 2] = 22 + rnd() * 26; aP[i * 4 + 3] = rnd(); }
    else { aP[i * 4] = rnd(); aP[i * 4 + 1] = rnd(); aP[i * 4 + 2] = rnd(); aP[i * 4 + 3] = rnd(); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  geo.setAttribute('aP', new THREE.BufferAttribute(aP, 4));
  geo.setAttribute('aK', new THREE.BufferAttribute(aK, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const uniforms = { uTime: { value: 0 }, uScale: { value: 500 }, uBird: { value: birdOn ? 0.9 : 0 }, uFly: { value: night ? 1 : dusk ? 0.7 : 0 }, uCam: { value: new THREE.Vector3() } };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false });
  const flyMax = uniforms.uFly.value, pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; pts.name = 'ambient-life'; pts.renderOrder = 6;
  ctx.scene.add(pts);
  return {
    update(dt) {
      uniforms.uTime.value += dt;
      const cam = ctx.camera.position;
      uniforms.uCam.value.copy(cam);
      if (flyMax) uniforms.uFly.value = flyMax * Math.min(1, Math.max(0, (11 - cam.y + ctx.physics.heightAt(cam.x, cam.z)) / 5));   // fireflies stay near the ground
      // pixels per metre at distance 1 for the current view
      uniforms.uScale.value = ctx.renderer.domElement.height / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
    },
  };
}
