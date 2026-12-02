// Neonviertel Hochbahn (prop 'nviaduct', placed at (0, 0)): elevated rail deck over the avenue (z 13.6 .. 74, top 6.4 m), twin piers,
// parapets, rails, glowing underside, a stairwell hole at z 24.8..29.8 with stairs rising from the north, and two terminus stairs
// from the plaza. Indestructible concrete (deck, piers, treads); the deck cells carry group 'deck' (the flag pole may stand on it).
// One object per 6 m bay so every part lands in the pool region it is in (culling).
import { neonKit, PALETTE } from './b-neon-kit.js';
import { DECK, DECK_STAIRS, SLAB_TOP } from '../maps/urban-neon/geo.js';

const t = (a, k = 1) => ({ r: a[0] * k, g: a[1] * k, b: a[2] * k });
const Y = (w) => w + 0.02;
const CONC = [0.5, 0.5, 0.57];

export function nviaduct(S, p, R) {
  const { y: dy, x0, x1, z0, z1, hole, thick } = DECK, nb = Math.ceil((z1 - z0) / 6), bay = (z1 - z0) / nb;
  for (let b = 0; b < nb; b++) {
    const a = z0 + b * bay, e = a + bay, zc = (a + e) / 2;
    const K = neonKit(S, { x: 0, z: zc, rot: 0 }, R, 'nviaduct', 5, 3, 0);
    const lz = (z) => z - zc;
    const slab = (xa, xb, za, zb) => {
      if (zb - za < 0.05 || xb - xa < 0.05) return;
      const q = K.solid('cpanel', [(xa + xb) / 2, Y(dy - thick / 2), lz((za + zb) / 2)], [xb - xa, thick, zb - za], 1e9, 'concrete', t(CONC), { frag: 0 });
      q.cell.data.group = 'deck';
    };
    if (e > hole.z0 && a < hole.z1) {                                      // bay with the stairwell hole: side strips + centre strip around it
      slab(x0, hole.x0, a, e); slab(hole.x1, x1, a, e);
      slab(hole.x0, hole.x1, a, Math.min(e, hole.z0)); slab(hole.x0, hole.x1, Math.max(a, hole.z1), e);
    } else slab(x0, x1, a, e);
    for (const s of [-1, 1]) {                                             // parapets, underside light strips, rails
      K.solid('cpanel', [s * (x1 - 0.15), Y(dy + 0.55), 0], [0.3, 1.1, bay - 0.02], 1e9, 'concrete', t([0.4, 0.4, 0.46]), { frag: 0 });
      K.glow([s * (x1 - 0.4), Y(dy - thick - 0.04), 0], [0.08, 0.06, bay - 0.5], PALETTE[(b + (s > 0 ? 0 : 1)) % 2 ? 0 : 1], { k: 1.7 });
      K.part('cmetal', [s * 0.72, Y(dy + 0.06), 0], [0.08, 0.12, bay], 1e9, 'metal', t([0.5, 0.5, 0.56])).phys = false;
    }
    for (let z = -bay / 2 + 0.6; z < bay / 2; z += 1.5) K.part('wood', [0, Y(dy + 0.03), z], [2.2, 0.06, 0.26], 1e9, 'wood', t([0.2, 0.15, 0.11])).phys = false;
    if (b % 2 === 0) for (const s of [-1, 1]) {                            // twin piers + cap beam, away from the stair lane
      const pz = 0;
      K.solid('cpanel', [s * 4.1, Y((dy - thick) / 2), pz], [0.8, dy - thick, 0.8], 1e9, 'concrete', t([0.45, 0.45, 0.52]), { frag: 0 });
      if (s > 0) { const cap = K.part('cpanel', [0, Y(dy - thick - 0.35), pz], [8.8, 0.7, 1.1], 1e9, 'concrete', t([0.42, 0.42, 0.5]), { frag: 0 }); cap.phys = false; }
    }
  }
  // stairwell hole: guard walls north + sides (the south side is the exit of the stairs)
  const Kh = neonKit(S, { x: 0, z: (hole.z0 + hole.z1) / 2, rot: 0 }, R, 'nviaduct', 3, 3, 0), hz = (hole.z0 + hole.z1) / 2, hl = hole.z1 - hole.z0;
  for (const s of [-1, 1]) Kh.solid('cpanel', [s * (hole.x1 + 0.1), Y(dy + 0.5), 0], [0.2, 1.0, hl], 1e9, 'concrete', t([0.45, 0.45, 0.52]), { frag: 0 });
  Kh.solid('cpanel', [0, Y(dy + 0.5), hl / 2 + 0.1], [hole.x1 - hole.x0 + 0.4, 1.0, 0.2], 1e9, 'concrete', t([0.45, 0.45, 0.52]), { frag: 0 });
  // stairs from the north up into the hole (street 0 -> deck 6.4: 16 treads), under the deck until the hole
  const KS = neonKit(S, { x: 0, z: 31, rot: 0 }, R, 'nstairs', 2, 7, 0);
  for (let i = 0; i < 16; i++) {
    const top = 0.4 * (i + 1), zc = hole.z1 + 6.2 - 0.7 * (i + 0.5) - 0.0;
    KS.solid('cpanel', [0, Y(top / 2), zc - 31], [3.0, top, 0.7], 1e9, 'concrete', t([0.6, 0.6, 0.66]), { frag: 0 });
    KS.glow([0, Y(top + 0.01), zc - 31 + 0.3], [2.9, 0.02, 0.05], i % 2 ? [0.8, 0.9, 1.0] : [1.0, 0.3, 0.7], { k: 1.0, keep: i % 4 === 0 });
  }
  // terminus stairs from the plaza onto the south end of the deck (16 treads, 2.5 m wide), one west and one east
  for (const st of DECK_STAIRS) {
    const K2 = neonKit(S, { x: st.x, z: st.z + 5.6, rot: 0 }, R, 'nstairs', 1.5, 6, 0);
    for (let i = 0; i < 16; i++) {
      const top = SLAB_TOP + 0.4 * (i + 1), zc = st.z + 0.7 * i + 0.35;
      K2.solid('cpanel', [0, Y((top + SLAB_TOP) / 2 - 0.02), zc - st.z - 5.6], [2.5, top - SLAB_TOP + 0.04, 0.7], 1e9, 'concrete', t([0.6, 0.6, 0.66]), { frag: 0 });
      K2.glow([0, Y(top + 0.01), zc - st.z - 5.6 - 0.3], [2.4, 0.02, 0.05], i % 2 ? [0.8, 0.9, 1.0] : [0.2, 0.9, 1.0], { k: 1.0, keep: i % 4 === 0 });
    }
  }
}

export const RAIL_BUILD = { nviaduct };
