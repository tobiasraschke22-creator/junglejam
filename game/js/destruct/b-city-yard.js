// Backyard props (map berlin-hof): clothes line with laundry, bike rack, row of wheelie bins, skip.
import { kit } from './b-city-kit.js';
import { buildBike } from './b-city-bike.js';

const CLOTH = [[0.9, 0.9, 0.92], [0.85, 0.25, 0.2], [0.2, 0.4, 0.8], [0.95, 0.85, 0.3], [0.3, 0.6, 0.35], [0.9, 0.6, 0.7]];
const BIN = [[0.18, 0.2, 0.19], [0.1, 0.32, 0.16], [0.12, 0.2, 0.45], [0.55, 0.5, 0.1]];

function clothesline(S, p, rnd) {
  const w = p.w || 8, { part, solid, link } = kit(S, p, rnd, 'clothesline', w / 2, 0.3);
  const poles = [-w / 2, w / 2].map((x) => solid('cmetal', [x, 1.45, 0], [0.09, 2.9, 0.09], 120, 'metal', [0.35, 0.37, 0.4], { frag: 0 }));
  const line = part('cmetal', [0, 2.7, 0], [w, 0.012, 0.012], 8, 'metal', [0.9, 0.9, 0.9], { frag: 0 });
  link(line, poles, 1);
  const n = Math.max(3, Math.floor(w / 1.1));
  for (let i = 0; i < n; i++) {                                   // laundry: thin cloth sheets hanging from the line
    const x = -w / 2 + ((i + 0.6) * w) / (n + 0.2), c = CLOTH[Math.floor(rnd() * CLOTH.length)], h = 0.45 + rnd() * 0.5, ww = 0.4 + rnd() * 0.5;
    link(part('cplaster', [x, 2.7 - h / 2, 0], [ww, h, 0.015], 6, 'plaster', c, { frag: 0, jit: 0.05 }), [line], 1);
  }
}

function bikerack(S, p, rnd) {
  const n = p.n || 5, len = n * 0.55 + 0.4, { obj, part, solid } = kit(S, p, rnd, 'bikerack', len / 2, 0.8);
  solid('cmetal', [0, 0.22, 0], [len, 0.05, 0.06], 90, 'metal', [0.35, 0.37, 0.4], { frag: 0 });
  for (const x of [-len / 2 + 0.2, len / 2 - 0.2]) part('cmetal', [x, 0.11, 0], [0.06, 0.22, 0.5], 60, 'metal', [0.3, 0.32, 0.34], { frag: 0 });
  for (let i = 0; i < n; i++) {
    const w = obj.toWorld(-len / 2 + 0.4 + i * 0.55, 0, 0.05), bo = S.obj('bike', { x: w.x, z: w.z, rot: (p.rot || 0) + Math.PI / 2 }, obj.y + 0.02);
    buildBike(S, bo, rnd, 0.08 + (i % 2) * 0.1);
  }
}

function bins(S, p, rnd) {
  const n = p.n || 3, { part, solid } = kit(S, p, rnd, 'binrow', n * 0.35, 0.4);
  for (let i = 0; i < n; i++) {
    const k = Math.floor(rnd() * 4), x = (i - (n - 1) / 2) * 0.75;
    solid('cmetal', [x, 0.45, 0], [0.55, 0.9, 0.6], 90, 'metal', BIN[k]);
    part('cmetal', [x, 0.93, 0], [0.58, 0.07, 0.64], 90, 'metal', [0.1, 0.1, 0.11], { frag: 0 });
  }
}

function skip(S, p, rnd) {
  const { part, solid } = kit(S, p, rnd, 'skip', 1.3, 0.7);
  solid('cmetal', [0, 0.65, 0], [2.6, 1.3, 1.4], 260, 'metal', [0.15, 0.4, 0.2]);
  part('cmetal', [0, 1.33, 0], [2.7, 0.08, 1.5], 120, 'metal', [0.1, 0.25, 0.14], { frag: 0 });
  for (const x of [-1.0, 1.0]) part('cmetal', [x, 0.25, -0.72], [0.14, 0.5, 0.05], 80, 'metal', [0.9, 0.8, 0.1], { frag: 0 });
}

export const YARD_PROPS = { clothesline, bikerack, bins, skip };
