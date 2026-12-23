// Ruined apartment block (map urban-industrie): the Berlin apartment block (b-city-building.js) with holes torn into it before the
// game starts. Facade bays and floor slabs are removed silently (no debris, no sound; the support cascade is followed) so the block
// has open storeys, a breach in the front and holes in the ceilings. p.ruin = [{ side:'F'|'B'|'W'|'E', k0, k1, at (0..1 along the
// side), len (m) } | { floor:k, fx, fz (0..1 of width / depth), rx, rz (half size, m) }], plus the normal apt fields (w, d, floors, style).
// Stairwell, doors and stairs are never touched (kind 'step' / 'foundation' are skipped), so every storey stays reachable.
import { buildApartment } from './b-city-building.js';
import { K } from './b-city-wall.js';
import { shardsAt } from './b-industrial-shards.js';

const KEEP = new Set(['foundation', 'step']);

/** Remove a part without effects and follow the support cascade (everything that rested only on it goes too). */
export function cutSilently(S, part) {
  if (!part.alive) return;
  part.alive = false;
  S.pools[part.poolName]?.release(part.idx);
  part.idx = -1;
  for (const t of part.trim || []) cutSilently(S, t);
  const n0 = S.collapseQ.length;
  S.afterRelease(part);                                   // cell bookkeeping + queues the parts that lost their support
  for (const c of S.collapseQ.splice(n0)) { c.part.queued = false; cutSilently(S, c.part); }
}

export function buildRuinBlock(S, p, rnd) {
  buildApartment(S, p, rnd);
  const obj = S.objs.find((o) => o.p === p && o.type === 'apt');
  if (!obj || !p.ruin) return;
  const { F0, H, T } = K, w = p.w, d = p.d, n = p.floors || 3, L = (k) => F0 + k * H;
  for (const r of p.ruin) {
    let box;
    if (r.floor !== undefined) {                          // hole in the slab below storey `floor` (roof slab = floors)
      const cx = (r.fx - 0.5) * w, cz = (r.fz - 0.5) * d;
      box = [cx - r.rx, cx + r.rx, L(r.floor) - T - 0.1, L(r.floor) + 0.05, cz - r.rz, cz + r.rz];
    } else {
      const a = (r.at - 0.5) * (r.side === 'F' || r.side === 'B' ? w : d), h = r.len / 2, top = r.k1 >= n - 1 ? 1.2 : 0.05;
      const y0 = L(r.k0) - 0.05, y1 = L(r.k1 + 1) + top;
      if (r.side === 'F') box = [a - h, a + h, y0, y1, d / 2 - 0.6, d / 2 + 0.6];
      else if (r.side === 'B') box = [a - h, a + h, y0, y1, -d / 2 - 0.6, -d / 2 + 0.6];
      else if (r.side === 'W') box = [-w / 2 - 0.6, -w / 2 + 0.6, y0, y1, a - h, a + h];
      else box = [w / 2 - 0.6, w / 2 + 0.6, y0, y1, a - h, a + h];
    }
    const hit = obj.parts.filter((q) => q.alive && !KEEP.has(q.kind) && (r.floor === undefined || q.kind === 'floor')
      && q.local.x > box[0] && q.local.x < box[1] && q.local.y > box[2] && q.local.y < box[3] && q.local.z > box[4] && q.local.z < box[5]);
    for (const q of hit) cutSilently(S, q);
    if (r.floor !== undefined) continue;
    // rubble at the foot of the breach + a slab hanging from the broken floor edge
    const out = r.side === 'F' ? [0, 1] : r.side === 'B' ? [0, -1] : r.side === 'W' ? [-1, 0] : [1, 0];
    const cx = r.side === 'F' || r.side === 'B' ? (r.at - 0.5) * w : out[0] * w / 2, cz = r.side === 'F' || r.side === 'B' ? out[1] * d / 2 : (r.at - 0.5) * d;
    const wp = obj.toWorld(cx + out[0] * 2.2, 0, cz + out[1] * 2.2);
    shardsAt(S, wp.x, wp.z, Math.min(5, 2 + r.len * 0.35), 7 + Math.round(r.len), rnd, { height: 0.5 });
    if (r.k0 >= 1 && S.ctx.quality?.key !== 'low') {
      const sl = S.part(obj, { pool: 'cpanel', at: [cx + out[0] * 1.1, L(r.k0) - T / 2 - 0.5, cz + out[1] * 1.1], size: out[0] ? [2.4, T, 2.6] : [2.6, T, 2.4], rot: out[0] ? [0, 0, -out[0] * 0.5] : [out[1] * 0.5, 0, 0], hp: 120, mat: 'concrete', tint: { r: 0.5, g: 0.5, b: 0.48 }, frag: 2, kind: 'slab' });
      sl.phys = false;
    }
  }
}
