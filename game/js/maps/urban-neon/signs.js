// Neonviertel: placement of the neon signs, air-conditioners, roof gear, fire escapes and billboards on the 36 blocks.
// Generated from the building plan with a seeded generator (same result every run). Pure data (props for destruct/b-neon-*.js).
import { BUILDINGS } from './plan.js';

const F0 = 0.25, H = 3.2;
let seed = 4242;
const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const ri = (n) => Math.floor(R() * n);

/** World point + outward yaw of a facade position: side 'f' front, 'b' back, 'l' / 'r' = local -x / +x. */
function at(b, side, lx) {
  const c = Math.cos(b.rot), s = Math.sin(b.rot);
  const w = side === 'f' ? [lx, b.d / 2] : side === 'b' ? [lx, -b.d / 2] : side === 'r' ? [b.w / 2, lx] : [-b.w / 2, lx];
  const rot = side === 'f' ? b.rot : side === 'b' ? b.rot + Math.PI : side === 'r' ? b.rot + Math.PI / 2 : b.rot - Math.PI / 2;
  return { x: b.x + w[0] * c + w[1] * s, z: b.z - w[0] * s + w[1] * c, rot };
}

export const SIGN_PROPS = [];
const add = (o) => SIGN_PROPS.push(o);
const col = () => ({ c1: ri(8), c2: ri(8) });

BUILDINGS.forEach((b, i) => {
  const n = b.floors, top = F0 + n * H;
  const bandY = (k) => F0 + k * H + 2.92;
  for (const side of ['f', 'b', 'l', 'r']) {
    const len = side === 'f' || side === 'b' ? b.w : b.d, nb = side === 'f' ? 3 : R() < 0.7 ? 2 : 1;
    for (let j = 0; j < nb; j++) {                                         // flush bands over the windows (front: ground floor first)
      const k = side === 'f' && j < 2 ? Math.min(j, n - 1) : 1 + ri(Math.max(1, n - 1)), w = Math.min(len - 4, 4 + R() * 4), lx = (R() - 0.5) * (len - w - 3);
      if (w < 2.6) continue;
      add({ type: 'nband', ...at(b, side, lx), y: bandY(k), w, h: 0.8 + R() * 0.25, ...col() });
    }
    if (R() < (side === 'f' ? 0.8 : 0.55)) {                               // blade signs over the street
      const len2 = 2.6 + R() * 2.4, lx = (R() < 0.5 ? -1 : 1) * (len / 2 - 1.6 - R() * 3);
      add({ type: 'nblade', ...at(b, side, lx), y: 4.3 + R() * Math.max(0.5, top - 8.5) + len2 / 2, len: len2, ...col() });
    }
    if (R() < 0.55) add({ type: 'nac', ...at(b, side, (R() - 0.5) * (len - 6)), y: F0 + (1 + ri(Math.max(1, n - 1))) * H + 1.4, n: 2 + ri(3), w: 2.4 + R() * 1.6 });
  }
  if (i % 3 === 0) { const a = at(b, 'f', (R() - 0.5) * (b.w - 12)); add({ type: 'nbill', x: a.x - Math.sin(a.rot) * 1.3, z: a.z - Math.cos(a.rot) * 1.3, rot: a.rot, y: top, w: 5 + R() * 3, h: 2 + R(), ...col() }); }
  for (const sx of [-1, 1]) if (R() < 0.7) { const a = at(b, 'f', sx * (b.w / 2 - 0.1)); add({ type: 'ntube', x: a.x + Math.sin(a.rot) * 0.1, z: a.z + Math.cos(a.rot) * 0.1, rot: a.rot, len: top - 0.6, vert: true, y: 0.4, ...col() }); }   // corner tubes
  if (R() < 0.8) { const a = at(b, 'f', 0); add({ type: 'ntube', x: a.x + Math.sin(a.rot) * 0.1, z: a.z + Math.cos(a.rot) * 0.1, rot: a.rot, len: b.w - 1, vert: false, y: top - 0.15, ...col() }); }   // roof-edge line
  add({ type: 'nroof', x: b.x, z: b.z, rot: b.rot, w: b.w, d: b.d, floors: n });
  if (i % 4 === 1) add({ type: 'nfire', ...at(b, R() < 0.5 ? 'b' : 'r', 0), floors: Math.min(3, n - 1) });
});
