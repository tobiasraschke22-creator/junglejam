// Koralleninsel: Frachtcontainer (geschlossen oder offen zum Durchgehen) und Küstengeschütz. Bauteile aus dem Vorrat `steel` (steel.js).
import { kit } from './b-city-kit.js';

const PAINT = [[0.62, 0.12, 0.08], [0.08, 0.24, 0.48], [0.78, 0.46, 0.05], [0.10, 0.34, 0.20]];
const LEN = 6, H = 2.6, D = 2.44;

export function buildCargo(S, p, rnd) {
  const { part, solid, link } = kit(S, p, rnd, 'container', LEN / 2, D / 2), ribs = S.ctx.quality?.key !== 'low';
  const steel = (at, size, hp, c, o = {}) => solid('steel', at, size, hp, 'metal', c, { frag: 0, ...o });
  const rib = (on, y, c) => { if (ribs) for (const s of [-1, 1]) for (let i = 0; i < 9; i++) link(part('steel', [-2.72 + i * 0.68, y, s * (D / 2 + 0.03)], [0.3, H - 0.3, 0.07], 60, 'metal', c, { frag: 0, jit: 0.03 }), [on(s)], 1); };
  let below = null;
  for (let k = 0; k < (p.stack || 1); k++) {
    const c = PAINT[(p.color + k) % PAINT.length], y = k * H + H / 2;
    if (!p.open) {
      const box = steel([0, y, 0], [LEN, H - 0.03, D], 700, c);
      if (below) link(box, [below], 1);
      rib(() => box, y, c); below = box;
      continue;
    }
    const wall = {};
    for (const s of [-1, 1]) wall[s] = steel([0, y, s * (D / 2 - 0.05)], [LEN, H, 0.1], 420, c);
    link(steel([0, H - 0.05, 0], [LEN, 0.1, D], 380, c), [wall[1], wall[-1]], 2);
    for (const s of [-1, 1]) link(part('steel', [-LEN / 2 - 0.55, y, s * (D / 2 + 0.12)], [1.15, H - 0.2, 0.07], 90, 'metal', c, { frag: 0, rot: [0, s * 0.2, 0] }), [wall[s]], 1);      // offene Türflügel
    rib((s) => wall[s], y, c);
  }
}

/** Küstengeschütz: Betonsockel, Schild und langes Rohr in Richtung -z (lokal). Nur Kulisse und Deckung, aber zerstörbar. */
export function buildCoastGun(S, p, rnd) {
  const { part, solid, link } = kit(S, p, rnd, 'coastgun', 2, 2), G = [0.24, 0.28, 0.22], K = [0.12, 0.13, 0.13];
  const base = solid('concrete', [0, 0.2, 0], [3.6, 0.8, 3.6], 900, 'concrete', [0.9, 0.9, 0.86], { frag: 3 });
  const body = solid('steel', [0, 1.35, 0.5], [1.5, 1.5, 2.2], 650, 'metal', G, { frag: 0 });
  link(body, [base], 1);
  const shield = solid('steel', [0, 1.75, -0.75], [3, 2.1, 0.16], 520, 'metal', G, { frag: 0 });
  link(shield, [base], 1);
  for (const s of [-1, 1]) link(solid('steel', [s * 1.45, 1.6, 0], [0.14, 1.8, 1.5], 380, 'metal', G, { frag: 0 }), [shield], 1);
  const thin = (at, size, c) => link(part('steel', at, size, 260, 'metal', c, { frag: 0, rot: [0.16, 0, 0] }), [body], 1);
  thin([0, 2.35, -2.7], [0.34, 0.34, 6.2], K); thin([0, 2.1, -1.1], [0.52, 0.52, 2.2], G); thin([0, 2.83, -5.6], [0.46, 0.46, 0.6], K);
}
