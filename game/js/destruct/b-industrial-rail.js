// Rail yard props (map urban-industrie): 'track' (rails + concrete sleepers, visual only, p.len along local x), 'wagon' (freight wagon, one
// solid destructible block as cover: p.kind 'box' | 'tank' | 'open', p.tilt = derailed roll), 'platform' (raised platform with steps at both
// ends and a half collapsed canopy). Rails sit 0.15 m above the bed (walkable, no collider).
import { kit } from './b-city-kit.js';

const RUST = [[0.42, 0.2, 0.14], [0.3, 0.33, 0.3], [0.38, 0.3, 0.2], [0.22, 0.26, 0.34]];

function track(S, p, rnd) {
  const len = p.len || 100, { obj, part } = kit(S, p, rnd, 'track', len / 2, 1.2);
  const hAt = (x) => S.physics.heightAt(p.x + x * Math.cos(p.rot || 0), p.z - x * Math.sin(p.rot || 0));
  const seg = 8, n = Math.round(len / seg);
  for (let i = 0; i < n; i++) {                                    // the bed follows the ground in 8 m pieces
    const x = -len / 2 + (i + 0.5) * seg, y = hAt(x) - obj.y;
    for (const z of [-0.72, 0.72]) part('cmetal', [x, y + 0.12, z], [seg + 0.02, 0.12, 0.07], 60, 'metal', [0.34, 0.2, 0.15], { frag: 0 }).phys = false;
    for (let k = 0; k < 6; k++) part('cpanel', [x - seg / 2 + (k + 0.5) * (seg / 6), y + 0.04, 0], [0.26, 0.12, 2.4], 60, 'concrete', [0.33, 0.32, 0.3], { frag: 0 }).phys = false;
  }
}

function wagon(S, p, rnd) {
  const kind = p.kind || 'box', L = kind === 'tank' ? 9.6 : 11.6, { obj, part, cell } = kit(S, p, rnd, 'wagon', L / 2 + 0.5, 1.6);
  const col = RUST[Math.floor(rnd() * RUST.length)], roll = p.tilt || 0, all = [];
  const add = (pool, at, size, c, hp = 520, rot = null) => { const q = part(pool, at, size, hp, 'metal', c, { frag: 1, rot }); all.push(q); return q; };
  add('cmetal', [0, 1.0, 0], [L, 0.35, 2.7], [0.16, 0.16, 0.17]);                                  // chassis
  for (const x of [-L / 2 + 2.0, L / 2 - 2.0]) add('cmetal', [x, 0.5, 0], [2.6, 0.9, 2.3], [0.08, 0.08, 0.09]);   // bogies
  const r = roll ? [roll, 0, 0] : null;
  if (kind === 'box') {
    add('cmetal', [0, 2.6, 0], [L - 0.3, 2.9, 2.9], col, 700, r);
    add('cmetal', [0, 4.1, 0], [L - 0.1, 0.12, 3.0], [0.18, 0.18, 0.19], 300, r);                  // roof
    add('cmetal', [-0.4, 2.55, 1.47], [3.0, 2.3, 0.06], [col[0] * 0.7, col[1] * 0.7, col[2] * 0.7], 200, r);   // sliding door
  } else if (kind === 'tank') {
    add('drum', [0, 2.6, 0], [2.8, 9.4, 2.8], col, 700, [0, 0, Math.PI / 2]);
    add('cmetal', [0, 4.1, 0], [1.3, 0.3, 0.9], [0.2, 0.2, 0.2], 120);                              // dome
  } else {                                                                                          // open gondola full of rubble
    add('cmetal', [0, 2.0, 1.35], [L - 0.2, 1.7, 0.14], col, 500, r); add('cmetal', [0, 2.0, -1.35], [L - 0.2, 1.7, 0.14], col, 500, r);
    add('cmetal', [L / 2 - 0.1, 2.0, 0], [0.14, 1.7, 2.7], col, 500, r); add('cmetal', [-L / 2 + 0.1, 2.0, 0], [0.14, 1.7, 2.7], col, 500, r);
    add('cmetal', [0, 1.8, 0], [L - 0.4, 1.2, 2.5], [0.2, 0.16, 0.13], 400);
  }
  cell(all, { material: 'metal' });
  void obj;
}

function platform(S, p, rnd) {
  const len = p.len || 40, { part, solid, link } = kit(S, p, rnd, 'platform', len / 2 + 1, 3);
  const h = 0.8, G = [0.5, 0.5, 0.48];
  solid('cpanel', [0, h / 2, 0], [len, h, 4.0], 900, 'concrete', G, { frag: 2, kind: 'platform' });
  for (const s of [-1, 1]) { solid('cpanel', [s * (len / 2 + 0.35), 0.2, 0], [0.7, 0.4, 3.0], 400, 'concrete', G, { kind: 'step' }); solid('cpanel', [s * (len / 2 + 1.05), 0.1, 0], [0.7, 0.2, 3.0], 400, 'concrete', G, { kind: 'step' }); }
  part('cpanel', [0, h + 0.005, -1.7], [len, 0.01, 0.12], 10, 'concrete', [1.4, 1.35, 0.4], { frag: 0 }).phys = false;     // yellow safety line
  const cols = [], n = Math.round(len / 8);
  for (let i = 0; i <= n; i++) cols.push(solid('cmetal', [-len / 2 + 1 + (i * (len - 2)) / n, h + 2.2, 1.2], [0.3, 4.4, 0.3], 500, 'metal', [0.2, 0.23, 0.25], { frag: 0, kind: 'column' }));
  for (let i = 0; i < n; i++) {                                    // canopy: roof panels on the columns (every 3rd gone: shot to pieces)
    if (i % 3 === 1) continue;
    const x = -len / 2 + 1 + ((i + 0.5) * (len - 2)) / n, pan = solid('cpanel', [x, h + 4.5, 0.4], [(len - 2) / n - 0.1, 0.18, 3.6], 220, 'concrete', [0.3, 0.32, 0.34], { frag: 2, kind: 'roof' });
    link(pan, [cols[i], cols[i + 1]], 1);
  }
}

export const RAIL_PROPS = { track, wagon, platform };
