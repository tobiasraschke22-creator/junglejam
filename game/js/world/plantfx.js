// Explosion reactions of the baked vegetation: undergrowth shrinks/flies away (vertices are moved
// inside the existing tile meshes, so no extra draw calls), leaves burst as particles, palms sway
// hard once, destroyed bushes stop hiding players.
import * as THREE from 'three';
import { blastPush } from '../weapons/blast-push.js';

const CELL = 8;
const SHRINK = 0.28;   // seconds until a plant is gone

/** Small pooled leaf-particle system (one Points draw call, hidden while idle). */
export function createLeafParticles(ctx) {
  const N = ctx.quality.key === 'low' ? 90 : 180;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 4), vel = new Float32Array(N * 3), life = new Float32Array(N), max = new Float32Array(N);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aCol', new THREE.BufferAttribute(col, 4));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 400 } },
    vertexShader: `attribute vec4 aCol; varying vec4 vC; uniform float uScale;
      void main() { vC = aCol; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uScale * 0.22 / max(0.5, -mv.z), 1.0, 28.0) * step(0.001, aCol.a); }`,
    fragmentShader: `varying vec4 vC;
      void main() { vec2 c = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.2, length(vec2(c.x * 0.8, c.y * 1.4)));
        if (a * vC.a < 0.02) discard; gl_FragColor = vec4(vC.rgb, a * vC.a);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; pts.visible = false; pts.name = 'leafburst';
  ctx.scene.add(pts);
  let head = 0, active = 0;
  const GREENS = [[0.12, 0.35, 0.06], [0.2, 0.45, 0.08], [0.32, 0.5, 0.1], [0.4, 0.33, 0.1], [0.25, 0.2, 0.08]];

  function burst(x, y, z, ax, az, count = 3, power = 1) {
    for (let k = 0; k < count; k++) {
      const i = head; head = (head + 1) % N;
      const s = 3 + Math.random() * 5 * power, sp = (Math.random() - 0.5) * 3;
      pos[i * 3] = x + (Math.random() - 0.5) * 0.5; pos[i * 3 + 1] = y + 0.2 + Math.random() * 0.6; pos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.5;
      vel[i * 3] = ax * s + sp; vel[i * 3 + 1] = 2.5 + Math.random() * 5 * power; vel[i * 3 + 2] = az * s + (Math.random() - 0.5) * 3;
      const c = GREENS[(Math.random() * GREENS.length) | 0];
      col[i * 4] = c[0]; col[i * 4 + 1] = c[1]; col[i * 4 + 2] = c[2]; col[i * 4 + 3] = 1;
      max[i] = life[i] = 0.9 + Math.random() * 1.1;
    }
    active = Math.max(active, 1.8);
    pts.visible = true;
  }

  /** Explosion pressure on the leaves already in the air. */
  const blast = (x, y, z, R, power) => { if (pts.visible) { blastPush(pos, vel, N, life, x, y, z, R, power); active = Math.max(active, 1.2); } };

  return {
    burst, blast,
    update(dt) {
      if (!pts.visible) return;
      active -= dt;
      mat.uniforms.uScale.value = ctx.renderer.domElement.height;
      let any = false;
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) { col[i * 4 + 3] = 0; continue; }
        life[i] -= dt; any = true;
        const d = Math.exp(-dt * 0.9);
        vel[i * 3] *= d; vel[i * 3 + 2] *= d; vel[i * 3 + 1] = vel[i * 3 + 1] * d - 7 * dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        col[i * 4 + 3] = Math.max(0, Math.min(1, life[i] / (max[i] * 0.4)));
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.aCol.needsUpdate = true;
      if (!any) pts.visible = false;
    },
  };
}

export function createPlantFx(ctx, veg, particles) {
  const { plants, palms, meshOf } = veg;
  const grid = new Map();
  plants.forEach((p, i) => {
    const k = Math.floor(p.x / CELL) + ',' + Math.floor(p.z / CELL);
    (grid.get(k) || grid.set(k, []).get(k)).push(i);
  });
  const shrinking = [];   // { part, mesh, t, cx, cy, cz, ax, az }
  const swaying = [];     // { part, mesh, t, base }
  const dirty = new Set();

  const posAttr = (mesh) => mesh.geometry.attributes.position;

  function shrink(plant, ax, az) {
    plant.alive = false;
    if (plant.blob) plant.blob.r = 0; // no longer hides players
    for (const part of plant.parts) {
      const mesh = meshOf.get(part.b);
      if (!mesh) continue;
      const a = posAttr(mesh).array;
      shrinking.push({ part, mesh, t: 0, cx: plant.x, cy: plant.y, cz: plant.z, ax, az, orig: a.slice(part.v0 * 3, part.v1 * 3) });
    }
  }

  function onExplosion(e) {
    const p = e.position, R = e.radius ?? 5;
    particles.blast(p.x, p.y, p.z, R, 9);
    // undergrowth
    const reach = R * 0.95;
    const x0 = Math.floor((p.x - reach - 1) / CELL), x1 = Math.floor((p.x + reach + 1) / CELL);
    const z0 = Math.floor((p.z - reach - 1) / CELL), z1 = Math.floor((p.z + reach + 1) / CELL);
    let leaves = 0;
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const list = grid.get(i + ',' + j);
      if (!list) continue;
      for (const idx of list) {
        const pl = plants[idx];
        if (!pl.alive) continue;
        const dx = pl.x - p.x, dz = pl.z - p.z, d = Math.hypot(dx, dz);
        if (d > reach + pl.r * 0.3) continue;
        const l = d || 1, ax = dx / l, az = dz / l;
        shrink(pl, ax, az);
        if (leaves < 22 && pl.type !== 'tuft') { particles.burst(pl.x, pl.y, pl.z, ax, az, pl.type === 'fern' ? 2 : 3); leaves++; }
      }
    }
    // palms sway hard once
    for (const pm of palms) {
      if (pm.t >= 0) continue;
      const d = Math.hypot(pm.x - p.x, pm.z - p.z);
      if (d > R * 1.8) continue;
      pm.t = 0;
      for (const part of pm.parts) {
        const mesh = meshOf.get(part.b);
        if (!mesh || !mesh.geometry.attributes.aSway) continue;
        const arr = mesh.geometry.attributes.aSway.array;
        swaying.push({ part, mesh, pm, t: 0, base: arr.slice(part.v0, part.v1), power: 1 + 5 * Math.max(0, 1 - d / (R * 1.8)) });
      }
    }
  }
  ctx.events.on('explosion', onExplosion);

  return {
    update(dt) {
      dirty.clear();
      for (let k = shrinking.length - 1; k >= 0; k--) {
        const s = shrinking[k];
        s.t += dt / SHRINK;
        const a = posAttr(s.mesh).array, e = Math.min(1, s.t), keep = 1 - e * e;
        const n = s.part.v1 - s.part.v0;
        for (let i = 0; i < n; i++) {
          const o = (s.part.v0 + i) * 3, q = i * 3;
          const ox = s.orig[q], oy = s.orig[q + 1], oz = s.orig[q + 2];
          const h = Math.max(0, oy - s.cy);
          const fling = e * (0.6 + h * 0.8);
          a[o] = s.cx + (ox - s.cx) * keep + s.ax * fling * keep;
          a[o + 1] = s.cy + (oy - s.cy) * keep + e * h * 0.3 * keep;
          a[o + 2] = s.cz + (oz - s.cz) * keep + s.az * fling * keep;
        }
        dirty.add(s.mesh);
        if (e >= 1) {
          for (let i = 0; i < n; i++) { const o = (s.part.v0 + i) * 3; a[o] = s.cx; a[o + 1] = s.cy - 0.2; a[o + 2] = s.cz; }
          shrinking.splice(k, 1);
        }
      }
      for (let k = swaying.length - 1; k >= 0; k--) {
        const s = swaying[k];
        s.t += dt;
        const arr = s.mesh.geometry.attributes.aSway.array;
        const f = s.t > 3 ? 1 : 1 + s.power * Math.exp(-s.t * 1.1) * (0.6 + 0.4 * Math.sin(s.t * 9));
        const n = s.part.v1 - s.part.v0;
        for (let i = 0; i < n; i++) arr[s.part.v0 + i] = s.base[i] * f;
        s.mesh.geometry.attributes.aSway.needsUpdate = true;
        if (s.t > 3) { s.pm.t = -1; swaying.splice(k, 1); }
      }
      for (const m of dirty) posAttr(m).needsUpdate = true;
      particles.update(dt);
    },
  };
}
