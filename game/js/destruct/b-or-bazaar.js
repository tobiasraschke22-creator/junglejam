// Altstadt bazaar props (Karte urban-altstadt): market stall with striped cloth awning (destructible), carpets on the ground and hanging at
// the back wall, goods, hand cart, jerrycan stacks, clay pots, cable runs across lanes. Mostly low and cheap: existing instanced pools only.
import { kit } from './b-city-kit.js';

const CLOTH = [[1.7, 0.45, 0.3], [0.35, 0.55, 1.35], [1.55, 1.2, 0.4], [0.45, 1.05, 0.55], [1.5, 0.78, 0.35], [1.1, 0.4, 0.75]];
const RUG = [[0.75, 0.12, 0.1], [0.12, 0.2, 0.5], [0.55, 0.3, 0.12], [0.1, 0.35, 0.3], [0.6, 0.5, 0.2], [0.45, 0.1, 0.3]];
const GOODS = [[1.6, 0.7, 0.15], [0.8, 1.2, 0.2], [1.3, 1.0, 0.1], [0.5, 0.9, 0.25], [1.4, 1.3, 0.3]];
const WOOD = [0.62, 0.45, 0.3];

/** Stall: counter (solid), 4 posts, sloped cloth roof (cell, destructible), goods on top, rugs hanging at the back. p { x, z, rot, w (default 3.2), d (2.2) }, front at +z. */
export function buildStall(S, p, rnd) {
  const w = p.w || 3.2, d = p.d || 2.2, col = CLOTH[Math.floor(rnd() * CLOTH.length)], { part, solid, link, cell } = kit(S, p, rnd, 'orstall', w / 2 + 0.3, d / 2 + 0.5);
  const posts = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) posts.push(part('wood', [sx * (w / 2 - 0.1), 1.3, sz * (d / 2 - 0.1)], [0.12, 2.6, 0.12], 50, 'wood', WOOD, { frag: 1, kind: 'post' }));
  const counter = solid('wood', [0, 0.45, d / 2 - 0.45], [w, 0.9, 0.7], 120, 'wood', WOOD, { frag: 2, kind: 'counter' });
  const back = part('wood', [0, 1.3, -d / 2 + 0.05], [w, 2.4, 0.06], 50, 'wood', [0.5, 0.36, 0.24], { frag: 1, kind: 'back' });
  link(back, [posts[0], posts[2]], 1);
  const n = 5, sw = (w + 0.5) / n, roof = [];
  for (let i = 0; i < n; i++) {                                                          // cloth roof in stripes, one collider piece each
    const r = part('cplaster', [-(w + 0.5) / 2 + (i + 0.5) * sw, 2.66, 0.1], [sw - 0.01, 0.04, d + 0.8], 24, 'plaster', i % 2 ? [1.45, 1.4, 1.3] : col, { frag: 0, rot: [0.12, 0, 0], kind: 'awning' });
    cell(r, { material: 'plaster' }); link(r, [posts[i < n / 2 ? 0 : 2], posts[i < n / 2 ? 1 : 3]], 1); roof.push(r);
  }
  const kind = Math.floor(rnd() * 3);
  for (let i = 0; i < 6; i++) {                                                          // goods on the counter: fruit crates / spice bowls / rolled rugs
    const x = -w / 2 + 0.35 + i * ((w - 0.7) / 5), c = GOODS[Math.floor(rnd() * 5)];
    if (kind === 2) link(part('drum', [x, 1.0, d / 2 - 0.45], [0.22, 0.55, 0.22], 20, 'metal', RUG[Math.floor(rnd() * 6)], { frag: 0, rot: [0, 0, 1.5708] }), [counter], 1);
    else link(part('cplaster', [x, 0.98, d / 2 - 0.45], [0.38, 0.16, 0.4], 14, 'plaster', c, { frag: 0 }), [counter], 1);
  }
  for (let i = 0; i < 3; i++) link(part('cplaster', [-w / 2 + 0.6 + i * (w - 1.2) / 2, 1.5, -d / 2 + 0.1], [0.9, 1.5, 0.02], 10, 'plaster', RUG[Math.floor(rnd() * 6)].map((v) => v * 1.8), { frag: 0 }), [back], 1);
}

