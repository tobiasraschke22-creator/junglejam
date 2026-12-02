// Small wasteland props (map urban-industrie): 'wreck' (burnt-out car or bus), 'wire' (barbed wire fence, p.len), 'lampdown' (toppled lamp
// pole), 'deadtree' (bare tree), 'concrete' (jersey barrier / broken slab stack, p.len). All destructible with colliders; the wire blocks
// movement but dies to a grenade or a few shots.
import { kit } from './b-city-kit.js';
import { smokeColumn } from './b-industrial-shards.js';

const BURNT = [0.07, 0.065, 0.06], RUSTY = [0.3, 0.15, 0.09];

function wreck(S, p, rnd) {
  const bus = !!p.bus, L = bus ? 9.6 : 4.2, W = bus ? 2.5 : 1.8, { obj, part, cell } = kit(S, p, rnd, 'wreck', L / 2 + 0.3, W / 2 + 0.3);
  const all = [], add = (pool, at, size, c, rot) => all.push(part(pool, at, size, 260, 'metal', c, { frag: 1, rot }));
  const roll = p.tilt || 0, r = roll ? [roll, 0, 0] : null;
  add('cmetal', [0, bus ? 1.0 : 0.55, 0], [L, bus ? 1.5 : 0.55, W], BURNT, r);                           // body
  add(bus ? 'cmetal' : 'cmetal', [bus ? 0 : -0.25, bus ? 2.1 : 1.05, 0], [bus ? L - 0.3 : 2.2, bus ? 1.0 : 0.42, W - 0.2], RUSTY, r);   // cabin / upper deck
  if (!bus) { for (const [x, z] of [[-1.4, -0.8], [-1.4, 0.8], [1.4, 0.8]]) add('cmetal', [x, 0.3, z], [0.62, 0.62, 0.22], [0.03, 0.03, 0.03]); }   // two or three tyres left
  else for (const x of [-3, 3]) for (const z of [-1.2, 1.2]) add('cmetal', [x, 0.5, z], [1.0, 1.0, 0.3], [0.03, 0.03, 0.03]);
  cell(all, { material: 'metal' });
  if (p.smoke) smokeColumn(S, p.x, obj.y + 1.5, p.z, 1.3);
}

function wire(S, p, rnd) {
  const len = p.len || 8, n = Math.max(1, Math.round(len / 2.5)), { part, link, cell } = kit(S, p, rnd, 'wire', len / 2, 0.4);
  const posts = [];
  for (let i = 0; i <= n; i++) posts.push(part('cmetal', [-len / 2 + (i * len) / n, 0.65, 0], [0.07, 1.3, 0.07], 50, 'metal', [0.25, 0.2, 0.15], { frag: 0 }));
  const strands = [0.3, 0.65, 1.0].map((y) => part('cmetal', [0, y, 0], [len, 0.025, 0.025], 20, 'metal', [0.3, 0.3, 0.3], { frag: 0 }));
  for (let i = 0; i < n; i++) strands.push(part('cmetal', [-len / 2 + ((i + 0.5) * len) / n, 0.65, 0], [0.025, 1.0, 0.025], 20, 'metal', [0.3, 0.3, 0.3], { frag: 0, rot: [0, 0, 0.9 * (i % 2 ? 1 : -1)] }));
  cell([...posts, ...strands], { material: 'metal' });
  void link;
}

function lampdown(S, p, rnd) {
  const { part, cell, link } = kit(S, p, rnd, 'lampdown', 3, 0.5);
  const pole = part('cmetal', [0, 0.14, 0], [5.4, 0.17, 0.17], 170, 'metal', [0.16, 0.2, 0.18], { frag: 0, rot: [0, 0, 0.05] });
  cell(pole, { material: 'metal' });
  link(part('cmetal', [2.8, 0.3, 0.3], [1.1, 0.09, 0.09], 60, 'metal', [0.16, 0.2, 0.18], { frag: 0, rot: [0, 0.4, 0.2] }), [pole], 1);
  link(part('cmetal', [3.2, 0.2, 0.55], [0.55, 0.1, 0.3], 30, 'metal', [0.3, 0.3, 0.28], { frag: 0 }), [pole], 1);
}

function deadtree(S, p, rnd) {
  const h = 4.5 + rnd() * 2.5, { part, link, cell, obj } = kit(S, p, rnd, 'deadtree', 1.2, 1.2), tr = part('cmetal', [0, h / 2, 0], [0.34, h, 0.34], 90, 'metal', [0.15, 0.12, 0.1], { frag: 0 });
  cell(tr, { material: 'wood', cyl: { x: p.x, z: p.z, y0: obj.y, y1: obj.y + h, r: 0.2 } });
  for (let i = 0; i < 6; i++) {
    const a = rnd() * 6.28, y = h * (0.45 + i * 0.09), len = 1.4 + rnd() * 1.6;
    link(part('cmetal', [Math.cos(a) * len * 0.35, y, Math.sin(a) * len * 0.35], [0.07, len, 0.07], 20, 'metal', [0.15, 0.12, 0.1], { frag: 0, rot: [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9] }), [tr], 1);
  }
}

function concrete(S, p, rnd) {
  const len = p.len || 6, { part, cell } = kit(S, p, rnd, 'concrete', len / 2, 0.6), all = [];
  const n = Math.max(1, Math.round(len / 2));
  for (let i = 0; i < n; i++) all.push(part('cpanel', [-len / 2 + (i + 0.5) * (len / n), 0.5, 0], [len / n - 0.08, 1.0, 0.7], 500, 'concrete', [0.55, 0.55, 0.53], { frag: 3 }));
  cell(all, { material: 'concrete' });
}

export const MISC_PROPS = { wreck, wire, lampdown, deadtree, concrete };
