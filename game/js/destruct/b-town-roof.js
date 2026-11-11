// Gable roof of the Frontlinie town houses / barns: ridge along local x, two halves of timber panels (they slide off together),
// stepped gable ends of wall material. Roof halves rest on the top-storey walls under them.
import { tint } from './util.js';
import { K } from './b-town-kit.js';

/** top = height of the wall tops (obj-local), rise = ridge height above them, walls = parts the roof rests on. */
export function buildRoof(B, w, d, top, rise, walls) {
  const { S, obj, rnd, cfg } = B;
  const oe = 0.5, ox = 0.45, phi = Math.atan(rise / (d / 2)), sl = (d / 2 + oe) / Math.cos(phi), yr = top + rise;
  const nx = Math.max(2, Math.ceil((w + 2 * ox) / 1.4)), sx = (w + 2 * ox) / nx;
  obj.roof = [];
  for (const sgn of [1, -1]) {
    const dir = { x: sgn * obj.s, z: sgn * obj.c };
    const grp = { members: [], kick: () => ({ vel: { x: dir.x * 1.8, y: -0.4, z: dir.z * 1.8 }, ang: { x: dir.z * 1.0, y: 0, z: -dir.x * 1.0 } }) };
    const side = walls.filter((q) => (sgn > 0 ? q.rect[3] > -0.5 : q.rect[2] < 0.5));
    for (let i = 0; i < nx; i++) {
      const cx = -(w + 2 * ox) / 2 + (i + 0.5) * sx;
      for (const f of [0.25, 0.75]) {
        const t = sl * f;
        const part = S.part(obj, { pool: 'wood', at: [cx, yr - t * Math.sin(phi) + 0.02, sgn * t * Math.cos(phi)], size: [sx * 1.015, 0.18, (sl / 2) * 1.03], rot: [sgn * phi, 0, 0], hp: 70, mat: 'wood', tint: tint(rnd, cfg.roof || [1.1, 0.5, 0.36], 0.12), frag: 2, kind: 'roof' });
        S.link(part, side, Math.min(4, side.length));
        part.group = grp; grp.members.push(part);
        obj.roof.push(part);
        S.cell(obj, [part], { material: 'wood' });
      }
    }
  }
  const ridge = S.part(obj, { pool: 'wood', at: [0, yr + 0.08, 0], size: [w + 2 * ox + 0.2, 0.16, 0.2], hp: 140, mat: 'wood', tint: tint(rnd, [0.6, 0.45, 0.35], 0.1), frag: 2, kind: 'roof' });
  S.link(ridge, walls, Math.min(4, walls.length));
  obj.roof.push(ridge);
  S.cell(obj, [ridge], { material: 'wood' });
  // gable ends: three stepped bands of wall material (width follows the roof triangle)
  const nb = 3, bh = rise / nb, pool = cfg.pool, mat = cfg.mat;
  for (const sx2 of [-1, 1]) {
    const under = walls.filter((q) => (sx2 > 0 ? q.rect[1] > w / 2 - 0.5 : q.rect[0] < -w / 2 + 0.5));
    for (let j = 0; j < nb; j++) {
      const width = Math.max(0.5, (d - 2 * K.TH) * (1 - (j + 0.5) / nb) + 0.3);
      const part = S.part(obj, { pool, at: [sx2 * (w / 2 - K.TH / 2), top + (j + 0.5) * bh, 0], size: [K.TH, bh - 0.01, width], hp: 150, mat, tint: tint(rnd, cfg.wall, 0.08), frag: 2, kind: 'gable' });
      S.link(part, under, Math.min(2, under.length));
      S.cell(obj, [part]);
    }
  }
}
