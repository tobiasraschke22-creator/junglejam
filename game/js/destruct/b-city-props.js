// Berlin apartment blocks, part 2: a little furniture (wardrobes against the outer walls = cover for house fighting).
import { tint } from './util.js';

export function addRoomProps(B, r) {
  const { S, obj, rnd, n } = B;
  const place = (k, x, z, w, h, dz) => {
    const tile = k >= 1 ? B.tileAt(k, x, z) : null;
    const part = S.part(obj, { pool: 'wood', at: [x, B.L(k) + h / 2, z], size: [w, h, dz], hp: 70, mat: 'wood', tint: tint(rnd, [0.8, 0.66, 0.5], 0.18), frag: 3, kind: 'furniture' });
    if (tile) S.link(part, [tile.part], 1);
    S.cell(obj, [part], { material: 'wood' });
  };
  const rooms = (cs, x0, x1, zWall, dir, k) => {
    cs.forEach((c, i) => {
      const lo = i === 0 ? x0 : (cs[i - 1] + c) / 2, hi = i === cs.length - 1 ? x1 : (c + cs[i + 1]) / 2, rw = hi - lo;
      if (rw < 3.6) return;
      const sgn = (i + k) % 2 ? 1 : -1, off = Math.min(1.6, rw / 2 - 0.75);
      if (rnd() < 0.8) place(k, c + sgn * off, zWall + dir * 0.32, 1.0, 1.9, 0.5);
      if (rnd() < 0.45) place(k, c - sgn * (off - 0.2), zWall + dir * 0.28, 0.9, 0.8, 0.45);
    });
  };
  for (let k = 0; k < n; k++) {
    rooms(r.fc, r.xa, r.xe, r.zF1, -1, k);          // against the front facade
    rooms(r.bc, r.xb0, r.xe, r.zB0, 1, k);          // against the back facade
  }
}
