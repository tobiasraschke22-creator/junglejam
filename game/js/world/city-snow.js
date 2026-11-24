// Snowfall for the winter map: camera-wrapped flakes (billboard quads, 1 draw call, analytic motion in the vertex shader).
// Not created on quality "low" (no extra draw call there; the snow cover itself is just ground / roof colour).
import * as THREE from 'three';
import { isHigh } from './qtier.js';

const VERT = /* glsl */`
attribute vec2 aCorner; attribute vec4 aInst;
uniform vec3 uCam; uniform float uTime, uR, uH, uK; uniform vec2 uWind;
varying float vA; varying vec2 vC;
void main() {
  vec2 o = aInst.xz * uR;
  vec2 b = floor((uCam.xz - o) / uR + 0.5) * uR + o;
  float speed = 0.9 + aInst.w * 0.9;
  float h = mod(aInst.y * uH - uTime * speed, uH);
  float ph = aInst.w * 40.0 + uTime * (0.6 + aInst.x);
  vec3 p = vec3(b.x + sin(ph) * 0.5, uCam.y - 4.0 + h, b.y + cos(ph * 0.8) * 0.5);
  p.xz += uWind * (h * 0.12);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float size = 0.03 + aInst.w * 0.035;
  mv.xy += aCorner * size * uK;
  float d = length(b - uCam.xz) / (uR * 0.5);
  vA = (1.0 - smoothstep(0.6, 1.0, d)) * smoothstep(0.4, 1.4, -mv.z);
  vC = aCorner;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */`
varying float vA; varying vec2 vC;
void main() {
  float a = (1.0 - smoothstep(0.35, 1.0, length(vC))) * vA * 0.85;
  if (a < 0.02) discard;
  gl_FragColor = vec4(0.94, 0.96, 1.0, a);
}`;

export function createSnow(ctx) {
  const q = ctx.quality;
  if (q.key === 'low') return null;
  const N = isHigh(q) ? 2200 : 1200, R = 22, H = 16;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  g.setAttribute('aCorner', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const inst = new Float32Array(N * 4);
  for (let i = 0; i < inst.length; i++) inst[i] = Math.random();
  g.setAttribute('aInst', new THREE.InstancedBufferAttribute(inst, 4));
  g.instanceCount = N;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const uTime = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    uniforms: { uCam: { value: new THREE.Vector3() }, uTime, uR: { value: R }, uH: { value: H }, uK: { value: 1 }, uWind: { value: new THREE.Vector2(0.6, 0.25) } },
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 9; mesh.name = 'snow';
  ctx.scene.add(mesh);
  return {
    setDensity(f) { g.instanceCount = Math.max(100, Math.floor(N * f)); },
    update(dt) { uTime.value += dt; mat.uniforms.uCam.value.copy(ctx.camera.position); },
  };
}
