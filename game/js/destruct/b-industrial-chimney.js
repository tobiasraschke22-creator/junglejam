// Factory chimney (map urban-industrie, prop 'chimney'): 36 m brick stack, 8 rings of 12 staves (4.5 m, radius 2.2 m). Built like the silo
// (b-silo.js): the base ring carries everything; two neighbouring base staves gone -> the whole upper part topples as ONE heavy rigid
// compound towards the gap and bursts into staves on impact. obj.fall(dx, dz) knocks out the base staves on that side; obj.hooks.onCrash(pos)
// reports where it came down. p: { x, z, smoke (bool, a thin column from the top) }.
import * as THREE from 'three';
import { groundRange, tint } from './util.js';
import { smokeColumn } from './b-industrial-shards.js';

const R = 2.2, N = 12, LV = 8, LH = 4.5, H = LV * LH;

export function buildChimney(S, p, rnd) {
  const g = groundRange(S.physics, p.x, p.z, R + 0.5, R + 0.5, 0);
  const obj = S.obj('chimney', p, g.min - 0.1);
  const upper = { members: [], dead: [], kick: null, onBody: null, dir: null };
  const ring = (lv, i) => {
    const a = ((i + (lv % 2) * 0.5) / N) * Math.PI * 2, soot = lv >= LV - 2 ? 0.62 : lv === 0 ? 0.8 : 1;
    return S.part(obj, { pool: 'cbrick', at: [Math.cos(a) * R, lv * LH + LH / 2, Math.sin(a) * R], size: [(2 * Math.PI * R / N) * 0.995, LH, 0.5], rot: [0, Math.PI / 2 - a, 0], hp: lv ? 1300 : 1000, mat: 'stone', tint: tint(rnd, [0.74 * soot, 0.44 * soot, 0.36 * soot], 0.08), frag: 2, kind: lv ? 'ring' : 'base' });
  };
  const base = [];
  for (let i = 0; i < N; i++) base.push(ring(0, i));
  S.cell(obj, base, { material: 'stone', cyl: { x: p.x, z: p.z, y0: obj.y, y1: obj.y + LH, r: R + 0.1 } });
  const up = [], addUp = (q) => { q.group = upper; q.phys = false; upper.members.push(q); up.push(q); return q; };
  for (let lv = 1; lv < LV; lv++) for (let i = 0; i < N; i++) {
    const q = addUp(ring(lv, i));
    if (lv === 1) S.link(q, [-1, 0, 1, 2].map((k) => base[(i + k + N) % N]), 3);
  }
  addUp(S.part(obj, { pool: 'cbrick', at: [0, (LH + H) / 2, 0], size: [2 * R * 0.9, H - LH - 0.2, 2 * R * 0.9], hp: 1e9, mat: 'leaf', tint: { r: 0.5, g: 0.3, b: 0.25 }, frag: 0, kind: 'core', hide: true })).phys = true;
  S.cell(obj, up.filter((q) => q.kind !== 'core'), { material: 'stone', cyl: { x: p.x, z: p.z, y0: obj.y + LH, y1: obj.y + H, r: R + 0.1 } });

  upper.kick = () => {
    const o0 = obj.toWorld(0, 0, 0);
    let dx = 0, dz = 0;
    for (const b of upper.dead) { const w = obj.toWorld(b.local.x, 0, b.local.z); dx += w.x - o0.x; dz += w.z - o0.z; }
    if (!upper.dead.length) { const a = Math.random() * 6.283; dx = Math.cos(a); dz = Math.sin(a); }
    const l = Math.hypot(dx, dz) || 1;
    dx /= l; dz /= l;
    upper.dir = { dx, dz };
    return { vel: { x: dx * 1.6, y: -0.3, z: dz * 1.6 }, ang: { x: dz * 1.0, y: 0, z: -dx * 1.0 } };
  };
  upper.onBody = (rec) => {
    let age = 0, done = false;
    const b0 = rec.body, t0 = b0.world?.time ?? 0, { dx, dz } = upper.dir || { dx: 1, dz: 0 };
    S.ctx.rb.onPreStep(() => {                           // tall box on a ring: push it over the rim for the first 1.2 s
      const e = (b0.world?.time ?? 1e9) - t0;
      if (!b0.world || e > 1.2) return false;
      const w = 0.7 + e * 0.9, av = b0.angularVelocity;
      if (av.x * dz - av.z * dx < w) { av.x = dz * w; av.z = -dx * w; }
      if (e < 0.6) { b0.velocity.x += dx * 0.1; b0.velocity.z += dz * 0.1; }
      b0.wakeUp();
      return true;
    });
    const burst = () => {
      done = true;
      const b = rec.body, gy = S.physics.heightAt(b.position.x, b.position.z);
      const pos = new THREE.Vector3(b.position.x, Math.max(gy + 0.5, b.position.y - 0.5), b.position.z);
      S.debris.splitAll(rec, { speed: 7, up: 5 });
      S.fx.dust(pos.x, gy + 1.5, pos.z, 12, [0.72, 0.6, 0.55], 2.6, 6);
      S.fx.wave(pos.x, gy, pos.z, 9, 30);
      S.sound('stone_break', pos); S.sound('debris_impact_heavy', pos);
      obj.crashAt = { x: pos.x, y: gy, z: pos.z };
      obj.hooks.onCrash?.(obj.crashAt);
    };
    S.anims.push((dt) => {
      if (done || !rec.body.world) return true;
      age += dt;
      const q = rec.body.quaternion, flat = 1 - 2 * (q.x * q.x + q.z * q.z) < 0.12;      // lies down (tilt > 83 deg)
      if ((age > 1.2 && flat) || age > 9) { burst(); return true; }
      return false;
    });
  };
  obj.hooks.onPart = (part) => { if (part.kind === 'base') upper.dead.push(part); };

  /** Event / test: knock out the base staves on the side (dx, dz); returns how many were hit. */
  obj.fall = (dx, dz) => {
    const target = Math.atan2(dz, dx);
    let n = 0;
    for (const b of base) {
      if (!b.alive) continue;
      let d = Math.atan2(b.local.z, b.local.x) - target;
      d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
      if (d < 1.2 * Math.PI * 2 / N) { S.destroyPart(b, { dir: { x: dx, y: 0, z: dz }, power: 2.5 }); n++; }
    }
    return n;
  };
  if (p.smoke) smokeColumn(S, p.x, obj.y + H, p.z, 2.4);
}
