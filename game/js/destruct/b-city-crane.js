// Tower crane (map berlin-site): concrete base, lattice mast in 5 m sections (each section = hidden collider core + visible
// posts and bars), slewing unit with cab, jib with counter jib, hook. Every section rests on the one below it, so shooting
// the mast makes the crane come down in pieces.
import * as THREE from 'three';
import { kit } from './b-city-kit.js';

const YEL = [1.0, 0.78, 0.08], GREY = [0.55, 0.57, 0.6];
const qz = (a) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, a));

export function crane(S, p, rnd) {
  const H = p.h || 35, SEC = 5, n = Math.round(H / SEC), W = 1.7, jib = p.jib || 30, { part, solid, link } = kit(S, p, rnd, 'crane', 3, 3);
  const base = solid('cpanel', [0, 0.6, 0], [5.0, 1.2, 5.0], 1500, 'concrete', [0.62, 0.62, 0.6], { frag: 3, kind: 'foundation' });
  let below = base;
  for (let k = 0; k < n; k++) {
    const y0 = 1.2 + k * SEC, yc = y0 + SEC / 2;
    const core = solid('cmetal', [0, yc, 0], [W - 0.2, SEC, W - 0.2], 300, 'metal', YEL, { frag: 1, hide: true });
    link(core, [below], 1);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) link(part('cmetal', [sx * W / 2, yc, sz * W / 2], [0.16, SEC, 0.16], 60, 'metal', YEL, { frag: 0 }), [core], 1);
    for (const [ax, az, ry] of [[1, 0, 0], [0, 1, 0]]) link(part('cmetal', [ax * W / 2, yc, az * W / 2], [ax ? 0.08 : W, 0.08, az ? 0.08 : W], 30, 'metal', YEL, { frag: 0 }), [core], 1);
    link(part('cmetal', [0, yc, W / 2], [W * 1.3, 0.07, 0.07], 30, 'metal', YEL, { frag: 0, rot: [0, 0, 0.75] }), [core], 1);   // one diagonal brace per section
    below = core;
  }
  const yT = 1.2 + n * SEC;
  const slew = part('cmetal', [0, yT + 0.5, 0], [2.0, 1.0, 2.0], 220, 'metal', GREY, { frag: 1 });
  link(slew, [below], 1);
  link(part('cmetal', [-0.2, yT + 1.8, 1.3], [1.4, 1.6, 1.5], 100, 'metal', [0.9, 0.9, 0.92], { frag: 1 }), [slew], 1);
  link(part('cglass', [-0.2, yT + 1.95, 2.07], [1.2, 0.8, 0.04], 8, 'glass', [0.9, 1, 1], { frag: 1 }), [slew], 1);
  const top = part('cmetal', [jib / 2 - 6, yT + 2.5, 0], [jib + 12, 0.2, 0.2], 140, 'metal', YEL, { frag: 0 });   // top chord (jib + counter jib)
  const bot = part('cmetal', [jib / 2 - 6, yT + 1.0, 0], [jib + 12, 0.2, 0.2], 140, 'metal', YEL, { frag: 0 });
  link(top, [slew], 1); link(bot, [slew], 1);
  const m = Math.round((jib + 12) / 2.6), dl = (jib + 12) / m;
  for (let i = 0; i < m; i++) {
    const a = Math.atan2(1.5, dl) * (i % 2 ? -1 : 1);
    link(part('cmetal', [-6 + (i + 0.5) * dl, yT + 1.75, 0], [Math.hypot(dl, 1.5), 0.1, 0.1], 25, 'metal', YEL, { q: qz(a), frag: 0 }), [top, bot], 1);
  }
  const tower = part('cmetal', [0, yT + 4.0, 0], [0.3, 3.0, 0.3], 120, 'metal', YEL, { frag: 0 });                    // pendant mast
  link(tower, [slew], 1);
  for (let i = 0; i < 3; i++) link(part('cpanel', [-5 + i * 0.01, yT + 1.7 + (i === 2 ? 1.1 : 0), (i % 2 ? 0.55 : -0.55)], [1.8, 1.0, 1.0], 300, 'concrete', [0.6, 0.6, 0.58], { frag: 3 }), [slew], 1);   // counterweights
  const hx = jib * 0.72;
  const line = part('cmetal', [hx, yT - 11, 0], [0.04, 24, 0.04], 15, 'metal', [0.1, 0.1, 0.1], { frag: 0 });
  link(line, [bot], 1);
  link(part('cmetal', [hx, yT - 23.2, 0], [0.5, 0.5, 0.5], 60, 'metal', [0.9, 0.2, 0.15], { frag: 1 }), [line], 1);
}
