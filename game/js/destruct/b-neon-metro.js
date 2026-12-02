// Neonviertel U-Bahn hall (prop 'nmetro' at the plaza centre). The pit itself is terrain (maps/urban-neon/geo.js: floor -3.7 m);
// this builds everything standing in / over it: roof slab (= Lotosplatz, walkable, flush with the street), pillars, wall panels,
// four stair channels (9 treads of 0.4 x 0.7 m), rails, two train cars with a gap (cover), ceiling lights, entrance signs.
// All colliders are indestructible concrete; the slab cells carry group 'roof-slab' so the flag pole does not stand on them.
import { neonKit, PALETTE } from './b-neon-kit.js';
import { FLOOR, SLAB_TOP, CHANNELS, HALL, SLAB, CH_W, CH_LEN } from '../maps/urban-neon/geo.js';

const t = (a, k = 1) => ({ r: a[0] * k, g: a[1] * k, b: a[2] * k });
const Y = (w) => w + 0.02;                                   // world y -> local y of the object (obj.y = -0.02)
const CONC = [0.5, 0.5, 0.58], WALL = [0.42, 0.44, 0.52];

export function nmetro(S, p, R) {
  const K = neonKit(S, p, R, 'nmetro', 12, 12, 0), roof = [];
  const solid = (at, size, base, tag) => { const q = K.solid('cpanel', at, size, 1e9, 'concrete', t(base), { frag: 0 }); if (tag) q.cell.data.group = tag; return q; };
  // roof slab (Lotosplatz)
  const sw = (SLAB.x1 - SLAB.x0) / 4;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    roof.push(solid([SLAB.x0 + sw * (i + 0.5), Y(SLAB_TOP - 0.25), SLAB.z0 + sw * (j + 0.5)], [sw - 0.01, 0.5, sw - 0.01], CONC, 'roof-slab'));
  }
  // wall panels hiding the terrain slopes around the hall (openings where the channels join)
  const wy = Y((FLOOR - 0.46) / 2), wh = -0.46 - FLOOR;
  for (const s of [-1, 1]) for (const [a, b] of [[HALL.z0 - 0.4, -CH_W], [CH_W, HALL.z1 + 0.4]]) {
    solid([s * (HALL.x1 + 0.45), wy, (a + b) / 2], [0.7, wh, b - a], WALL);
    solid([(a + b) / 2, wy, s * (HALL.z1 + 0.45)], [b - a, wh, 0.7], WALL);
  }
  // pillars, benches
  for (const x of [-5.5, 5.5]) for (const z of [-6, 0, 6]) {
    solid([x, Y(FLOOR + 1.6), z], [0.9, 3.2, 0.9], [0.6, 0.6, 0.66]);
    K.glow([x + 0.47, Y(FLOOR + 1.4), z], [0.03, 2.2, 0.3], PALETTE[(x > 0 ? 1 : 5)], { k: 1.3 });
  }
  for (const x of [-8.2, 8.2]) for (const z of [-3, 3]) K.solid('cmetal', [x, Y(FLOOR + 0.25), z], [0.5, 0.5, 1.8], 200, 'metal', t([0.12, 0.13, 0.16]));
  // tracks: two rails + sleepers, yellow safety lines
  for (const x of [-0.72, 0.72]) K.part('cmetal', [x, Y(FLOOR + 0.1), 0], [0.09, 0.12, 20], 1e9, 'metal', t([0.5, 0.5, 0.55])).phys = false;
  for (let z = -9.5; z <= 9.5; z += 1) K.part('wood', [0, Y(FLOOR + 0.04), z], [2.2, 0.08, 0.28], 1e9, 'wood', t([0.2, 0.15, 0.1])).phys = false;
  for (const x of [-3.3, 3.3]) K.glow([x, Y(FLOOR + 0.02), 0], [0.12, 0.02, 19], [1.0, 0.8, 0.1], { k: 0.8, keep: true });
  // two train cars with a gap in the middle (cover; both ends stay 1 m from the wall)
  for (const s of [-1, 1]) {
    const zc = s * 4.4, y = Y(FLOOR + 1.95);
    K.solid('cmetal', [0, y, zc], [2.8, 3.3, 6.6], 900, 'metal', t([0.62, 0.72, 0.78]));
    for (const x of [-1.43, 1.43]) {
      K.glow([x, y + 0.5, zc], [0.04, 0.7, 5.8], [1.0, 0.95, 0.8], { k: 1.3, keep: true });
      K.glow([x, y - 0.3, zc], [0.04, 0.12, 6.2], PALETTE[s > 0 ? 0 : 1], { k: 2 });
      for (const dz of [-2.0, 0, 2.0]) K.dark([x, y - 0.35, zc + dz], [0.05, 2.0, 0.9], 40).phys = false;
    }
    K.glow([0, y + 0.4, zc - s * 3.32], [1.4, 0.6, 0.04], [1.0, 0.98, 0.9], { k: 2.2, keep: true });
  }
  // ceiling lights (cool white strips + magenta accents under the slab)
  for (let z = -8; z <= 8; z += 4) for (const x of [-7.5, 0, 7.5]) K.glow([x, Y(-0.55), z], [x ? 0.2 : 0.3, 0.05, 2.4], x ? [0.75, 0.9, 1.0] : [1.0, 0.2, 0.7], { k: 1.5, keep: true });
  for (const ch of CHANNELS) stairs(K, solid, ch);
  void CH_LEN;
}

