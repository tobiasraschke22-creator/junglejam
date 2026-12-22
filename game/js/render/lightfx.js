// Atmospheric extras (medium/high): soft sun shafts slanting through the canopy and floating dust
// motes around the player. Both wrap around the camera so they cost a single draw call each.
import * as THREE from 'three';
import { MAP_ID } from '../world/layout.js';

const SHAFT_V = /* glsl */`
attribute vec2 aCorner; attribute vec4 aInst; attribute vec3 aGround; // ground height + slope (dh/dx, dh/dz) below the shaft
uniform vec3 uCam; uniform vec3 uSunDir; uniform float uR, uTime;
varying vec2 vUv; varying float vI, vH, vNear;
#include <fog_pars_vertex>
void main() {
  vec2 o = aInst.xy * uR;
  vec2 b = floor((uCam.xz - o) / uR + 0.5) * uR + o;
  float dist = length(b - uCam.xz);
  float len = 30.0;
  vec3 base = vec3(b.x, aGround.x - 1.5, b.y);
  vec3 center = base + uSunDir * len * 0.5;
  vec3 v = normalize(uCam - center);
  vec3 right = normalize(cross(uSunDir, v));
  float w = aInst.z * (1.24 - 0.55*aCorner.y);
  vec3 wp = base + uSunDir * len * aCorner.y + right * w * aCorner.x;
  vH = wp.y - aGround.x - dot(aGround.yz, wp.xz - b);   // height above the ground plane
  vUv = vec2(aCorner.x * 0.5 + 0.5, aCorner.y);
  float tw = 0.6 + 0.4 * sin(uTime * 0.35 + aInst.w * 6.283);
  vI = tw * (1.0 - smoothstep(uR * 0.28, uR * 0.48, dist)) * smoothstep(3.0, 9.0, dist);
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  vNear = -mvPosition.z;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const SHAFT_F = /* glsl */`
uniform vec3 uColor; uniform float uTime, uShim; varying vec2 vUv; varying float vI, vH, vNear;
#include <fog_pars_fragment>
void main() {
  float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
  across = smoothstep(0.0, 1.0, across); across *= across;
  float along = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
  along *= smoothstep(2.0, 13.0, vNear);   // nothing right in front of the eyes: a near trunk would cut the card with a hard line
  along *= smoothstep(0.0, 3.0, vH);   // soft foot: the additive card must never be cut hard by the ground
  float gaps = 0.78 + 0.22*sin(vUv.x*31.0+sin(uTime*0.31)+vI*6.0);
  float drift=.83+.17*sin(vUv.x*17.+uTime*.43+vUv.y*1.7);
  float a = across * along * vI * 0.41 * gaps * drift;
  // golden hour: a slow shimmer along the beams plus a few gold glints drifting through them
  a *= 1.0 + uShim * (0.22 * sin(vUv.y * 21.0 - uTime * 1.4 + vUv.x * 9.0) * sin(vUv.y * 7.0 + uTime * 0.6) + 0.9 * pow(max(0.0, sin(vUv.y * 55.0 - uTime * 2.0 + vUv.x * 17.0)), 14.0));
  gl_FragColor = vec4(uColor, a);
  #include <fog_fragment>
}`;

const DUST_V = /* glsl */`
attribute vec4 aInst; uniform vec3 uCam; uniform float uR, uTime, uScale;
varying float vA;
void main() {
  vec3 o = aInst.xyz * uR;
  vec3 p = floor((uCam - o) / uR + 0.5) * uR + o;
  p += vec3(sin(uTime * 0.3 + aInst.w * 20.0), sin(uTime * 0.23 + aInst.w * 9.0) * 0.82, cos(uTime * 0.27 + aInst.w * 13.0)) * 0.6;
  float d = length(p - uCam);
  vA = (1.0 - smoothstep(uR * 0.25, uR * 0.5, d)) * (0.5 + 0.5 * sin(uTime * 0.8 + aInst.w * 40.0));
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uScale * 0.035 / max(0.3, -mv.z), 1.0, 5.0);
}`;
const DUST_F = /* glsl */`
varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float a = smoothstep(0.5, 0.0, length(c)) * vA * 0.55;
  gl_FragColor = vec4(mix(vec3(1.,.72,.38),vec3(1.,.97,.86),vA), a);
}`;

export function createLightFx(ctx, sunDir, uTime) {
  const q = ctx.quality;
  const group = new THREE.Group();
  group.name = 'lightfx';
  const R = 64;
  const parts = [];
  let ground = null, shafts = null;

  /** Ground below every shaft: read when a shaft wraps to a new place, plus one shaft per frame in turn (craters). */
  function followGround(cam) {
    const { inst, N, key } = shafts, H = (x, z) => ctx.physics.heightAt(x, z), D = 3;
    shafts.next = (shafts.next + 1) % N;
    let dirty = false;
    for (let i = 0; i < N; i++) {
      const ox = inst[i * 4] * R, oz = inst[i * 4 + 1] * R, kx = Math.floor((cam.x - ox) / R + 0.5), kz = Math.floor((cam.z - oz) / R + 0.5), k = kx + '/' + kz;
      if (key[i] === k && i !== shafts.next) continue;
      key[i] = k;
      const x = kx * R + ox, z = kz * R + oz;
      ground.setXYZ(i, H(x, z), (H(x + D, z) - H(x - D, z)) / (2 * D), (H(x, z + D) - H(x, z - D)) / (2 * D));
      dirty = true;
    }
    if (dirty) ground.needsUpdate = true;
  }

  // --- sun shafts
  {
    const N = q.key === 'high' ? 30 : 20;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
    g.setAttribute('aCorner', new THREE.Float32BufferAttribute([-1, 0, 1, 0, 1, 1, -1, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const inst = new Float32Array(N * 4);
    let s = 99;
    const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < N; i++) { inst[i * 4] = rnd(); inst[i * 4 + 1] = rnd(); inst[i * 4 + 2] = 2.2 + rnd() * 3.2; inst[i * 4 + 3] = rnd(); }
    g.setAttribute('aInst', new THREE.InstancedBufferAttribute(inst, 4));
    g.setAttribute('aGround', ground = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    shafts = { inst, N, key: new Array(N).fill(''), next: 0 };
    g.instanceCount = N;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    const mat = new THREE.ShaderMaterial({
      vertexShader: SHAFT_V, fragmentShader: SHAFT_F,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uCam: { value: new THREE.Vector3() }, uR: { value: R }, uTime: { value: 0 }, uColor: { value: ({ dusk: MAP_ID === 'berlin' ? new THREE.Color(1.0, 0.74, 0.34) : new THREE.Color(1.0, 0.6, 0.3), night: new THREE.Color(0.1, 0.14, 0.26) })[ctx.settings?.timeOfDay] || (MAP_ID === 'berlin' ? new THREE.Color(0.32, 0.32, 0.32) : new THREE.Color(1.0, 0.85, 0.55)) }, uSunDir: { value: new THREE.Vector3() }, uShim: { value: ctx.settings?.timeOfDay === 'dusk' ? 1 : 0 } }]),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: true,
    });
    mat.uniforms.uTime = uTime; mat.uniforms.uSunDir = { value: sunDir };
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false; m.renderOrder = 6;
    group.add(m); parts.push(mat);
  }

  // --- dust motes (high only)
  if (q.key === 'high') {
    const N = 260, Rd = 22;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
    const inst = new Float32Array(N * 4);
    let s = 4242;
    const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < inst.length; i++) inst[i] = rnd();
    g.setAttribute('aInst', new THREE.InstancedBufferAttribute(inst, 4));
    g.instanceCount = N;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    const mat = new THREE.ShaderMaterial({
      vertexShader: DUST_V, fragmentShader: DUST_F,
      uniforms: { uCam: { value: new THREE.Vector3() }, uR: { value: Rd }, uTime, uScale: { value: ctx.renderer.domElement.height } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false; pts.renderOrder = 7;
    group.add(pts); parts.push(mat);
  }
  ctx.scene.add(group);

  return {
    update() {
      if (group.visible) followGround(ctx.camera.position);
      for (const m of parts) {
        m.uniforms.uCam.value.copy(ctx.camera.position);
        if(m.uniforms.uSunDir)m.uniforms.uSunDir.value.copy(sunDir);
        if(m.uniforms.uColor&&ctx.settings.timeOfDay==='cycle')m.uniforms.uColor.value.copy(ctx.render.sun.color).multiplyScalar(1-.94*(ctx.nightMix||0));
        if (m.uniforms.uScale) m.uniforms.uScale.value = ctx.renderer.domElement.height;
      }
    },
  };
}