/** Rug on the ground (visual only): two layers + border. p { x, z, rot, w, d, c (colour index) }. */
export function buildCarpet(S, p, rnd) {
  const w = p.w || 2.4, d = p.d || 1.6, c = RUG[(p.c ?? Math.floor(rnd() * 6)) % 6];
  const { part } = kit(S, p, rnd, 'orcarpet', w / 2, d / 2);
  part('cplaster', [0, 0.02, 0], [w, 0.03, d], 5, 'plaster', c.map((v) => v * 1.6), { frag: 0 });
  part('cplaster', [0, 0.04, 0], [w - 0.35, 0.02, d - 0.35], 5, 'plaster', RUG[(((p.c ?? 0) + 2) % 6)].map((v) => v * 1.9), { frag: 0 });
  part('cplaster', [0, 0.055, 0], [w * 0.4, 0.02, d * 0.4], 5, 'plaster', [1.5, 1.35, 1.0], { frag: 0 });
}

/** Hand cart with goods (solid cover). */
export function buildCart(S, p, rnd) {
  const { part, solid, link } = kit(S, p, rnd, 'orcart', 1, 0.7);
  const bed = solid('wood', [0, 0.75, 0], [1.7, 0.2, 1.0], 80, 'wood', WOOD, { frag: 2 });
  for (const s of [-1, 1]) link(part('drum', [0, 0.38, s * 0.58], [0.76, 0.06, 0.76], 40, 'metal', [0.4, 0.3, 0.2], { frag: 0, rot: [1.5708, 0, 0] }), [bed], 1);
  for (let i = 0; i < 3; i++) link(part('crate', [-0.45 + i * 0.45, 1.05, (i - 1) * 0.1], [0.4, 0.4, 0.4], 40, 'wood', [1.2, 1.1, 0.9], { frag: 3, fragPool: 'wood' }), [bed], 1);
  link(part('wood', [1.35, 0.8, 0], [1.1, 0.07, 0.07], 30, 'wood', WOOD, { frag: 1, rot: [0, 0, 0.15] }), [bed], 1);
}

/** Cluster of jerrycans / clay pots on the ground (small solid). p { n }. */
export function buildCans(S, p, rnd) {
  const n = p.n || 4, { part } = kit(S, p, rnd, 'orcans', 0.8, 0.8);
  for (let i = 0; i < n; i++) {
    const x = (i % 3) * 0.42 - 0.4, z = Math.floor(i / 3) * 0.4 - 0.2;
    if (p.pots) part('drum', [x, 0.3, z], [0.45, 0.6, 0.45], 24, 'metal', [1.15, 0.5, 0.3], { frag: 0 });
    else {
      const c = [[1.5, 1.25, 0.2], [0.25, 0.4, 1.2], [0.2, 0.9, 0.3]][Math.floor(rnd() * 3)];
      part('cplaster', [x, 0.23, z], [0.34, 0.46, 0.2], 14, 'plaster', c, { frag: 0, rot: [0, rnd() * 3, 0] });
    }
  }
}

/** Cable run between two world points at height y (visual): p { ax, az, bx, bz, y }. */
export function buildCable(S, p, rnd) {
  const dx = p.bx - p.ax, dz = p.bz - p.az, len = Math.hypot(dx, dz), yaw = Math.atan2(-dz, dx);
  const { part } = kit(S, { x: (p.ax + p.bx) / 2, z: (p.az + p.bz) / 2, rot: yaw }, rnd, 'orcable', len / 2, 0.1, p.y);
  const sag = Math.min(0.5, len * 0.05);
  part('cmetal', [-len / 4, -sag / 2, 0], [len / 2, 0.025, 0.025], 6, 'metal', [0.05, 0.05, 0.05], { frag: 0, rot: [0, 0, -sag / (len / 2)] });
  part('cmetal', [len / 4, -sag / 2, 0], [len / 2, 0.025, 0.025], 6, 'metal', [0.05, 0.05, 0.05], { frag: 0, rot: [0, 0, sag / (len / 2)] });
  if (len > 5 && rnd() < 0.5) {                                                         // washing hanging in the middle
    part('cplaster', [0, -sag - 0.35, 0], [0.5 + rnd() * 0.3, 0.7, 0.02], 6, 'plaster', RUG[Math.floor(rnd() * 6)].map((v) => v * 2.2), { frag: 0 });
  }
}
