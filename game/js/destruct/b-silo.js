// Grain silo ('silo', Frontlinie Nord farmland, levolution event): 5 rings of 12 concrete staves (11.5 m, radius 2.3 m) with a cone roof.
// The base ring carries everything: two neighbouring base staves gone -> the whole upper part topples as ONE heavy rigid compound
// towards the gap and bursts into staves on impact (dust + grain cloud). obj.fall(dx, dz) knocks out the base staves on that side;
// obj.hooks.onCrash(pos) tells the event where it came down. p: { x, z, rot (0) }.
import * as THREE from 'three';
import { groundRange, tint } from './util.js';

const N = 12, LH = 2.3, RISE = 1.7;
const WHITE = [1.75, 1.72, 1.62], RED = [1.35, 0.3, 0.22];
const Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);

export function buildSilo(S, p, rnd) {
  const lamp = p.look === 'leuchtturm', R = lamp ? 2.1 : 2.3, LV = lamp ? 7 : 5, H = LV * LH;      // Leuchtturm: schlanker, höher, rot-weiß geringelt
  const g = groundRange(S.physics, p.x, p.z, R + 0.5, R + 0.5, 0);
  const obj = S.obj('silo', p, g.min - 0.1);
  const col = (b = [1.05, 1.04, 1.0]) => tint(rnd, b, 0.07);
  const upper = { members: [], dead: [], kick: null, onBody: null };
  const ring = (lv, i) => {
    const a = ((i + (lv % 2) * 0.5) / N) * Math.PI * 2;
    return S.part(obj, { pool: 'stone', at: [Math.cos(a) * R, lv * LH + LH / 2, Math.sin(a) * R], size: [(2 * Math.PI * R / N) * 0.995, LH, 0.34], rot: [0, Math.PI / 2 - a, 0], hp: lv ? 1400 : 1000, mat: 'concrete', tint: lamp ? col(lv % 2 ? RED : WHITE) : col(), frag: 2, kind: lv ? 'ring' : 'base' });
  };

  const base = [];
  for (let i = 0; i < N; i++) base.push(ring(0, i));
  S.cell(obj, base, { material: 'concrete', cyl: { x: p.x, z: p.z, y0: obj.y, y1: obj.y + LH, r: R + 0.1 } });

  const up = [], addUp = (q, phys = false) => { q.group = upper; q.phys = phys; upper.members.push(q); up.push(q); return q; };
  for (let lv = 1; lv < LV; lv++) for (let i = 0; i < N; i++) {
    const q = addUp(ring(lv, i));
    if (lv === 1) S.link(q, [-1, 0, 1, 2].map((k) => base[(i + k + N) % N]), 3);   // loses its hold when two neighbours below are gone
  }
  const phi = Math.atan2(RISE, R), slope = Math.hypot(R, RISE);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const q = new THREE.Quaternion().setFromAxisAngle(Y, Math.PI / 2 - a).multiply(new THREE.Quaternion().setFromAxisAngle(X, phi));
    addUp(S.part(obj, { pool: 'stone', at: [Math.cos(a) * R * 0.5, H + RISE / 2, Math.sin(a) * R * 0.5], size: [2 * Math.PI * R / 8 * 0.62, 0.14, slope * 1.04], q, hp: 500, mat: 'concrete', tint: col(lamp ? RED : [0.85, 0.88, 0.9]), frag: 1, kind: 'roof' }));
  }
  addUp(S.part(obj, { pool: 'stone', at: [0, (LH + H) / 2, 0], size: [2 * R * 0.9, H - LH - 0.2, 2 * R * 0.9], hp: 1e9, mat: 'leaf', tint: col(), frag: 0, kind: 'core', hide: true }), true);
  S.cell(obj, up.filter((q) => q.kind !== 'core'), { material: 'concrete', cyl: { x: p.x, z: p.z, y0: obj.y + LH, y1: obj.y + H, r: R + 0.1 } });

  // ---------------------------------------------------------------- tipping direction (towards the gap) and the crash
  upper.kick = () => {
    const o0 = obj.toWorld(0, 0, 0);
    let dx = 0, dz = 0;
    for (const b of upper.dead) { const w = obj.toWorld(b.local.x, 0, b.local.z); dx += w.x - o0.x; dz += w.z - o0.z; }
    if (!upper.dead.length) { const a = Math.random() * 6.283; dx = Math.cos(a); dz = Math.sin(a); }
    const l = Math.hypot(dx, dz) || 1;
    dx /= l; dz /= l;
    upper.dir = { dx, dz };
    return { vel: { x: dx * 1.6, y: -0.3, z: dz * 1.6 }, ang: { x: dz * 1.15, y: 0, z: -dx * 1.15 } };
  };
  upper.onBody = (rec) => {
    let age = 0, done = false;
    // a 9 m box on a ring would just sit there: push it over the rim for the first 0.8 s (spin + sideways acceleration), gravity does the rest
    const b0 = rec.body, t0 = b0.world?.time ?? 0, { dx, dz } = upper.dir || { dx: 1, dz: 0 };
    S.ctx.rb.onPreStep(() => {
      const e = (b0.world?.time ?? 1e9) - t0;
      if (!b0.world || e > 0.8) return false;
      const w = 0.9 + e * 1.0, av = b0.angularVelocity;
      if (av.x * dz - av.z * dx < w) { av.x = dz * w; av.z = -dx * w; }
      if (e < 0.5) { b0.velocity.x += dx * 0.1; b0.velocity.z += dz * 0.1; }
      b0.wakeUp();
      return true;
    });
    const burst = () => {
      done = true;
      const b = rec.body, gy = S.physics.heightAt(b.position.x, b.position.z);
      const pos = new THREE.Vector3(b.position.x, Math.max(gy + 0.5, b.position.y - 0.5), b.position.z);
      S.debris.splitAll(rec, { speed: 7, up: 5 });
      S.fx.dust(pos.x, gy + 1.5, pos.z, 10, [0.72, 0.7, 0.66], 2.4, 5);
      S.fx.dust(pos.x, gy + 1.2, pos.z, 8, [0.92, 0.82, 0.5], 1.6, 6);      // grain
      S.fx.wave(pos.x, gy, pos.z, 8, 30);
      S.sound('stone_break', pos);
      S.sound('debris_impact_heavy', pos);
      obj.crashAt = { x: pos.x, y: gy, z: pos.z };
      obj.hooks.onCrash?.(obj.crashAt);
    };
    S.anims.push((dt) => {
      if (done || !rec.body.world) return true;
      age += dt;
      const hAbove = rec.body.position.y - S.physics.heightAt(rec.body.position.x, rec.body.position.z);
      const q = rec.body.quaternion, flat = 1 - 2 * (q.x * q.x + q.z * q.z) < 0.09;   // lies down (tilt > 85 deg), e.g. on the stub of the base ring
      if ((age > 0.8 && (hAbove < 3.6 || flat)) || age > 7) { burst(); return true; }   // came down or timeout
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
}
