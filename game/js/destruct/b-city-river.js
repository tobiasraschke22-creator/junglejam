// River-bank props (map berlin-spree): road bridge (indestructible deck + piers, destructible railings), moored boats, railings.
// Bridge axis = local x (p.rot 0: along x); boats float at MAP.waterLevel (hull draught 0.5 m); a railing is a hidden collider with visible posts + rails.
import { MAP } from '../config.js';
import { kit } from './b-city-kit.js';

const PAINT = [[0.85, 0.2, 0.15], [0.15, 0.35, 0.65], [0.95, 0.95, 0.9], [0.15, 0.5, 0.3], [0.9, 0.7, 0.15], [0.35, 0.35, 0.4]];
const RAIL = [0.14, 0.16, 0.15];

/** Straight railing along local x: p.len, panels of ~4 m (hidden collider 1.5 m high (too high to hop onto), posts, top + mid rail). */
function railing(S, p, rnd) {
  const len = p.len || 4, m = Math.max(1, Math.round(len / 4)), sl = len / m, { part, solid, link } = kit(S, p, rnd, 'railing', len / 2, 0.2, p.y ?? null);
  for (let i = 0; i < m; i++) {
    const x = -len / 2 + (i + 0.5) * sl, core = solid('cmetal', [x, 0.77, 0], [sl, 1.5, 0.1], 150, 'metal', RAIL, { frag: 0, hide: true });
    link(part('cmetal', [x, 1.02, 0], [sl, 0.06, 0.06], 40, 'metal', RAIL, { frag: 0 }), [core], 1);
    link(part('cmetal', [x, 0.55, 0], [sl, 0.04, 0.04], 30, 'metal', RAIL, { frag: 0 }), [core], 1);
    for (const e of [0, 1]) link(part('cmetal', [-len / 2 + (i + e) * sl, 0.52, 0], [0.09, 1.04, 0.09], 50, 'metal', RAIL, { frag: 0 }), [core], 1);
  }
}

/** Bridge over the canal: p.len x p.w deck (top at y +0.14 = road level) on two piers. Railings are separate props (plan). */
function bridge(S, p, rnd) {
  const L = p.len || 32, W = p.w || 10, { solid } = kit(S, p, rnd, 'bridge', L / 2, W / 2, 0);
  const m = Math.ceil(L / 4), sl = L / m;
  for (let i = 0; i < m; i++) solid('cpanel', [-L / 2 + (i + 0.5) * sl, -0.3, 0], [sl + 0.02, 0.88, W], 1e9, 'concrete', [0.62, 0.62, 0.6], { frag: 0, kind: 'foundation' });
  for (const x of [-L / 6, L / 6]) solid('cpanel', [x, -2.4, 0], [1.8, 3.9, W - 1.2], 1e9, 'concrete', [0.5, 0.5, 0.48], { frag: 0, kind: 'foundation' });
}

function boat(S, p, rnd) {
  const len = p.len || 8, small = len < 6, c = PAINT[Math.floor(rnd() * PAINT.length)], c2 = PAINT[(Math.floor(rnd() * 5) + 3) % PAINT.length];
  const { part, solid, link } = kit(S, p, rnd, 'boat', len / 2, 1.4, MAP.waterLevel - 0.5);
  const hull = solid('wood', [-len * 0.05, 0.4, 0], [len * 0.82, 0.8, small ? 1.5 : 2.5], 260, 'wood', c, { frag: 2 });
  link(solid('wood', [len * 0.36, 0.4, 0], [small ? 1.1 : 1.8, 0.8, small ? 1.1 : 1.8], 200, 'wood', c, { frag: 2, rot: [0, Math.PI / 4, 0] }), [hull], 1);
  part('wood', [-len * 0.05, 0.82, 0], [len * 0.84, 0.05, small ? 1.56 : 2.56], 60, 'wood', c2, { frag: 0 });       // coloured gunwale
  if (small) { link(part('wood', [0, 0.65, 0], [0.4, 0.06, 1.4], 30, 'wood', [0.8, 0.65, 0.45], { frag: 1 }), [hull], 1); return; }
  const cab = solid('cplaster', [-len * 0.18, 1.45, 0], [len * 0.3, 1.2, 1.9], 150, 'plaster', [0.95, 0.95, 0.92], { frag: 2 });
  link(cab, [hull], 1);
  link(part('cglass', [len * 0.065, 1.55, 0], [0.05, 0.6, 1.6], 10, 'glass', [0.9, 1, 1], { frag: 1 }), [cab], 1);
  link(solid('cmetal', [-len * 0.18, 2.12, 0], [len * 0.34, 0.1, 2.1], 80, 'metal', c2, { frag: 1 }), [cab], 1);
  link(part('cmetal', [len * 0.05, 3.0, 0], [0.06, 1.8, 0.06], 30, 'metal', [0.8, 0.8, 0.8], { frag: 0 }), [cab], 1);   // mast
}

export const RIVER_PROPS = { railing, bridge, boat };
