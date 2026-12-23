// Weather: each match is clear (60 %) or a tropical rain storm (40 %); ctx.settings.weather ('clear'|'rain') forces it.
// Rain = camera-wrapped streaks (1 draw call), overcast sky + heavier fog, wet ground/vegetation, river drops,
// lightning flashes with delayed thunder, and rare bolts that strike (and fell) a tall tree.
import * as THREE from 'three';
import { FEATURES } from './layout.js';

const STREAK_V = /* glsl */`
attribute vec2 aCorner; attribute vec4 aInst;
uniform vec3 uCam; uniform float uTime, uR, uH, uSpeed, uLen, uW; uniform vec2 uWind;
varying float vA; varying float vTail;
void main() {
  vec2 o = aInst.xz * uR;
  vec2 b = floor((uCam.xz - o) / uR + 0.5) * uR + o;
  float h = mod(aInst.y * uH - uTime * uSpeed * (0.85 + aInst.w * 0.3), uH);
  vec3 p = vec3(b.x, uCam.y - 5.0 + h, b.y);
  vec3 dv = normalize(vec3(uWind.x, -uSpeed, uWind.y));
  vec3 toCam = uCam - p;
  vec3 right = normalize(cross(dv, toCam));
  vec3 w = p - dv * uLen * (1.0 - aCorner.y) + right * uW * aCorner.x;
  float dist = length(toCam);
  float edge = 1.0 - smoothstep(0.55, 1.0, length(b - uCam.xz) / (uR * 0.5));
  vA = edge * smoothstep(0.6, 2.2, dist);
  vTail = aCorner.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;
const STREAK_F = /* glsl */`
uniform float uAlpha; varying float vA; varying float vTail;
void main() {
  float a = vA * uAlpha * (0.2 + 0.8 * vTail);
  if (a < 0.01) discard;
  gl_FragColor = vec4(0.78, 0.84, 0.9, a);
}`;

const BOLT_V = /* glsl */`attribute float aT; varying float vT; void main() { vT = aT; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const BOLT_F = /* glsl */`uniform float uI; varying float vT; void main() { gl_FragColor = vec4(vec3(0.85, 0.92, 1.0) * (1.6 + vT), uI); }`;

export function createWeather(ctx, { atmo, terrain, waterFx, treeFx, materials, lightfxGroup }) {
  const q = ctx.quality;
  const forced = ctx.settings?.weather ?? globalThis.__weather; // __weather: test hook
  const kind = FEATURES.snow ? 'clear' : forced === 'rain' || forced === 'clear' ? forced : (Math.random() < 0.4 ? 'rain' : 'clear');
  const rain = kind === 'rain';
  const out = { kind, update() {} };
  if (!rain) return out;

  // ---------------- rain streaks
  const N = q.key === 'low' ? 310 : q.key === 'medium' ? 540 : 960;
  const R = 17, H = 15;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  g.setAttribute('aCorner', new THREE.Float32BufferAttribute([-1, 0, 1, 0, 1, 1, -1, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const inst = new Float32Array(N * 4);
  for (let i = 0; i < inst.length; i++) inst[i] = Math.random();
  g.setAttribute('aInst', new THREE.InstancedBufferAttribute(inst, 4));
  g.instanceCount = N;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const uTime = { value: 0 };
  const wind = new THREE.Vector2(2.2, 1.0);
  const mat = new THREE.ShaderMaterial({
    vertexShader: STREAK_V, fragmentShader: STREAK_F, side: THREE.DoubleSide,
    uniforms: { uCam: { value: new THREE.Vector3() }, uTime, uR: { value: R }, uH: { value: H }, uSpeed: { value: 17 }, uLen: { value: 0.45 }, uW: { value: 0.0045 }, uWind: { value: wind }, uAlpha: { value: 0 } },
    transparent: true, depthWrite: false,
  });
  out.setDensity = (f) => { g.instanceCount = Math.max(40, Math.floor(N * f)); }; // governor hook
  const streaks = new THREE.Mesh(g, mat);
  streaks.frustumCulled = false; streaks.renderOrder = 9; streaks.name = 'rain';
  ctx.scene.add(streaks);

  // ---------------- lightning bolt mesh (1 draw call, visible for ~0.2 s)
  const SEG = 14;
  const bp = new Float32Array((SEG + 1) * 2 * 3), bt = new Float32Array((SEG + 1) * 2);
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(bp, 3));
  bg.setAttribute('aT', new THREE.BufferAttribute(bt, 1));
  const bi = [];
  for (let i = 0; i < SEG; i++) { const a = i * 2; bi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  bg.setIndex(bi);
  bg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const bmat = new THREE.ShaderMaterial({ vertexShader: BOLT_V, fragmentShader: BOLT_F, uniforms: { uI: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const bolt = new THREE.Mesh(bg, bmat);
  bolt.frustumCulled = false; bolt.renderOrder = 11; bolt.visible = false; bolt.name = 'bolt';
  ctx.scene.add(bolt);

  function setBolt(x0, y0, z0, x1, y1, z1) {
    const cam = ctx.camera.position;
    let rx = 0, rz = 0;
    { const dx = x1 - cam.x, dz = z1 - cam.z, l = Math.hypot(dx, dz) || 1; rx = -dz / l; rz = dx / l; }
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG, jit = (i === 0 || i === SEG) ? 0 : (Math.random() - 0.5) * 7 * Math.sin(Math.PI * t);
      const x = x0 + (x1 - x0) * t + rx * jit, y = y0 + (y1 - y0) * t, z = z0 + (z1 - z0) * t + rz * jit;
      const w = 0.28 + (1 - t) * 0.5;
      bp.set([x - rx * w, y, z - rz * w, x + rx * w, y, z + rz * w], i * 6);
      bt[i * 2] = bt[i * 2 + 1] = t;
    }
    bg.attributes.position.needsUpdate = true; bg.attributes.aT.needsUpdate = true;
  }

  // ---------------- state
  // Random showers ebb and return. Explicit rain stays continuous for authored chapters.
  const showers = !forced || forced==='random';
  let skyTime=0;
  let w = 0;                               // storm intensity 0..1 (fades in over a few seconds)
  let flash = 0, flashSeq = [], flashT = 0;
  let nextFlash = 6 + Math.random() * 10, nextStrike = 40 + Math.random() * 50;
  let boltT = 0, audioT = 0, dropAcc = 0;
  const strikeFrom = new THREE.Vector3();
  const treeList = treeFx.trees;
  const waterMat = ctx.scene.getObjectByName('water')?.material;
  const sunGlint = waterMat ? waterMat.uniforms.uSunCol.value.clone() : null;

  function lightning(big) {
    flashSeq = big ? [[0, 1], [0.1, 0.25], [0.18, 0.9], [0.32, 0.3], [0.45, 0.55]] : [[0, 0.8], [0.09, 0.2], [0.17, 0.55]];
    flashT = 0;
    const delay = 0.35 + Math.random() * (big ? 1.0 : 3.2);
    ctx.audio?.play('thunder', null, { delay, volume: big ? 1.3 : 0.9 });
  }

  function strike() {
    const cam = ctx.camera.position;
    const cand = treeList.filter((t) => t.alive && t.kind !== 'palm' && Math.hypot(t.x - cam.x, t.z - cam.z) > 18 && Math.hypot(t.x - cam.x, t.z - cam.z) < 95);
    if (!cand.length) return;
    const t = cand[(Math.random() * cand.length) | 0];
    const topY = t.y + t.H;
    setBolt(t.x + (Math.random() - 0.5) * 25, topY + 90, t.z + (Math.random() - 0.5) * 25, t.x, topY, t.z);
    bolt.visible = true; boltT = 0.2;
    lightning(true);
    strikeFrom.set(t.x, t.y + 0.5, t.z);
    treeFx.hit(t, 99999, strikeFrom);
    ctx.events.emit('explosion', { position: new THREE.Vector3(t.x, t.y + 0.5, t.z), radius: 3, owner: null });
  }

  out.update = function update(dt) {
    uTime.value += dt;
    skyTime+=dt;
    const wave=0.5+0.5*Math.cos(skyTime*Math.PI/65);
    // Flutzeichen follows the mission, with a shower peak at the relay.
    const target=ctx.operation?.rainTarget ?? (showers ? 0.04+0.96*wave*wave*(3-2*wave) : 1);
    w+= (target-w)*-Math.expm1(-dt*0.42);
    out.intensity=w;
    mat.uniforms.uCam.value.copy(ctx.camera.position);
    mat.uniforms.uAlpha.value = (ctx.settings.timeOfDay==='night'?.19:.3) * Math.min(1, w * 1.4);
    // flashes
    if (flashSeq.length) {
      flashT += dt;
      let f = 0;
      for (let i = flashSeq.length - 1; i >= 0; i--) {
        const [t0, a] = flashSeq[i], age = flashT - t0;
        if (age >= 0) { f = Math.max(f, a * Math.exp(-age * 7)); }
      }
      flash = f;
      if (flashT > 1.2) { flashSeq = []; flash = 0; }
    }
    atmo.setWeather(w, flash);
    const wet=terrain.uniforms.uWet;
    const goalWet=Math.min(1,w*1.2);
    wet.value+=(goalWet-wet.value)*-Math.expm1(-dt*(goalWet>wet.value?.85:ctx.settings.timeOfDay==='day'?.09:.04));
    for (const m of materials) m.color.setScalar(1 - 0.1 * w);
    if (lightfxGroup) lightfxGroup.visible = w<0.12 && ctx.settings.timeOfDay!=="night";
    if (sunGlint) waterMat.uniforms.uSunCol.value.copy(sunGlint).multiplyScalar(1 - 0.92 * w);
    if (boltT > 0) { boltT -= dt; bmat.uniforms.uI.value = 0.6 + Math.random() * 0.4; if (boltT <= 0) bolt.visible = false; }
    nextFlash -= dt; nextStrike -= dt;
    if (w > 0.6 && nextFlash <= 0) { nextFlash = 12 + Math.random() * 20; lightning(false); }
    if (w > 0.6 && nextStrike <= 0) { nextStrike = 60 + Math.random() * 60; strike(); }
    // drops on the river near the camera
    dropAcc += dt * (q.key === 'low' ? 5 : 11) * w;
    while (dropAcc > 1) {
      dropAcc -= 1;
      const cam = ctx.camera.position, z = cam.z + (Math.random() - 0.5) * 50;
      const cx = 50 + 9 * Math.sin(z / 22);
      waterFx.drop(cx + (Math.random() - 0.5) * 9, z);
    }
    // rain ambience (a short noise segment re-triggered; the audio helper owns the recipe)
    audioT -= dt;
    if (audioT <= 0 && ctx.audio) { audioT = 2.5; ctx.audio.play('rain_loop', null, { volume: 0.5 * w }); }
  };
  return out;
}
