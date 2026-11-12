// Water tower: 4 braced timber legs, ladder, wooden-stave tank with iron hoops on a plank platform, small
// thatch roof. Two legs gone -> the whole upper part topples as one heavy rigid compound, and when it crashes
// the tank bursts: staves / hoops / planks fly as separate rigid pieces, big water splash + ground wave
// (puts out fires nearby). Shooting the tank only makes cosmetic water leaks.
import * as THREE from 'three';
import { groundRange, tint } from './util.js';

const HP = 6.2;          // platform top
const R = 1.4;           // tank radius
const TH = 2.8;          // tank height
const rndf = Math.random;

export function buildWaterTower(S, p, rnd) {
  const g = groundRange(S.physics, p.x, p.z, 2.4, 2.4, p.rot);
  const obj = S.obj('watertower', p, g.min - 0.05);
  const gRel = (lx, lz) => S.physics.heightAt(obj.x + lx * obj.c + lz * obj.s, obj.z - lx * obj.s + lz * obj.c) - obj.y;
  const col = (b = [0.8, 0.74, 0.68], v = 0.14) => tint(rnd, b, v);
  const wood = (at, size, rot, hp, kind, b, frag = 1, mat = 'wood') => S.part(obj, { pool: 'wood', at, size, rot, hp, mat, tint: col(b), frag, kind });
  const upper = { members: [], deadLegs: [], onBody: null, kick: null };
  const addUpper = (q, phys = true) => { q.group = upper; q.phys = phys; upper.members.push(q); return q; };

  // ---------------------------------------------------------------- legs, braces, ladder
  const legs = [];
  const LEAN = 0.055;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const bx = sx * 1.9, bz = sz * 1.9, bottom = gRel(bx, bz) - 0.3, top = HP - 0.05, h = top - bottom;
    const leg = wood([bx - sx * Math.sin(LEAN) * h / 2, (bottom + top) / 2, bz - sz * Math.sin(LEAN) * h / 2], [0.34, h, 0.34], [-sz * LEAN, 0, sx * LEAN], 190, 'leg', [0.65, 0.6, 0.54], 2);
    S.cell(obj, [leg], { material: 'wood' });
    legs.push(leg);
  }
  const brace = (at, size, rot) => { const b = wood(at, size, rot, 40, 'brace', [0.7, 0.65, 0.58]); S.link(b, legs, 3); return b; };
  for (const y of [2.1, 4.3]) {
    const half = 1.9 - (y / HP) * 0.33;
    for (const s of [-1, 1]) { brace([0, y, s * half], [half * 2, 0.14, 0.14], null); brace([s * half, y, 0], [0.14, 0.14, half * 2], null); }
  }
  for (const s of [-1, 1]) {
    for (const a of [0.8, -0.8]) {
      brace([0, 3.2, s * 1.75], [3.5, 0.12, 0.08], [0, 0, a]);
      brace([s * 1.75, 3.2, 0], [0.08, 0.12, 3.5], [a, 0, 0]);
    }
  }
  for (const sx of [-0.3, 0.3]) { const r = brace([sx, HP / 2, 2.05], [0.07, HP, 0.07], null); r.kind = 'ladder'; }
  for (let k = 0; k < 14; k++) { const r = brace([0, 0.5 + k * 0.4, 2.05], [0.6, 0.05, 0.05], null); r.kind = 'ladder'; }

  // ---------------------------------------------------------------- platform
  const planks = [];
  for (let i = 0; i < 7; i++) {
    const pl = addUpper(wood([0, HP + 0.075, -1.65 + i * 0.55], [3.8, 0.15, 0.53], null, 80, 'floor', [0.8, 0.74, 0.68], 2));
    S.link(pl, legs, 3);
    planks.push(pl);
  }
  S.cell(obj, planks, { material: 'wood' });

  // ---------------------------------------------------------------- tank: staves + hoops (+ hidden physics core)
  const cy = HP + 0.15 + TH / 2;
  const nS = 14, staves = [], hoops = [];
  for (let i = 0; i < nS; i++) {
    const a = (i / nS) * Math.PI * 2;
    const st = addUpper(wood([Math.cos(a) * R, cy, Math.sin(a) * R], [(2 * Math.PI * R / nS) * 0.99, TH, 0.13], [0, Math.PI / 2 - a, 0], 70, 'stave', [0.95, 0.88, 0.8], 2), false);
    staves.push(st);
  }
  for (const hy of [HP + 0.15 + 0.55, HP + 0.15 + TH - 0.55]) {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + 0.2, rr = R + 0.1;
      const hp = addUpper(wood([Math.cos(a) * rr, hy, Math.sin(a) * rr], [(2 * Math.PI * rr / 8) * 1.0, 0.11, 0.1], [0, Math.PI / 2 - a, 0], 160, 'hoop', [0.28, 0.28, 0.3], 1, 'metal'), false);
      hoops.push(hp);
    }
  }
  const core = S.part(obj, { pool: 'wood', at: [0, cy, 0], size: [2.5, TH - 0.1, 2.5], hp: 1e9, mat: 'leaf', tint: col(), frag: 0, kind: 'core', hide: true });
  addUpper(core, true);
  S.cell(obj, [...staves, ...hoops], { material: 'wood' });

  // ---------------------------------------------------------------- small roof
  const posts = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    posts.push(addUpper(wood([sx * 1.7, HP + 1.8, sz * 1.7], [0.14, 3.4, 0.14], null, 60, 'rpost', [0.7, 0.65, 0.58], 1), false));
  }
  const phi = 0.4, yR = HP + 3.55;
  for (const sgn of [1, -1]) {
    const roof = addUpper(S.part(obj, { pool: 'thatch', at: [0, yR - 0.5 * Math.sin(phi) * 2.4 * 0.5, sgn * 1.1], size: [4.4, 0.16, 2.5], rot: [sgn * phi, 0, 0], hp: 60, mat: 'thatch', tint: tint(rnd, [1, 0.95, 0.85], 0.12), frag: 2, kind: 'roof' }));
    S.cell(obj, [roof], { material: 'thatch' });
  }

  // ---------------------------------------------------------------- collapse + burst
  const tip = (cen) => {
    let dx = 0, dz = 0;
    for (const l of upper.deadLegs) { dx += l.local.x; dz += l.local.z; }
    const w = obj.toWorld(dx, 0, dz), o0 = obj.toWorld(0, 0, 0);
    let vx = w.x - o0.x, vz = w.z - o0.z;
    const l = Math.hypot(vx, vz) || 1;
    vx /= l; vz /= l;
    return { vel: { x: vx * 2.2, y: -0.5, z: vz * 2.2 }, ang: { x: vz * 0.9, y: 0, z: -vx * 0.9 } };
  };
  upper.kick = tip;
  upper.onBody = (rec) => {
    let prev = 0, age = 0, done = false;
    const burst = () => {
      done = true;
      const b = rec.body;
      const pos = new THREE.Vector3(b.position.x, Math.max(S.physics.heightAt(b.position.x, b.position.z) + 0.3, b.position.y - 0.5), b.position.z);
      S.debris.splitAll(rec, { speed: 6, up: 6 });
      S.fx.water(pos.x, pos.y, pos.z, 46, 9, null, 1.4);
      S.fx.water(pos.x, pos.y + 0.5, pos.z, 18, 14, null, 0.5);
      S.fx.wave(pos.x, S.physics.heightAt(pos.x, pos.z), pos.z, 7, 28);
      S.fx.dust(pos.x, pos.y, pos.z, 6, [0.6, 0.5, 0.38], 1.2, 3);
      S.fx.dust(pos.x, pos.y + 0.6, pos.z, 10, [0.85, 0.93, 1], 1.5, 5);
      S.fire?.extinguishArea(pos, 6.5);
      S.sound('wood_break', pos);
      S.sound('water_burst', pos);
      obj.crashAt = { x: pos.x, y: S.physics.heightAt(pos.x, pos.z), z: pos.z };
      obj.hooks.onCrash?.(obj.crashAt);   // levolution events (Frontlinie Nord) hook in here
    };
    S.anims.push((dt) => {
      if (done || !rec.body.world) return true;
      age += dt;
      const v = rec.body.velocity, sp = Math.hypot(v.x, v.y, v.z);
      const hAbove = rec.body.position.y - S.physics.heightAt(rec.body.position.x, rec.body.position.z);
      // crash: it came down to (near) the ground, or it was slowed hard by something
      if (age > 0.4 && (hAbove < 2.9 || (prev > 4 && sp < prev * 0.55))) { burst(); return true; }
      if (age > 6) { burst(); return true; }
      prev = sp;
      return false;
    });
  };
  obj.hooks.onPart = (part) => {
    if (part.kind !== 'leg') return;
    upper.deadLegs.push(part);
    if (upper.deadLegs.length >= 2) for (const l of legs) S.collapse(l, 0.35 + rnd() * 0.5);
  };
  // shooting the tank: cosmetic water leaks
  obj.hooks.onHurt = (part, point, dir) => {
    if (part.kind !== 'stave' || !point) return;
    const out = new THREE.Vector3(point.x - obj.x, 0, point.z - obj.z).normalize();
    out.y = 0.15;
    S.fx.water(point.x, point.y, point.z, 6, 5, out, 0.3);
    let t = 0;
    S.anims.push((dt) => {
      t += dt;
      if (rndf() < 0.7) S.fx.water(point.x, point.y, point.z, 1, 3.5, out, 0.25);
      return t > 1.6 || !part.alive && t > 0.8;
    });
  };
}
