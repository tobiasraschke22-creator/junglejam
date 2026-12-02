// Factory hall catwalks: two steel decks 4.8 m above the floor (deck top = floor 0.25 + 12 treads x 0.4 = 5.05 in object height) along the long walls, joined by a cross bridge, reached by concrete stairs
// (rise 0.4 / run 0.7 like the apartment blocks: one nav cell sees ~3 treads). North deck (z +11.5) from the west stairs eastwards,
// south deck (z -11.5) from the east stairs westwards, cross bridge at x = 0. Decks rest on thin columns; railings are visual only
// and hang on the deck segment under them (they fall with it).
const HC = 5.05, LANE = 2.0, ZN = 11.5, RISE = 0.4, RUN = 0.7, NT = 12;
const DECK = [0.34, 0.36, 0.38], RAIL = [0.6, 0.45, 0.12];

export function catwalks(H) {
  const { solid, part, link } = H, F0 = 0.25;
  const decks = [];
  /** One deck run along x (z fixed) or along z (x fixed) in ~4 m segments; segments rest on columns at the joints. */
  const run = (axis, fixed, a, b) => {
    const n = Math.max(1, Math.round((b - a) / 4)), sl = (b - a) / n, cols = [];
    for (let i = 0; i <= n; i++) {
      const m = a + i * sl, at = axis === 'x' ? [m, (F0 + HC - 0.22) / 2, fixed] : [fixed, (F0 + HC - 0.22) / 2, m];
      cols.push(solid('cmetal', at, [0.28, HC - 0.22 - F0 + 0.02, 0.28], 220, 'metal', DECK, { frag: 0, kind: 'column' }));
    }
    for (let i = 0; i < n; i++) {
      const m = a + (i + 0.5) * sl, at = axis === 'x' ? [m, HC - 0.11, fixed] : [fixed, HC - 0.11, m];
      const d = solid('cmetal', at, axis === 'x' ? [sl, 0.22, LANE] : [LANE, 0.22, sl], 260, 'metal', DECK, { frag: 1, kind: 'deck' });
      link(d, [cols[i], cols[i + 1]], 1);
      decks.push(d);
      for (const e of [-1, 1]) {                                          // railing: top + middle rail on both edges
        for (const y of [1.0, 0.5]) {
          const o = e * (LANE / 2 - 0.03), r = part('cmetal', axis === 'x' ? [m, HC + y, fixed + o] : [fixed + o, HC + y, m], axis === 'x' ? [sl, 0.045, 0.045] : [0.045, 0.045, sl], 30, 'metal', RAIL, { frag: 0, kind: 'rail' });
          r.phys = false; link(r, [d], 1);
        }
      }
    }
  };
  run('x', ZN, -10.1, 17.5);
  run('x', -ZN, -17.5, 10.1);
  run('z', 0, -ZN, ZN);
  /** Stairs: NT treads solid down to the floor; dir = +1 climbs towards +x from x0, -1 towards -x. */
  const stairs = (x0, z, dir) => {
    for (let i = 0; i < NT; i++) {
      const top = F0 + RISE * (i + 1), xc = x0 + dir * RUN * (i + 0.5);
      solid('cpanel', [xc, (top + F0) / 2, z], [RUN - 0.02, top - F0, LANE], 380, 'concrete', [0.55, 0.55, 0.53], { frag: 2, kind: 'step' });
    }
  };
  stairs(-18.5, ZN, 1);
  stairs(18.5, -ZN, -1);
  return decks;
}