/** One stair channel: 9 treads, side walls up to a railing, entrance sign. */
function stairs(K, solid, ch) {
  const { dx, dz } = ch, wide = CH_W * 2, base = 10;
  const at = (a, across) => [dx ? dx * a : across, dz ? dz * a : across];
  const box = (len, h, across) => (dx ? [len, h, across] : [across, h, len]);
  for (let i = 0; i < 9; i++) {
    const last = i === 8, len = last ? 2.1 : 0.7, a = base + 0.5 + 0.7 * i + len / 2, top = FLOOR + 0.4 * (i + 1), [x, z] = at(a, 0);   // the last tread reaches over the steep terrain rim to the street
    solid([x, Y((top + FLOOR) / 2), z], box(len, top - FLOOR, wide), [0.62, 0.62, 0.68]);
    const [gx, gz] = at(a - 0.3, 0);
    K.glow([gx, Y(top + 0.01), gz], box(0.06, 0.02, wide - 0.1), i % 2 ? [0.8, 0.9, 1.0] : [0.2, 0.9, 1.0], { k: 1.0, keep: i % 3 === 0 });
  }
  const len = CH_LEN - base + 0.4, mid = base + len / 2 - 0.2, top = 0.95, bot = FLOOR, h = top - bot;
  for (const s of [-1, 1]) {
    const [x, z] = at(mid, s * (CH_W + 0.35));
    solid([x, Y((top + bot) / 2), z], box(len, h, 0.7), [0.4, 0.42, 0.5]);
    const [lx, lz] = at(mid, s * (CH_W - 0.02));
    K.glow([lx, Y(-0.6), lz], box(len - 0.6, 0.05, 0.04), PALETTE[s > 0 ? 1 : 0], { k: 1.4, keep: true });          // light strip along the stair wall
  }
  // entrance sign: pole + blue plate with a white glowing "U" (three bars), on the street end
  const [px, pz] = at(CH_LEN + 0.6, CH_W + 0.8);
  K.solid('cmetal', [px, Y(1.8), pz], [0.1, 3.6, 0.1], 120, 'metal', t([0.2, 0.2, 0.25]));
  const sx = dx ? [0.1, 1.0, 1.0] : [1.0, 1.0, 0.1], f = dx ? 0.07 : 0, g = dz ? 0.07 : 0;
  K.part('cmetal', [px, Y(3.5), pz], sx, 80, 'metal', t([0.05, 0.2, 0.55])).phys = false;
  for (const o of [-0.25, 0.25]) K.glow([px + (dx ? f * dx : o), Y(3.5), pz + (dz ? g * dz : o)], dx ? [0.03, 0.6, 0.1] : [0.1, 0.6, 0.03], [0.9, 0.95, 1.0], { k: 2.2, keep: true });
  K.glow([px + (dx ? f * dx : 0), Y(3.22), pz + (dz ? g * dz : 0)], dx ? [0.03, 0.1, 0.6] : [0.6, 0.1, 0.03], [0.9, 0.95, 1.0], { k: 2.2, keep: true });
}

export const METRO_BUILD = { nmetro };
