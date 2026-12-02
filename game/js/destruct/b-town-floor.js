// Floor slabs, stair railings and stair flights of the Frontlinie town houses / barns (see b-town-kit.js).
import { tint } from './util.js';
import { K } from './b-town-kit.js';

/** Wooden slab of level k over the local rect {x0,x1,z0,z1}, tiled (<= 3.4 m) around an optional hole {x0,x1,z0,z1} (stairwell). o: optional { pool, mat, tint, hp } (Altstadt: adobe roofs). */
export function buildSlab(B, k, rect, hole, o = {}) {
  const { S, obj, rnd } = B;
  const lines = (lo, hi, keys) => {
    const ks = [lo, ...keys.filter((v) => v > lo + 0.01 && v < hi - 0.01), hi], out = [lo];
    for (let i = 0; i < ks.length - 1; i++) {
      const m = Math.max(1, Math.ceil((ks[i + 1] - ks[i]) / 3.4));
      for (let j = 1; j <= m; j++) out.push(ks[i] + ((ks[i + 1] - ks[i]) * j) / m);
    }
    return out;
  };
  const xs = lines(rect.x0, rect.x1, hole ? [hole.x0, hole.x1] : []), zs = lines(rect.z0, rect.z1, hole ? [hole.z0, hole.z1] : []);
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < zs.length - 1; j++) {
      const x0 = xs[i], x1 = xs[i + 1], z0 = zs[j], z1 = zs[j + 1], mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      if (hole && mx > hole.x0 && mx < hole.x1 && mz > hole.z0 && mz < hole.z1) continue;
      const part = S.part(obj, { pool: o.pool || 'wood', at: [mx, B.L(k) - K.T / 2, mz], size: [x1 - x0 - 0.01, K.T, z1 - z0 - 0.01], hp: o.hp ?? 300, mat: o.mat || 'wood', tint: tint(rnd, o.tint || B.cfg.slab || [0.8, 0.68, 0.52], 0.08), frag: 2, kind: 'floor' });
      S.cell(obj, [part]);
      const gr = B.group(`sl${k}|${i >> 1}|${j >> 1}`, null);
      part.group = gr; gr.members.push(part);
      B.tiles[k].push({ part, x0, x1, z0, z1 });
    }
  }
}

/** Slabs of level k rest on the walls beneath them: floors fall with the facade. */
export function linkSlabs(B, k) {
  const below = B.levelParts[k - 1];
  for (const t of B.tiles[k]) {
    let sup = below.filter((q) => q.rect[1] > t.x0 - 0.35 && q.rect[0] < t.x1 + 0.35 && q.rect[3] > t.z0 - 0.35 && q.rect[2] < t.z1 + 0.35);
    if (!sup.length) {
      const cx = (t.x0 + t.x1) / 2, cz = (t.z0 + t.z1) / 2, dist = (q) => Math.hypot((q.rect[0] + q.rect[1]) / 2 - cx, (q.rect[2] + q.rect[3]) / 2 - cz);
      sup = below.slice().sort((a, b) => dist(a) - dist(b)).slice(0, 2);
    }
    B.S.link(t.part, sup, sup.length >= 4 ? 2 : 1);
  }
}

/** Rail (1 m high board) on level k from (ax,az) to (bx,bz) axis-aligned; rests on the nearest slab tile. */
export function rail(B, k, ax, az, bx, bz) {
  const { S, obj, rnd } = B, horiz = Math.abs(bx - ax) > Math.abs(bz - az), len = horiz ? Math.abs(bx - ax) : Math.abs(bz - az);
  const mx = (ax + bx) / 2, mz = (az + bz) / 2;
  const part = S.part(obj, { pool: 'wood', at: [mx, B.L(k) + 0.5, mz], size: horiz ? [len, 1.0, 0.08] : [0.08, 1.0, len], hp: 50, mat: 'wood', tint: tint(rnd, [0.75, 0.6, 0.45], 0.1), frag: 1, kind: 'rail' });
  S.cell(obj, [part], { material: 'wood' });
  const t = B.tileAt(k, mx, mz);
  if (t) S.link(part, [t.part], 1);
}

/**
 * Straight stair flight from level k to k+1 along local +x. The foot is at x = xa, the axis at z = zs, steps are solid down to
 * level k (RISE 0.4, RUN 0.7, 6 boxes: the 7th riser is the slab). Returns the x where the flight ends.
 */
export function buildStairs(B, k, xa, zs) {
  const { S, obj, rnd } = B, n = Math.round(K.H / K.RISE) - 1, L0 = B.L(k);
  const gr = B.group(`st${k}`, null);
  for (let i = 1; i <= n; i++) {
    const top = L0 + K.RISE * i;
    const part = S.part(obj, { pool: 'wood', at: [xa + (i - 0.5) * K.RUN, (L0 + top) / 2, zs], size: [K.RUN, top - L0, K.SW], hp: 160, mat: 'wood', tint: tint(rnd, [0.85, 0.7, 0.52], 0.08), frag: 2, kind: 'step' });
    S.cell(obj, [part]);
    part.group = gr; gr.members.push(part);
  }
  return xa + n * K.RUN;
}

/** Entrance steps in front of a door at local x = dx (front wall z = zf): lets the 0.3 m foundation meet the sloping ground. */
export function entrySteps(B, dx, zf, w = 2.0) {
  const { S, obj, rnd } = B, ph = S.physics;
  const gRel = (lz) => { const p = obj.toWorld(dx, 0, lz); return ph.heightAt(p.x, p.z) - obj.y; };
  const total = B.F0 - gRel(zf + 1.6);
  if (total < 0.3) return;
  const n = Math.ceil(total / 0.34), sh = total / n;
  for (let j = 0; j < n - 1; j++) {
    const top = B.F0 - (j + 1) * sh, bottom = Math.min(gRel(zf + 0.5 + j * 0.5) - 0.2, top - 0.2);
    const part = S.part(obj, { pool: 'concrete', at: [dx, (top + bottom) / 2, zf + 0.5 + j * 0.5], size: [w, top - bottom, 0.55], hp: 200, mat: 'concrete', tint: tint(rnd, [1.0, 1.0, 0.98], 0.06), frag: 2, kind: 'step' });
    S.cell(obj, [part]);
  }
}
