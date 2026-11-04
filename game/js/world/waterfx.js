// Water reactions: explosion splash columns, expanding ripple rings with foam, and small
// splashes where bullets hit the river. Two pooled draw calls (ripples + spray particles).
import * as THREE from 'three';
import { MAP } from '../config.js';
import { RIVER, riverX } from './layout.js';
import { FX, RIPPLES } from '../render/fxuniforms.js';

const RIPPLE_V = /* glsl */`
attribute vec2 aCorner; attribute vec4 aInst; // x, z, birth, maxRadius
varying vec2 vC; varying float vAge; varying float vLife;
uniform float uTime, uY;
void main() {
  vC = aCorner;
  float life = 1.1 + aInst.w * 0.45;
  vLife = life; vAge = (uTime - aInst.z) / life;
  float s = vAge > 0.0 && vAge < 1.0 ? aInst.w : 0.0;
  vec3 p = vec3(aInst.x + aCorner.x * s, uY, aInst.y + aCorner.y * s);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const RIPPLE_F = /* glsl */`
varying vec2 vC; varying float vAge; varying float vLife;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  float d = length(vC);
  if (d > 1.0 || vAge < 0.0 || vAge > 1.0) discard;
  float k = vAge, r = 1.0 - (1.0 - k) * (1.0 - k);
  float band = smoothstep(r - 0.14, r - 0.03, d) * (1.0 - smoothstep(r - 0.03, r + 0.02, d));
  float r2 = r * 0.62;
  float band2 = smoothstep(r2 - 0.1, r2 - 0.02, d) * (1.0 - smoothstep(r2 - 0.02, r2 + 0.02, d));
  float fade = (1.0 - k) * (1.0 - k);
  float n = 0.5 + 0.25 * sin(vC.x * 21.0 + vC.y * 7.0) + 0.25 * sin(vC.y * 17.0 - vC.x * 9.0);
  float foam = (1.0 - smoothstep(0.0, 0.32 + 0.25 * k, d + (n - 0.5) * 0.12)) * pow(1.0 - k, 1.6);
  float a = clamp(band * 0.55 * fade + band2 * 0.35 * fade + foam * 0.75, 0.0, 0.9);
  if (a < 0.01) discard;
  gl_FragColor = vec4(vec3(0.86, 0.93, 0.95), a);
  #include <colorspace_fragment>
}`;

const SPRAY_V = /* glsl */`
attribute vec2 aSA; varying float vA; uniform float uScale;
void main() {
  vA = aSA.y;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSA.y > 0.0 ? clamp(uScale * aSA.x / max(0.5, -mv.z), 1.0, 40.0) : 0.0;
}`;
const SPRAY_F = /* glsl */`
varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float a = smoothstep(0.5, 0.15, length(c)) * vA;
  if (a < 0.02) discard;
  gl_FragColor = vec4(vec3(0.9, 0.95, 0.97), a);
  #include <colorspace_fragment>
}`;

export function createWaterFx(ctx, uTimeShared) {
  const q = ctx.quality;
  const Y = MAP.waterLevel + 0.025;
  const isWater = (x, z) => Math.abs(x - riverX(z)) < RIVER.halfWidth + RIVER.bankWidth + 1 && ctx.physics.heightAt(x, z) < MAP.waterLevel - 0.02;

  // ---------------- ripple rings (one instanced draw call)
  const NR = q.key === 'low' ? 24 : q.key === 'medium' ? 36 : 52; // incl. rain drops
  const rg = new THREE.InstancedBufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  rg.setAttribute('aCorner', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2));
  rg.setIndex([0, 1, 2, 0, 2, 3]);
  const inst = new Float32Array(NR * 4);
  for (let i = 0; i < NR; i++) inst[i * 4 + 2] = -1e4;
  const instAttr = new THREE.InstancedBufferAttribute(inst, 4);
  rg.setAttribute('aInst', instAttr);
  rg.instanceCount = NR;
  rg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const rippleMat = new THREE.ShaderMaterial({
    vertexShader: RIPPLE_V, fragmentShader: RIPPLE_F, uniforms: { uTime: { value: 0 }, uY: { value: Y } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const ripples = new THREE.Mesh(rg, rippleMat);
  ripples.frustumCulled = false; ripples.renderOrder = 6; ripples.visible = false; ripples.name = 'ripples';
  ctx.scene.add(ripples);
  let rHead = 0, rUntil = 0, clock = 0;

  let wHead = 0;
  function ripple(x, z, radius, bend = true) {
    if (bend && q.key !== 'low') { FX.rip.value[wHead].set(x, z, clock, radius); wHead = (wHead + 1) % RIPPLES; }   // the river shader bends the reflection there
    const i = rHead; rHead = (rHead + 1) % NR;
    inst[i * 4] = x; inst[i * 4 + 1] = z; inst[i * 4 + 2] = clock; inst[i * 4 + 3] = radius;
    instAttr.needsUpdate = true;
    rUntil = Math.max(rUntil, clock + 1.1 + radius * 0.45);
    ripples.visible = true;
  }

  // ---------------- spray particles (one Points draw call)
  const N = q.key === 'low' ? 110 : 220;
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), sa = new Float32Array(N * 2), life = new Float32Array(N), maxLife = new Float32Array(N), size = new Float32Array(N);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pg.setAttribute('aSA', new THREE.BufferAttribute(sa, 2));
  pg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const sprayMat = new THREE.ShaderMaterial({ vertexShader: SPRAY_V, fragmentShader: SPRAY_F, uniforms: { uScale: { value: 400 } }, transparent: true, depthWrite: false });
  const spray = new THREE.Points(pg, sprayMat);
  spray.frustumCulled = false; spray.renderOrder = 7; spray.visible = false; spray.name = 'spray';
  ctx.scene.add(spray);
  let pHead = 0;

  function emit(x, y, z, vx, vy, vz, s, l) {
    const i = pHead; pHead = (pHead + 1) % N;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
    size[i] = s; maxLife[i] = life[i] = l;
    sa[i * 2] = s; sa[i * 2 + 1] = 1;
    spray.visible = true;
  }

  function splash(x, z, power) { // power ~ 1 (bullet 0.15 .. big explosion 1.6)
    const col = Math.round(18 * power), ring = Math.round(14 * power);
    for (let k = 0; k < col; k++) { // the rising column
      const a = Math.random() * 6.283, r = Math.random() * 0.5 * power;
      emit(x + Math.cos(a) * r, Y, z + Math.sin(a) * r, Math.cos(a) * (0.5 + Math.random()) * power, (5 + Math.random() * 7) * Math.sqrt(power), Math.sin(a) * (0.5 + Math.random()) * power, (0.17 + Math.random() * 0.2) * (0.4 + power * 0.6), 0.9 + Math.random() * 0.8);
    }
    for (let k = 0; k < ring; k++) { // outward droplets
      const a = Math.random() * 6.283, sp = (2.5 + Math.random() * 4) * power;
      emit(x, Y + 0.1, z, Math.cos(a) * sp, (2 + Math.random() * 4) * power, Math.sin(a) * sp, 0.09 + Math.random() * 0.09, 0.7 + Math.random() * 0.7);
    }
  }

  function onExplosion(e) {
    const p = e.position, R = e.radius ?? 5;
    if (Math.abs(p.y - MAP.waterLevel) > 2.2 || !isWater(p.x, p.z)) return;
    const pw = Math.min(1.7, 0.7 + R * 0.1);
    splash(p.x, p.z, pw);
    ripple(p.x, p.z, Math.min(14, R * 1.15));
    ripple(p.x + (Math.random() - 0.5) * 1.5, p.z + (Math.random() - 0.5) * 1.5, Math.min(9, R * 0.7));
  }

  function onShot(e) {
    const o = e.origin, d = e.dir;
    if (!o || !d || d.y > -0.015 || o.y < MAP.waterLevel) return;
    const t = (Y - o.y) / d.y;
    if (t <= 0 || t > 160) return;
    const x = o.x + d.x * t, z = o.z + d.z * t;
    if (!isWater(x, z)) return;
    const hit = ctx.physics.raycast(o, d, t, { terrain: true, colliders: true, actors: false });
    if (hit && hit.distance < t - 0.15) return; // blocked by terrain / bank / object first
    splash(x, z, 0.16);
    ripple(x, z, 1.1);
  }

  ctx.events.on('explosion', onExplosion);
  ctx.events.on('shot', onShot);
  ctx.events.on('footstep', (e) => {   // wading: a ring per step (bigger when sprinting)
    const a = e.actor;
    if (!e.water || !a || !isWater(a.position.x, a.position.z)) return;
    ripple(a.position.x, a.position.z, e.sprint ? 1.7 : 1.1);
    if (e.sprint) splash(a.position.x, a.position.z, 0.1);
  });

  return {
    ripple, splash,
    /** A rain drop landing on the river (cheap tiny ring). */
    drop(x, z) { if (isWater(x, z)) ripple(x, z, 0.45 + Math.random() * 0.35, false); },
    isWater,
    update(dt) {
      clock += dt; FX.ripT.value = clock;
      rippleMat.uniforms.uTime.value = clock;
      if (ripples.visible && clock > rUntil) ripples.visible = false;
      if (!spray.visible) return;
      sprayMat.uniforms.uScale.value = ctx.renderer.domElement.height;
      let any = false;
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) { sa[i * 2 + 1] = 0; continue; }
        life[i] -= dt;
        vel[i * 3 + 1] -= 9.8 * dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        if (pos[i * 3 + 1] < Y && vel[i * 3 + 1] < 0) life[i] = 0; // fell back into the river
        sa[i * 2 + 1] = life[i] > 0 ? Math.min(1, life[i] / (maxLife[i] * 0.5)) * 0.9 : 0;
        if (life[i] > 0) any = true;
      }
      pg.attributes.position.needsUpdate = true; pg.attributes.aSA.needsUpdate = true;
      if (!any) spray.visible = false;
    },
  };
}
