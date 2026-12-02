// Altstadt solid building ('orblock', Karte urban-altstadt): a block of adobe made of 3 m pieces (shell breaks piece by piece, upper pieces
// fall when the ones below go), windows with lattice on the visible faces, parapet on the roof, optional stepped dome (p.dome, mosque hall)
// and arched entrance niches. Not enterable. p: { x, z, rot, w, d, storeys (1..3), tone, dome }.
import { groundRange, tint } from './util.js';
import { kit } from './b-city-kit.js';
import { TONES } from './b-or-house.js';

const WOOD = [0.48, 0.33, 0.2], DARK = [0.2, 0.15, 0.1], WHITE = [1.45, 1.4, 1.3];

export function buildOrBlock(S, p, rnd) {
  const w = p.w, d = p.d, st = p.storeys || 2, H = 2.8;
  const g = groundRange(S.physics, p.x, p.z, w / 2, d / 2, p.rot || 0);
  const k = kit(S, p, rnd, 'orblock', w / 2, d / 2, g.min - 0.03);
  const { obj, part, link } = k;
  const tone = TONES[(p.tone ?? Math.floor(rnd() * TONES.length)) % TONES.length];
  const top = 0.7 + st * H, nx = Math.max(1, Math.ceil(w / 3.2)), nz = Math.max(1, Math.ceil(d / 3.2)), ny = st;
  const lay = [];
  for (let j = 0; j < ny; j++) {
    lay[j] = [];
    const y0 = j === 0 ? 0 : 0.7 + j * H, hh = j === 0 ? 0.7 + H : H;
    for (let i = 0; i < nx; i++) for (let l = 0; l < nz; l++) {
      const x0 = -w / 2 + (w / nx) * i, z0 = -d / 2 + (d / nz) * l;
      const q = part('adobe', [x0 + w / nx / 2, y0 + hh / 2, z0 + d / nz / 2], [w / nx + 0.01, hh, d / nz + 0.01], 360, 'adobe', tone, { frag: 3, kind: 'wall' });
      k.cell(q, { material: 'adobe' });
      q.ix = i; q.il = l;
      lay[j][i * nz + l] = q;
      if (j > 0) link(q, [lay[j - 1][i * nz + l]], 1);
    }
  }
  // roof: parapet ring on the top row (visual + cover), linked to the top pieces
  const topRow = lay[ny - 1], at = (i, l) => topRow[i * nz + l];
  const ring = (cx, cz, sx, sz, i, l) => {
    const q = part('adobe', [cx, top + 0.45, cz], [sx, 0.9, sz], 90, 'adobe', tone.map((v) => v * 0.95), { frag: 2, kind: 'parapet' });
    k.cell(q, { material: 'adobe' }); link(q, [at(i, l)], 1);
  };
  for (let i = 0; i < nx; i++) {
    const cx = -w / 2 + (w / nx) * (i + 0.5);
    ring(cx, d / 2 - 0.15, w / nx, 0.3, i, nz - 1); ring(cx, -d / 2 + 0.15, w / nx, 0.3, i, 0);
  }
  for (let l = 1; l < nz - 1; l++) {
    const cz = -d / 2 + (d / nz) * (l + 0.5);
    ring(w / 2 - 0.15, cz, 0.3, d / nz, nx - 1, l); ring(-w / 2 + 0.15, cz, 0.3, d / nz, 0, l);
  }
  ring(w / 2 - 0.15, d / nz * 0.5 - d / 2, 0.3, d / nz, nx - 1, 0); ring(-w / 2 + 0.15, d / nz * 0.5 - d / 2, 0.3, d / nz, 0, 0);
  ring(w / 2 - 0.15, d / 2 - d / nz * 0.5, 0.3, d / nz, nx - 1, nz - 1); ring(-w / 2 + 0.15, d / 2 - d / nz * 0.5, 0.3, d / nz, 0, nz - 1);
  // windows + lattice on all four faces (visual, linked to the piece behind)
  const faces = [['+z', d / 2, 'x', w, 1], ['-z', -d / 2, 'x', w, -1], ['+x', w / 2, 'z', d, 1], ['-x', -w / 2, 'z', d, -1]];
  for (const [, fixed, ax, len, sgn] of faces) {
    const n = Math.max(1, Math.floor(len / 3.6));
    for (let s = 0; s < st; s++) for (let a = 0; a < n; a++) {
      if (rnd() < 0.15) continue;
      const c = -len / 2 + (a + 0.5) * (len / n), y = (s === 0 ? 1.0 : 0.7 + s * H) + (s === 0 ? 0.9 : 0.9);
      const off = fixed + sgn * 0.03, one = (pool, along, h, deep, dy, base, o2 = 0) => {
        const pos = ax === 'x' ? [c, y + dy, off + sgn * o2] : [off + sgn * o2, y + dy, c], size = ax === 'x' ? [along, h, deep] : [deep, h, along];
        const q = part(pool, pos, size, 14, pool === 'wood' ? 'wood' : 'plaster', base, { frag: 0, kind: 'deco' });
        const ii = ax === 'x' ? Math.min(nx - 1, Math.floor((c + w / 2) / (w / nx))) : (sgn > 0 ? nx - 1 : 0);
        const ll = ax === 'x' ? (sgn > 0 ? nz - 1 : 0) : Math.min(nz - 1, Math.floor((c + d / 2) / (d / nz)));
        link(q, [lay[Math.min(s, ny - 1)][ii * nz + ll]], 1);
      };
      one('cplaster', 1.0, 1.15, 0.05, 0, DARK);
      one('wood', 0.05, 1.15, 0.06, 0, WOOD, 0.03); one('wood', 0.05, 1.15, 0.06, 0, WOOD, 0.03);
      one('wood', 1.0, 0.05, 0.07, 0, WOOD, 0.04);
      one('wood', 1.2, 0.1, 0.12, 0.62, WHITE, 0.05);
    }
  }
  if (p.dome) dome(k, w, d, top, tone);
}

/** Stepped dome (3 stacked octagon-ish slabs) with a finial on top of the roof. */
function dome(k, w, d, top, tone) {
  const { part, solid } = k;
  const r = Math.min(w, d) * 0.62;
  const base = solid('adobe', [0, top + 0.5, 0], [r, 1.0, r], 400, 'adobe', tone.map((v) => v * 1.15), { frag: 2, kind: 'dome' });
  const mid = part('adobe', [0, top + 1.5, 0], [r * 0.82, 1.0, r * 0.82], 300, 'adobe', tone.map((v) => v * 1.2), { frag: 2, kind: 'dome' });
  const cap = part('adobe', [0, top + 2.3, 0], [r * 0.5, 0.7, r * 0.5], 200, 'adobe', tone.map((v) => v * 1.25), { frag: 2, kind: 'dome' });
  const fin = part('cmetal', [0, top + 3.1, 0], [0.12, 0.9, 0.12], 60, 'metal', [0.8, 0.65, 0.2], { frag: 0, kind: 'dome' });
  k.link(mid, [base], 1); k.link(cap, [mid], 1); k.link(fin, [cap], 1);
}
