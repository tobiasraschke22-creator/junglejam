// Parked cars: body + cabin + wheels + window glass, one box collider. Bullets shatter the glass, heavy damage sets the
// car on fire and it burns out to a black wreck (no explosion). A real blast flips it as a rigid body (pushable wreck).
import * as THREE from 'three';
import { groundRange, tint } from './util.js';
import { makeWobble } from './car-wobble.js';
import { CITY } from '../world/layout.js';

const DARK = { r: 0.05, g: 0.05, b: 0.055 };
// real-world parked-car colours: silver, white, black, taxi cream, dark blue/green/red, brown, grey (muted, not toy-bright)
const PAINT = [0xb9bcc0, 0xe4e4e0, 0x1b1c1f, 0xe2d6a4, 0x1e2d4f, 0x2f4a3c, 0x6e2226, 0x5a4636, 0x7d858c, 0x9aa0a4];

export function buildCar(S, p, rnd) {
  const g = groundRange(S.physics, p.x, p.z, 2.2, 1.0, p.rot);
  const obj = S.obj('car', p, g.max - 0.02);
  const c = new THREE.Color(p.color ?? 0x777777);
  if (rnd() < 0.55) c.setHex(PAINT[Math.floor(rnd() * PAINT.length)]);          // most cars get a realistic muted colour
  const dirt = 0.72 + rnd() * 0.28;                                              // dusty / washed
  const paint = (k = 1) => tint(rnd, [c.r * k * dirt, c.g * k * dirt, c.b * k * dirt], 0.05);
  const low = S.ctx?.quality?.key === 'low', CAR = low ? 'cmetal' : 'ccar';           // medium+: own pool with rounded chamfer boxes (city-mat.js)
  const mk = (pool, at, size, mat, tn, hp = 1e9, frag = 0) => S.part(obj, { pool, at, size, hp, mat, tint: tn, frag, kind: 'car' });
  const body = mk(CAR, [0, 0.6, 0], [4.3, 0.6, 1.8], 'metal', paint());
  const cab = mk(CAR, [-0.25, 1.12, 0], [2.3, 0.48, 1.6], 'metal', low ? paint(0.92) : { r: 0.035, g: 0.045, b: 0.055 });   // dunkle Fensterfläche, Dach und Säulen in Wagenfarbe (nicht auf Niedrig)
  const wheels = [[-1.4, -0.8], [-1.4, 0.8], [1.4, -0.8], [1.4, 0.8]].map(([x, z]) => mk(CAR, [x, 0.33, z], [0.66, 0.66, 0.24], 'metal', DARK));
  const glass = [
    mk('cglass', [-0.25, 1.14, 0.82], [2.0, 0.34, 0.03], 'glass', tint(rnd, [0.9, 1, 1], 0.1), 6, 1),
    mk('cglass', [-0.25, 1.14, -0.82], [2.0, 0.34, 0.03], 'glass', tint(rnd, [0.9, 1, 1], 0.1), 6, 1),
    mk('cglass', [0.93, 1.1, 0], [0.04, 0.34, 1.44], 'glass', tint(rnd, [0.9, 1, 1], 0.1), 6, 1),
    mk('cglass', [-1.43, 1.1, 0], [0.04, 0.34, 1.44], 'glass', tint(rnd, [0.9, 1, 1], 0.1), 6, 1),
  ];
  const detail = (pool, at, size, tn) => { const q = mk(pool, at, size, 'metal', tn); q.phys = false; return q; };
  const lamp = (x, z, tn) => detail('cglow', [x, 0.62, z], [0.03, 0.1, 0.26], tn);
  const SNOW = { r: 1.6, g: 1.65, b: 1.7 };                                                                    // winter: snow on roof, bonnet and boot
  const snow = CITY?.snow ? [detail('cpanel', [-0.25, 1.38, 0], [2.2, 0.1, 1.5], SNOW), detail('cpanel', [1.4, 0.93, 0], [1.3, 0.07, 1.65], SNOW), detail('cpanel', [-1.65, 0.93, 0], [1.0, 0.07, 1.65], SNOW)] : [];
  const all = [body, cab, ...wheels, ...glass, ...snow,
    detail('cplaster', [-2.16, 0.46, 0], [0.02, 0.12, 0.5], { r: 0.9, g: 0.9, b: 0.85 }),                                                  // rear plate
    lamp(-2.16, 0.68, { r: 0.55, g: 0.04, b: 0.03 }), lamp(-2.16, -0.68, { r: 0.55, g: 0.04, b: 0.03 })];                                 // tail lights
  if (!low) all.push(detail('cmetal', [-0.28, 1.375, 0], [2.0, 0.07, 1.56], paint(0.92)), detail('cmetal', [-0.25, 0.93, 0], [2.5, 0.08, 1.7], paint(0.9)),
    ...[1.02, -1.4, -0.3].flatMap((x) => [-0.81, 0.81].map((z) => detail('cmetal', [x === 1.02 ? 0.86 : x, 1.14, z], [0.09, 0.42, 0.03], paint(0.9)))),
    detail('cmetal', [2.17, 0.42, 0], [0.08, 0.2, 1.74], DARK), detail('cmetal', [-2.17, 0.36, 0], [0.08, 0.16, 1.74], DARK), detail('cmetal', [2.155, 0.64, 0], [0.02, 0.12, 0.8], DARK),
    lamp(2.165, 0.66, { r: 0.75, g: 0.74, b: 0.66 }), lamp(2.165, -0.66, { r: 0.75, g: 0.74, b: 0.66 }));
  const hs = { hp: 260, state: 0, glassGone: false };
  const cell = S.cell(obj, all, { fixed: { at: [0, 0.75, 0], half: [2.15, 0.75, 0.92] }, handler: hs, material: 'metal' });
  void cell;
  const pos = () => obj.toWorld(0, 1.0, 0);
  const kick = makeWobble(S, obj, all, hs);

  function shatter(dir, attacker) {
    if (hs.glassGone) return;
    hs.glassGone = true;
    for (const q of glass) if (q.alive) S.destroyPart(q, { dir, power: 2.5, attacker });
  }
  function burnOut() {
    hs.state = 2;
    for (const q of all) {
      if (!q.alive || q.idx < 0) continue;
      q.tint = { r: 0.07, g: 0.065, b: 0.06 };
      S.shade(q);
    }
  }
  function ignite() {
    hs.state = 1;
    let t = 0, acc = 0;
    S.anims.push((dt) => {
      if (hs.state !== 1) return true;
      t += dt; acc += dt;
      if (acc > 0.18) {
        acc = 0;
        const q = pos();
        S.fx.flame(q.x + (rnd() - 0.5) * 1.6, q.y - 0.2, q.z + (rnd() - 0.5) * 1.6, 1.4);
        if (rnd() < 0.7) S.fx.smoke(q.x, q.y + 0.5, q.z, 1, 0.9);
      }
      if (t > 16) { burnOut(); return true; }
      return false;
    });
  }
  function flip(dir, attacker) {
    hs.state = 3;
    const d = dir ? new THREE.Vector3(dir.x, 0, dir.z).normalize() : new THREE.Vector3(0, 0, 1);
    S.releaseChunk(all.filter((q) => q.alive), {
      attacker,
      kick: () => ({ vel: { x: d.x * 4, y: 5.5 + rnd() * 2, z: d.z * 4 }, ang: { x: d.z * 3.2, y: (rnd() - 0.5) * 2, z: -d.x * 3.2 } }),
    });
  }
  hs.damage = (amount, point, dir, attacker, blast) => {
    if (hs.state === 3) return;
    if (blast && amount >= 38) { shatter(dir, attacker); if (hs.state === 0) ignite(); flip(dir, attacker); return; }
    hs.hp -= amount;
    if (point && !blast) S.fx.sparks(point.x, point.y, point.z, 3);
    if (!blast) { S.sound('metal_hit', point); kick(dir, Math.min(2, 0.6 + amount * 0.03)); }
    if (hs.hp < 190) shatter(dir, attacker);
    if (hs.hp < 80 && hs.state === 0) ignite();
    if (hs.hp <= -60 && hs.state === 1) burnOut();
  };
}
