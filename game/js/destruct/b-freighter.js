// Gestrandeter Frachter (Koralleninsel): Bug und Heck liegen getrennt auf der Sandbank, dazwischen führt der Damm durch die Bruchstelle.
// Jede Platte ist ein eigenes Bauteil: Decksplatten hängen an der Bordwand, das Deckshaus am Deck. Der Laderaum steht auf dem Sand und ist begehbar.
import { kit } from './b-city-kit.js';

const L = 3.2, W = 5.5, ROW = 2.3, DECK = ROW * 2, BASE = -0.95;      // Plattenlänge, halbe Breite, Plattenhöhe, Deckshöhe, Boden (Welt)
const RED = [0.46, 0.15, 0.10], BLUE = [0.16, 0.27, 0.37], RUST = [0.36, 0.21, 0.15], WHITE = [0.82, 0.82, 0.76], DARK = [0.16, 0.16, 0.17], ORANGE = [0.85, 0.33, 0.08];

export function buildFreighter(S, p, rnd) {
  const { obj, part, solid, link } = kit(S, p, rnd, 'frachter', 40, 6, BASE), low = S.ctx.quality?.key === 'low';
  obj.chunkByCell = true;
  const steel = (at, size, hp, base, o = {}) => solid('steel', at, size, hp, 'metal', base, { frag: 0, ...o });

  /** Schräge Bordplatte: der Kollisionskasten dreht sich mit (S.cell legt sonst einen achsparallelen um die Platte). */
  const plate = (at, size, hp, base, yaw) => {
    const q = steel(at, size, hp, base, { rot: [0, yaw, 0] }), k = q.cell.collider, a = obj.yaw + yaw;
    k.hx = size[0] / 2; k.hz = size[2] / 2; k.yaw = a; k.cos = Math.cos(a); k.sin = Math.sin(a);
    S.physics.update(k);
    return q;
  };

  /** Rumpfstück von x0 mit n Spanten; half(x) = halbe Breite; holes / hatch = Spanten ohne untere Platte je Seite / ohne Mittelplatte. */
  function hull(x0, n, half, holes, hatch) {
    const rows = [], deck = [];
    for (let i = 0; i < n; i++) {
      const xa = x0 + i * L, xm = xa + L / 2, wa = half(xa), wb = half(xa + L), wm = (wa + wb) / 2, yaw = Math.atan2(wb - wa, L), len = Math.hypot(L, wb - wa) + 0.04, side = {};
      for (const s of [-1, 1]) {
        const lo = holes[s].includes(i) ? null : plate([xm, ROW / 2 - 0.2, s * wm], [len, ROW + 0.4, 0.2], 620, RED, -s * yaw);
        const up = plate([xm, ROW * 1.5, s * wm], [len, ROW, 0.2], 520, BLUE, -s * yaw);
        side[s] = { lo, up };
        if (i % 3 !== 1) link(plate([xm, DECK + 0.55, s * wm], [len, 1.1, 0.14], 220, BLUE, -s * yaw), [up], 1);      // Schanzkleid mit Lücken
      }
      rows.push(side);
      const row = [];
      for (const k of [-1, 0, 1]) {
        if (!k && hatch.includes(i)) continue;
        const w = wm * 2 / 3, q = steel([xm, DECK - 0.08, k * w], [L - 0.02, 0.16, w - 0.02], 420, RUST, { kind: 'floor' });
        if (k) link(q, [side[k].up], 1);
        row[k + 1] = q;
      }
      if (row[1]) link(row[1], [row[0], row[2]], 1);
      deck.push(row);
    }
    rows.forEach((r, i) => { for (const s of [-1, 1]) link(r[s].up, [rows[i - 1]?.[s].lo, r[s].lo, rows[i + 1]?.[s].lo], 1); });      // trägt höchstens eine fehlende Platte
    return { rows, deck };
  }
  /** Treppe vom Laderaum in Richtung +x durch die offene Luke; sie hängt am Deck (land) und Stufe an Stufe. */
  const stairs = (x, land) => {
    for (let i = 0, prev = null; i < 13; i++) {
      const q = steel([x + i * 0.4, (i + 1) * (DECK / 13) - 0.06, 0], [0.42, 0.12, 1.5], 260, DARK, { kind: 'step' });
      link(q, [land, prev], 2); prev = q;
    }
  };
  /** Quer stehende Abschlussplatten vorn und achtern. */
  const end = (x, w, row) => { const lo = steel([x, ROW / 2 - 0.2, 0], [0.2, ROW + 0.4, w], 620, RED); link(steel([x, ROW * 1.5, 0], [0.2, ROW, w], 620, BLUE), [lo, row[1].lo, row[-1].lo], 1); };

  // ---------------------------------------------------------------- Bug (Westen), läuft spitz zu
  const bow = (x) => W * Math.min(1, Math.max(0.06, ((x + 41) / 11)) ** 0.6);
  const A = hull(-40, 9, bow, { '-1': [5], 1: [7] }, [5, 6]);
  stairs(-22.6, A.deck[7][1]);
  end(-40, bow(-40) * 2, A.rows[0]);
  // ---------------------------------------------------------------- Heck (Osten) mit Deckshaus
  const B = hull(-0.8, 12, (x) => W * Math.min(1, ((44 - x) / 12) ** 0.6), { '-1': [2, 8], 1: [4, 9] }, [1, 2, 3]);
  stairs(7, B.deck[4][1]);
  const xe = -0.8 + 12 * L;
  end(xe, W * ((44 - xe) / 12) ** 0.6 * 2, B.rows[11]);

  const floor = (x) => { const r = B.deck[Math.max(0, Math.min(11, Math.floor((x + 0.8) / L)))]; return r[1] || r[0]; };
  const hx0 = 20, hx1 = 32, hz = 3.5, HH = 2.7, walls = [];
  const wall = (at, size, base = WHITE) => { const q = steel(at, size, 380, base); link(q, [floor(at[0])], 1); walls.push(q); return q; };
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) if (!(s > 0 && i === 2)) wall([hx0 + 1.5 + i * 3, DECK + HH / 2, s * hz], [2.98, HH, 0.16]);
  for (const x of [hx0, hx1]) for (const s of [-1, 1]) wall([x, DECK + HH / 2, s * 2.2], [0.16, HH, 2.6]);
  const roof = [];
  for (let i = 0; i < 4; i++) { const q = steel([hx0 + 1.5 + i * 3, DECK + HH + 0.08, 0], [3.1, 0.16, hz * 2 + 0.6], 420, [0.6, 0.62, 0.58], { kind: 'floor' }); link(q, walls.filter((w) => Math.abs(w.local.x - q.local.x) < 3.1), 2); roof.push(q); }
  // Brücke: Brüstung, Eckpfosten und Dach, dahinter Schornstein und Mast
  const y2 = DECK + HH + 0.16, posts = [];
  for (const s of [-1, 1]) link(steel([hx0 + 3, y2 + 0.55, s * 3], [5.4, 1.1, 0.14], 240, WHITE), [roof[0], roof[1]], 1);
  link(steel([hx0 + 0.3, y2 + 0.55, 0], [0.14, 1.1, 6], 240, WHITE), [roof[0]], 1);
  for (const x of [hx0 + 0.35, hx0 + 5.6]) for (const z of [-3, 0, 3]) { const q = steel([x, y2 + 1.2, z], [0.16, 2.4, 0.16], 160, WHITE); link(q, [roof[x < hx0 + 3 ? 0 : 1]], 1); posts.push(q); }
  link(steel([hx0 + 3, y2 + 2.5, 0], [6.4, 0.18, 7.2], 380, ORANGE), posts, 3);
  const fun = steel([hx0 + 9, y2 + 1.7, 0], [2.4, 3.4, 2], 520, ORANGE); link(fun, [roof[2], roof[3]], 1);
  link(steel([hx0 + 9, y2 + 3.7, 0], [2.5, 0.6, 2.1], 300, DARK), [fun], 1);

  // ---------------------------------------------------------------- Ladebaum auf dem Vorschiff, Anker, gerissene Platten an der Bruchstelle
  const mast = steel([-29, DECK + 4.2, 0], [0.5, 8.4, 0.5], 420, ORANGE); link(mast, [A.deck[3][1]], 1);
  const thin = (at, size, rot, on, base = ORANGE) => link(part('steel', at, size, 120, 'metal', base, { frag: 0, rot }), [on], 1);
  thin([-25, DECK + 4.6, 0], [9.6, 0.26, 0.26], [0, 0, 0.62], mast);
  thin([-29, DECK + 7.4, 0], [0.24, 0.24, 4.4], null, mast);
  for (const s of [-1, 1]) thin([-35.4, 2.7, s * 3.9], [0.9, 1.1, 0.3], [0, 0, 0.2], A.rows[1][s].up, DARK);
  if (!low) for (const [H, i, x, d] of [[A, 8, -11.1, 1], [B, 0, -0.9, -1]]) for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const up = H.rows[i][s].up, y = 1.4 + k * 0.95;
    thin([x + d * 0.2, y, s * W], [0.9 - k * 0.12, 0.5, 0.08], [0, d * s * (k % 2 ? 0.25 : -0.2), (rnd() - 0.5) * 0.7], up, k < 1 ? RED : BLUE);
  }
}
