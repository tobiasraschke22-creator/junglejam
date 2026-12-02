// Neonviertel roofs and fire escapes (shared pools only).
//   nroof  roof gear of one apartment block (p = the block: x, z, rot, w, d, floors): water tank on stilts, antenna masts with red
//          blink lights, roof AC row, a small neon roof sign. Local frame = the block's frame; the stair opening is at local x < -w/2 + 7.
//   nfire  fire escape on a facade (local +z = outward): landings, railings, diagonal flights, ladder         { floors }
import { neonKit, PALETTE, pickOf } from './b-neon-kit.js';
import { K as BK } from './b-city-wall.js';
import { groundRange } from './util.js';

const t = (a, k = 1) => ({ r: a[0] * k, g: a[1] * k, b: a[2] * k });
const TANK = [[0.35, 0.5, 0.55], [0.5, 0.35, 0.3], [0.4, 0.42, 0.5]];

function nroof(S, p, R) {
  const { w, d } = p, n = p.floors || 4, g = groundRange(S.physics, p.x, p.z, w / 2, d / 2, p.rot).min - 0.03;
  const K = neonKit(S, p, R, 'nroof', 1, 1, g + 0.02), top = BK.F0 + n * BK.H + 0.05;
  const x0 = -w / 2 + 8.5, x1 = w / 2 - 1.8, z0 = -d / 2 + 1.8, z1 = d / 2 - 1.8, rx = () => x0 + R() * (x1 - x0), rz = () => z0 + R() * (z1 - z0);
  if (x1 - x0 < 3) return;
  // water tank on four legs (cover on the roof)
  const tx = rx(), tz = rz(), tc = pickOf(R, TANK);
  const legs = [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]].map(([a, b]) => K.solid('cmetal', [tx + a, top + 0.7, tz + b], [0.12, 1.4, 0.12], 150, 'metal', t([0.2, 0.2, 0.22])));
  const tank = K.part('drum', [tx, top + 2.3, tz], [2.0, 1.8, 2.0], 160, 'metal', t(tc), { frag: 2 });
  const tw = K.obj.toWorld(tx, 0, tz);
  K.link(tank, legs, 2); K.cell(tank, { cyl: { x: tw.x, z: tw.z, y0: K.obj.y + top + 1.4, y1: K.obj.y + top + 3.2, r: 1.0 }, material: 'metal' });
  K.dark([tx, top + 3.28, tz], [2.1, 0.08, 2.1], 40);
  // antenna masts with red aircraft lights
  for (let i = 0; i < (K.low ? 1 : 2); i++) {
    const ax = rx(), az = rz(), h = 4 + R() * 3.5;
    const mast = K.solid('cmetal', [ax, top + h / 2, az], [0.1, h, 0.1], 90, 'metal', t([0.45, 0.45, 0.5]));
    const bar = K.part('cmetal', [ax, top + h * 0.8, az], [1.1, 0.05, 0.05], 30, 'metal', t([0.5, 0.5, 0.55])); bar.phys = false; K.link(bar, [mast], 1);
    const l = K.glow([ax, top + h + 0.08, az], [0.12, 0.12, 0.12], [1.0, 0.08, 0.08], { k: 3, keep: true }); K.link(l, [mast], 1);
  }
  // roof AC row + a small roof sign facing the street (front = local +z)
  for (let i = 0, m = K.low ? 1 : 2 + Math.floor(R() * 3), ax = rx(), az = rz(); i < m; i++) K.part('cmetal', [ax + i * 1.0, top + 0.4, az], [0.85, 0.7, 0.8], 40, 'metal', t([0.7, 0.72, 0.74], 0.5), { frag: 1 }).phys = false;
  const c = pickOf(R, PALETTE), sx = rx();
  K.glow([sx, top + 1.1, d / 2 - 0.6], [2.2, 0.12, 0.08], c, { k: 2.2 });
  K.glow([sx, top + 1.7, d / 2 - 0.6], [2.2, 0.12, 0.08], pickOf(R, PALETTE), { k: 2.2 });
  K.dark([sx - 1.0, top + 0.8, d / 2 - 0.6], [0.08, 1.6, 0.08], 40).phys = false; K.dark([sx + 1.0, top + 0.8, d / 2 - 0.6], [0.08, 1.6, 0.08], 40).phys = false;
}

function nfire(S, p, R) {
  const fl = p.floors || 3, K = neonKit(S, p, R, 'nfire', 1.2, 1.2), W = 1.7, D = 1.1, steel = t([0.16, 0.17, 0.2]);
  const wall = K.part('cmetal', [0, 0.1, 0.03], [W, 0.2, 0.06], 1e9, 'metal', steel); wall.phys = false;
  const ys = [];
  for (let f = 1; f <= fl; f++) ys.push(BK.F0 + f * BK.H - 0.15);
  ys.forEach((y, i) => {
    const pl = K.part('cmetal', [0, y, D / 2 + 0.05], [W, 0.06, D], 80, 'metal', steel, { frag: 1 }); pl.phys = false;
    for (const s of [-1, 1]) K.beam('cmetal', [s * W / 2, y, 0.1], [s * W / 2, y + 1.0, 0.1], 0.04, 'metal', steel, 10);
    K.beam('cmetal', [-W / 2, y + 1.0, D + 0.05], [W / 2, y + 1.0, D + 0.05], 0.04, 'metal', steel, 10);
    for (const s of [-1, 1]) K.beam('cmetal', [s * W / 2, y + 1.0, 0.1], [s * W / 2, y + 1.0, D + 0.05], 0.04, 'metal', steel, 10);
    if (i > 0) {                                                                   // diagonal flight from the landing below
      const y0 = ys[i - 1], sx = i % 2 ? -0.5 : 0.5;
      for (const s of [-0.3, 0.3]) K.beam('cmetal', [sx + s, y0 + 0.05, D + 0.2], [-sx + s, y, 0.2], 0.05, 'metal', steel, 10);
      for (let k = 1; k < (K.low ? 3 : 6); k++) { const u = k / 6; K.part('cmetal', [sx - 2 * sx * u, y0 + (y - y0) * u, D + 0.2 - (D) * u], [0.7, 0.03, 0.18], 10, 'metal', steel).phys = false; }
    }
  });
  const y0 = BK.F0 + 2.7;
  for (const s of [-0.28, 0.28]) K.beam('cmetal', [s, 0.1, D + 0.15], [s, y0, D + 0.15], 0.035, 'metal', steel, 8);   // ladder to the street
  for (let y = 0.4; y < y0; y += 0.35) K.beam('cmetal', [-0.28, y, D + 0.15], [0.28, y, D + 0.15], 0.03, 'metal', steel, 8);
  if (R() < 0.5) K.glow([0, ys[0] + 0.6, D * 0.3], [0.5, 0.06, 0.06], pickOf(R, PALETTE), { k: 1.8 });
}

export const ROOF_BUILD = { nroof, nfire };
