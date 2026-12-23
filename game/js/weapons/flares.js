// Flares / Taeuschkoerper (Bauplan 19 E9): hot decoys dropped by helicopters and jets. A guided missile that is homing on an aircraft may
// switch to a flare of the same team that burns near that aircraft (rocket.js asks `decoyFor`, one roll per missile and flare, so a
// salvo of 3 flares fooled a missile in about 85 % of the cases when released in time; later than ~35 m before impact it is too late).
// One Points object (1 draw call, hidden when no flare burns). Used through the vehicle mixin vehicles/countermeasures.js.
import * as THREE from 'three';
import '../audio/recipes-air.js';   // registers jet_flare / warning tones

const MAX = 30, LIFE = 5.2, CHANCE = 0.55, TOO_LATE = 35, NEAR = 130, CONE = 0.75;
const _a = new THREE.Vector3(), _b = new THREE.Vector3();

export function createFlares(ctx, fx) {
  const list = [];
  for (let i = 0; i < MAX; i++) {
    const pos = new THREE.Vector3(0, -9999, 0);
    list.push({ pos, vel: new THREE.Vector3(), t: 0, team: null, dead: true, isFlare: true, body: { position: pos }, rolled: new Set(), prev: new THREE.Vector3(), tr: 0 });
  }
  const attr = new THREE.BufferAttribute(new Float32Array(MAX * 3).fill(-9999), 3);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', attr);
  const N = 32, px = new Uint8Array(N * N * 4);                                                  // runder Lichtpunkt statt Quadrat
  for (let i = 0; i < N * N; i++) { const r = Math.hypot(i % N - 15.5, (i / N | 0) - 15.5) / 15.5, a = Math.max(0, 1 - r); px.fill(255, i * 4, i * 4 + 3); px[i * 4 + 3] = 255 * Math.min(1, a * a * 2.2); }
  const map = new THREE.DataTexture(px, N, N); map.needsUpdate = true;
  const mat = new THREE.PointsMaterial({ map, color: 0xfff0b8, size: 5, sizeAttenuation: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; pts.visible = false; pts.renderOrder = 3;
  ctx.scene.add(pts);
  const queue = [];   // pending ejections of a salvo: { t, v }
  let next = 0, tick = 0;

  /** Eject one flare behind `v` (needs v.body, v._fwdV). */
  function spawn(v) {
    const f = list[next]; next = (next + 1) % MAX;
    const p = v.body.position, vel = v.body.velocity;
    const fw = v._fwdV || _a.set(0, 0, -1);
    f.pos.set(p.x - fw.x * 5, p.y - 1.1 - fw.y * 5, p.z - fw.z * 5);
    f.prev.copy(f.pos);
    f.vel.set(vel.x * 0.35 + (Math.random() - 0.5) * 18, vel.y * 0.2 - 2 + (Math.random() - 0.5) * 6, vel.z * 0.35 + (Math.random() - 0.5) * 18);
    f.t = 0; f.team = v.team; f.dead = false; f.rolled.clear(); f.tr = 0;
    ctx.audio && ctx.audio.play('jet_flare', f.pos);
  }

  /** Release a salvo (n flares, 0.14 s apart) behind aircraft v. */
  function release(v, n = 3) { for (let i = 0; i < n; i++) queue.push({ t: i * 0.14, v }); }

  function update(dt) {
    for (let i = queue.length - 1; i >= 0; i--) {
      const q = queue[i];
      q.t -= dt;
      if (q.t > 0) continue;
      queue.splice(i, 1);
      if (q.v && q.v.body && !q.v.wreck) spawn(q.v);
    }
    let n = 0;
    tick++;
    for (let i = 0; i < MAX; i++) {
      const f = list[i];
      if (f.dead) { attr.setXYZ(i, 0, -9999, 0); continue; }
      f.t += dt;
      if (f.t > LIFE) { f.dead = true; f.rolled.clear(); attr.setXYZ(i, 0, -9999, 0); continue; }
      f.vel.y -= 3.5 * dt;
      const k = Math.max(0, 1 - 0.5 * dt); f.vel.x *= k; f.vel.z *= k;
      f.pos.addScaledVector(f.vel, dt);
      const gy = ctx.physics.heightAt(f.pos.x, f.pos.z);
      if (f.pos.y < gy + 0.3) { f.pos.y = gy + 0.3; f.vel.set(0, 0, 0); }
      if (fx && (tick + i) % 2 === 0) fx.rocketTrail(f.prev, f.pos);
      f.prev.copy(f.pos);
      attr.setXYZ(i, f.pos.x, f.pos.y, f.pos.z);
      n++;
    }
    attr.needsUpdate = true;
    pts.visible = n > 0;
  }

  /**
   * Missile r is homing on aircraft `target`: a flare of the same team near it may take over (one roll per flare and missile).
   * Returns the flare to follow or null.
   */
  function decoyFor(r, target) {
    if (!target.body) return null;
    const tp = target.body.position;
    _a.copy(tp).sub(r.pos);
    if (_a.length() < TOO_LATE) return null;
    _b.copy(r.vel).normalize();
    for (const f of list) {
      if (f.dead || f.team !== target.team || f.rolled.has(r) || f.pos.distanceTo(tp) > NEAR || f.t < 0.15) continue;
      _a.copy(f.pos).sub(r.pos);
      const d = _a.length();
      if (d < 4 || Math.acos(Math.min(1, _b.dot(_a.divideScalar(d)))) > CONE) continue;   // outside the seeker cone
      f.rolled.add(r);
      if (Math.random() < CHANCE) return f;
    }
    return null;
  }

  return { release, update, decoyFor, list, count: () => list.reduce((s, f) => s + (f.dead ? 0 : 1), 0) };
}
