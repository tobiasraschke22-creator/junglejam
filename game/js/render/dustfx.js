// Heavy-destruction atmosphere: rolling ground dust clouds (destroyed objects, felled trees),
// dirt puffs + impact sounds for hard rigid-body landings, and drifting smoke haze after explosions.
// One pooled instanced-billboard draw call (soft round sprites, alpha blended).
import * as THREE from 'three';

const VERT = /* glsl */`
attribute vec2 aCorner; attribute vec4 aPos; attribute vec4 aCol; attribute float aSeed;
varying vec2 vC; varying vec4 vCol; varying float vS;
void main() {
  vC = aCorner; vS = aSeed;
  vec4 mv = viewMatrix * vec4(aPos.xyz, 1.0);
  float d = -mv.z;
  float near = smoothstep(0.8, 3.0, d);         // never fill the screen when the camera is inside a cloud
  vCol = vec4(aCol.rgb, aCol.a * near);
  float sz = aPos.w * step(0.001, aCol.a);
  float ca = cos(aSeed * 6.283), sa = sin(aSeed * 6.283);
  mv.xy += vec2(ca * aCorner.x - sa * aCorner.y, sa * aCorner.x + ca * aCorner.y) * sz;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */`
uniform vec3 uLight;
varying vec2 vC; varying vec4 vCol; varying float vS;
void main() {
  float r = length(vC);
  if (r > 1.0 || vCol.a < 0.004) discard;
  float lump = 0.82 + 0.18 * sin(atan(vC.y, vC.x) * 3.0 + vS * 40.0) * (1.0 - r);
  float a = smoothstep(1.0, 0.25, r * lump) * vCol.a;
  gl_FragColor = vec4(vCol.rgb * uLight * (0.88 + 0.22 * (1.0 - vC.y * 0.5)), a);
  #include <colorspace_fragment>
}`;

const WIND = new THREE.Vector3(0.7, 0, 0.35);

export function createDustFx(ctx, sunColor) {
  const q = ctx.quality;
  const N = q.key === 'low' ? 56 : q.key === 'medium' ? 110 : 190;
  const qScale = q.key === 'low' ? 0.5 : q.key === 'medium' ? 0.8 : 1;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  g.setAttribute('aCorner', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const posA = new Float32Array(N * 4), colA = new Float32Array(N * 4), seedA = new Float32Array(N);
  const pAttr = new THREE.InstancedBufferAttribute(posA, 4), cAttr = new THREE.InstancedBufferAttribute(colA, 4);
  g.setAttribute('aPos', pAttr); g.setAttribute('aCol', cAttr);
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seedA, 1));
  for (let i = 0; i < N; i++) seedA[i] = Math.random();
  g.instanceCount = N;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const light = new THREE.Vector3(0.78, 0.74, 0.68).add(new THREE.Vector3(sunColor?.r ?? 1, sunColor?.g ?? 0.9, sunColor?.b ?? 0.7).multiplyScalar(0.22));
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, uniforms: { uLight: { value: light } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.visible = false; mesh.name = 'dustfx';
  ctx.scene.add(mesh);

  // CPU state
  const vel = new Float32Array(N * 3), age = new Float32Array(N), life = new Float32Array(N);
  const s0 = new Float32Array(N), s1 = new Float32Array(N), a0 = new Float32Array(N), drag = new Float32Array(N);
  const ground = new Uint8Array(N), smoke = new Uint8Array(N), rgb = new Float32Array(N * 3);
  let head = 0, active = 0, NL = N; // NL: live pool size (governor can shrink it)
  const heightAt = (x, z) => ctx.physics.heightAt(x, z);

  function spawn(x, y, z, vx, vy, vz, size0, size1, alpha, lifeS, col, o = {}) {
    const i = head; head = (head + 1) % NL;
    posA[i * 4] = x; posA[i * 4 + 1] = y; posA[i * 4 + 2] = z; posA[i * 4 + 3] = size0;
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
    s0[i] = size0; s1[i] = size1; a0[i] = alpha; life[i] = lifeS; age[i] = 0;
    drag[i] = o.drag ?? 1.2; ground[i] = o.ground ? 1 : 0; smoke[i] = o.smoke ? 1 : 0;
    rgb[i * 3] = col[0]; rgb[i * 3 + 1] = col[1]; rgb[i * 3 + 2] = col[2];
    colA[i * 4] = col[0]; colA[i * 4 + 1] = col[1]; colA[i * 4 + 2] = col[2]; colA[i * 4 + 3] = 0;
    mesh.visible = true; active++;
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  const EARTH = () => [rnd(0.19, 0.24), rnd(0.16, 0.2), rnd(0.12, 0.15)];
  const GREYB = () => { const v = rnd(0.13, 0.2); return [v, v * 0.98, v * 0.94]; };

  /** Rolling cloud hugging the ground around (x,z), radius r, strength 0..2. */
  function groundCloud(x, z, r, strength = 1) {
    const n = Math.max(2, Math.round((3 + r * 1.2) * strength * qScale));
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, d = Math.random() * r * 0.6, sp = rnd(1.0, 2.8) * (0.6 + r * 0.12);
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, s = rnd(0.9, 1.6) * (0.7 + r * 0.25);
      spawn(px, heightAt(px, pz) + s * 0.4, pz, Math.cos(a) * sp, rnd(0.2, 0.7), Math.sin(a) * sp, s, s * rnd(2.6, 3.6), rnd(0.4, 0.58), rnd(4, 6), EARTH(), { ground: true, drag: 1.1 });
    }
  }
  function puff(x, y, z, size, count = 3) {
    for (let k = 0; k < Math.max(1, Math.round(count * qScale)); k++) {
      const a = Math.random() * 6.283, sp = rnd(0.8, 2.2);
      spawn(x, y + 0.1, z, Math.cos(a) * sp, rnd(0.8, 2), Math.sin(a) * sp, size * rnd(0.5, 0.8), size * rnd(1.8, 2.6), rnd(0.4, 0.55), rnd(1.4, 2.4), EARTH(), { drag: 2.2 });
    }
  }
  function haze(x, y, z, radius) {
    const n = Math.max(1, Math.round((2 + radius * 0.35) * qScale));
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, d = Math.random() * radius * 0.35, s = rnd(1.6, 2.6) * (0.7 + radius * 0.12);
      spawn(x + Math.cos(a) * d, y + rnd(0.5, 2.2), z + Math.sin(a) * d, WIND.x * rnd(0.5, 1.2) + (Math.random() - 0.5) * 0.8, rnd(0.25, 0.6), WIND.z * rnd(0.5, 1.2) + (Math.random() - 0.5) * 0.8, s, s * rnd(2.4, 3.4), rnd(0.28, 0.4), rnd(8, 12), GREYB(), { smoke: true, drag: 0.35 });
    }
  }

  // ---- events
  ctx.events.on('destroyed', (e) => {
    const b = e.bounds; if (!b) return;
    const x = (b.minX + b.maxX) / 2, z = (b.minZ + b.maxZ) / 2, r = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) / 2;
    if (r < 0.35) return;
    groundCloud(x, z, Math.min(5, r), Math.min(1.6, 0.5 + r * 0.35));
  });
  ctx.events.on('treeFelled', (e) => { groundCloud(e.x, e.z, 5, 1.6); });
  ctx.events.on('explosion', (e) => {
    const p = e.position, R = e.radius ?? 5;
    const gy = heightAt(p.x, p.z);
    if (p.y - gy < R * 0.8) groundCloud(p.x, p.z, R * 0.45, 0.8);
    haze(p.x, Math.max(p.y, gy), p.z, R);
  });

  // ---- heavy body impacts (rb step hook, attached lazily because rb is created after the world)
  let hooked = false, audioGate = 0, audioCount = 0;
  const P = new THREE.Vector3();
  function onStep(dt, list) {
    audioGate -= dt;
    if (audioGate <= 0) { audioGate = 0.125; audioCount = 1; } // ~8 sounds per second
    for (const en of list) {
      const b = en.body;
      if (b.mass < 5 || b.sleepState === 2) continue;
      const ud = b.userData, vy = b.velocity.y, pv = ud._pvy ?? 0;
      ud._pvy = vy;
      if (pv > -5 || vy - pv < 5) continue;      // not a hard landing
      const x = b.position.x, z = b.position.z, gy = heightAt(x, z);
      if (b.position.y - gy > 3.5 + Math.min(3, b.mass * 0.01)) continue; // collided with something up in the air
      const heavy = b.mass > 40;
      if (heavy) puff(x, gy, z, Math.min(1.6, 0.5 + b.mass * 0.0012), b.mass > 400 ? 4 : 2);
      else if (b.mass > 12) puff(x, gy, z, 0.35, 1);
      if (audioCount > 0 && ctx.audio) {
        audioCount--;
        P.set(x, gy, z);
        ctx.audio.play(heavy ? 'debris_impact_heavy' : 'debris_impact_light', P);
      }
    }
  }

  return {
    scale(f) { NL = Math.max(16, Math.floor(N * f)); head %= NL; },
    update(dt) {
      if (!hooked && ctx.rb?.onStep) { ctx.rb.onStep(onStep); hooked = true; }
      if (!mesh.visible) return;
      let any = false;
      for (let i = 0; i < N; i++) {
        if (age[i] >= life[i]) { colA[i * 4 + 3] = 0; continue; }
        age[i] += dt; any = true;
        const k = Math.min(1, age[i] / life[i]);
        const d = Math.exp(-dt * drag[i]);
        vel[i * 3] *= d; vel[i * 3 + 2] *= d; vel[i * 3 + 1] *= Math.exp(-dt * 2.2);
        if (smoke[i]) { vel[i * 3] += (WIND.x - vel[i * 3]) * dt * 0.25; vel[i * 3 + 2] += (WIND.z - vel[i * 3 + 2]) * dt * 0.25; vel[i * 3 + 1] += 0.05 * dt; }
        const o = i * 4;
        posA[o] += vel[i * 3] * dt; posA[o + 1] += vel[i * 3 + 1] * dt; posA[o + 2] += vel[i * 3 + 2] * dt;
        const e = 1 - (1 - k) * (1 - k);
        posA[o + 3] = s0[i] + (s1[i] - s0[i]) * e;
        if (ground[i]) { // hug the terrain and settle
          const gy = heightAt(posA[o], posA[o + 2]) + posA[o + 3] * 0.32;
          posA[o + 1] += (gy - posA[o + 1]) * Math.min(1, dt * 3);
        }
        const fadeIn = Math.min(1, age[i] / 0.35), fadeOut = 1 - Math.pow(k, smoke[i] ? 1.2 : 1.6);
        colA[o + 3] = a0[i] * fadeIn * fadeOut;
      }
      pAttr.needsUpdate = true; cAttr.needsUpdate = true;
      if (!any) { mesh.visible = false; active = 0; }
    },
  };
}
