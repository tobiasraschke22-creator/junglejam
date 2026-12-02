// Pooled bullet-hole decals, tracer streaks, world-space muzzle flashes and shockwave rings.
import * as THREE from 'three';
import { holeTexture, flashTexture } from './textures.js';
import { flashVariants } from './flash-variants.js';

const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _z = new THREE.Vector3(0, 0, 1);
const _c = new THREE.Color();

const TINT = {
  dirt: 0x5a4430, sand: 0x9a8760, wood: 0x7a5a3c, stone: 0x9a9a96, metal: 0x686c72, leaf: 0x3a4c26, brick: 0x8a5a48, plaster: 0xb0aca4, concrete: 0xa4a39e, bamboo: 0x9a8a4a, sandbag: 0x8a7a58, thatch: 0x8a7442, default: 0x6a6a68,
};

export function createDecals(scene, count, tod) {
  const geo = new THREE.PlaneGeometry(1, 1);
  const alpha = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  alpha.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aAlpha', alpha);
  const mat = new THREE.MeshBasicMaterial({
    map: holeTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aAlpha;\nvarying float vAlphaD;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlphaD = aAlpha;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vAlphaD;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vAlphaD;');
  };
  mat.color.setScalar(tod === 'night' ? 0.35 : tod === 'dusk' ? 0.75 : 1); // MeshBasic ignores lights: dim the pale rim after dark
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.count = 0;
  scene.add(mesh);
  _m.makeScale(0, 0, 0);
  for (let i = 0; i < count; i++) { mesh.setMatrixAt(i, _m); mesh.setColorAt(i, _c.set(0x222222)); }
  const born = new Float32Array(count).fill(-1e9);
  let next = 0, now = 0, dirty = false;
  const LIFE = 45, FADE = 8;

  return {
    add(point, normal, material, size) {
      const i = next; next = (next + 1) % count;
      if (mesh.count < count) mesh.count = Math.min(count, mesh.count + 1);
      _q.setFromUnitVectors(_z, normal);
      _q2.setFromAxisAngle(_z, Math.random() * 6.28);
      _q.multiply(_q2);
      _p.copy(point).addScaledVector(normal, 0.014);
      _s.setScalar(size * (0.85 + Math.random() * 0.4)); // size variation: no two holes alike
      _m.compose(_p, _q, _s);
      mesh.setMatrixAt(i, _m);
      mesh.setColorAt(i, _c.set(TINT[material] || TINT.default));
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      born[i] = now;
      alpha.array[i] = 0.9;
      dirty = true;
    },
    update(dt) {
      now += dt;
      if (mesh.count === 0) return;
      for (let i = 0; i < mesh.count; i++) {
        const age = now - born[i];
        const target = age > LIFE ? 0 : age > LIFE - FADE ? 0.9 * (LIFE - age) / FADE : 0.9;
        if (alpha.array[i] !== target) { alpha.array[i] = target; dirty = true; }
      }
      if (dirty) { alpha.needsUpdate = true; dirty = false; }
    },
  };
}

export function createTracers(scene, count) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const pool = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.visible = false; m.frustumCulled = false; m.renderOrder = 12;
    scene.add(m);
    pool.push({ mesh: m, active: false, age: 0, total: 0, tail: 0, speed: 0, o: new THREE.Vector3(), d: new THREE.Vector3(), w: 0.02 });
  }
  let next = 0;
  const _qq = new THREE.Quaternion();
  return {
    add(from, to, speed = 380, width = 0.018) {
      const t = pool[next]; next = (next + 1) % count;
      t.o.copy(from);
      t.d.subVectors(to, from);
      t.total = t.d.length();
      if (t.total < 1.5) return;
      t.d.divideScalar(t.total);
      t.age = 0; t.speed = speed; t.w = width < 0.1 ? width * 0.65 : width;   // thin small-arms tracers (artillery keeps its width)
      t.tail = Math.min(7, 1.2 + t.total * 0.12);   // short streak, no laser look
      t.active = true;
      _qq.setFromUnitVectors(_z, t.d);
      t.mesh.quaternion.copy(_qq);
      t.mesh.visible = true;
    },
    update(dt) {
      for (const t of pool) {
        if (!t.active) continue;
        t.age += dt;
        const head = Math.min(t.total, t.age * t.speed);
        const tail = Math.max(0, head - Math.max(t.tail, Math.min(60, t.speed * dt * 1.1)));   // at low FPS the streak spans one frame step: no gaps (dashed lines)
        if (tail >= t.total - 0.01) { t.active = false; t.mesh.visible = false; continue; }
        const len = Math.max(0.05, head - tail);
        const mid = (head + tail) * 0.5;
        t.mesh.position.set(t.o.x + t.d.x * mid, t.o.y + t.d.y * mid, t.o.z + t.d.z * mid);
        t.mesh.scale.set(t.w, t.w, len);
      }
    },
  };
}

export function createWorldFlashes(scene, count, rich = false) {
  const base = new THREE.SpriteMaterial({ map: flashTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
  const vars = rich ? flashVariants() : null;   // Mittel+: own material per sprite (own rotation) and star variants
  const pool = [];
  for (let i = 0; i < count; i++) {
    const s = new THREE.Sprite(rich ? base.clone() : base);
    s.visible = false; s.renderOrder = 13;
    scene.add(s);
    pool.push({ s, t: 0 });
  }
  let next = 0;
  return {
    add(pos, size = 0.55) {
      const f = pool[next]; next = (next + 1) % count;
      f.s.position.copy(pos);
      f.s.scale.setScalar(size * (0.8 + Math.random() * 0.5));
      f.s.material.rotation = Math.random() * 6.28;
      if (vars) { f.s.material.map = vars[(Math.random() * vars.length) | 0]; f.s.scale.x *= 0.85 + Math.random() * 0.5; }
      f.s.visible = true; f.t = 0.06;
    },
    update(dt) {
      for (const f of pool) if (f.t > 0) { f.t -= dt; if (f.t <= 0) f.s.visible = false; }
    },
  };
}

export function createRings(scene, count) {
  const geo = new THREE.RingGeometry(0.88, 1, 48);
  geo.rotateX(-Math.PI / 2);
  const pool = [];
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffe9c4, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
    const m = new THREE.Mesh(geo, mat);
    m.visible = false; m.frustumCulled = false;
    scene.add(m);
    pool.push({ m, t: 0, dur: 0.5, r: 1 });
  }
  let next = 0;
  return {
    add(pos, radius) {
      const r = pool[next]; next = (next + 1) % count;
      r.m.position.copy(pos);
      r.t = 0; r.dur = 0.45; r.r = radius * 1.5;
      r.m.visible = true;
    },
    update(dt) {
      for (const r of pool) {
        if (!r.m.visible) continue;
        r.t += dt;
        const u = r.t / r.dur;
        if (u >= 1) { r.m.visible = false; continue; }
        const e = 1 - (1 - u) * (1 - u);
        r.m.scale.setScalar(0.5 + r.r * e);
        r.m.material.opacity = 0.45 * (1 - u) * (1 - u);
      }
    },
  };
}
