// West ruins (arches, wall segments, pillars, steles), statues / monoliths beside the lanes and loose rubble.
// Part of the temple mesh: B = builder state from buildTemple (temple.js); same random sequence as before.
import { WEST_RUINS, LANES, BASES, pathDist, riverDist } from './layout.js';
import { addBox, addCylinder } from './meshbuild.js';
import { solid, cylCollider } from './temple-kit.js';

export function buildRuins(B) {
  const { ctx, phys, rng, sb, keepOut, brk, propsNear, T } = B;
  // --- west ruins ---------------------------------------------------------------------------------
  const W = WEST_RUINS;
  const ok = (x, z, r) => pathDist(x, z) > 2.4 + r && !propsNear(x, z, 2.6 + r);
  const piece = {
    arch(x, z, yaw) {
      if (!ok(x, z, 3)) return false;
      const gy = phys.heightAt(x, z), c = Math.cos(yaw), s = Math.sin(yaw), ph = 3.7;
      for (const sx of [-1.9, 1.9]) {
        const px = x + sx * c, pz = z - sx * s;
        solid(ctx, sb, px, gy + ph / 2 - 0.3, pz, 0.6, ph / 2 + 0.3, 0.6, yaw, { tint: [0.9, 0.9, 0.85] });
      }
      solid(ctx, sb, x, gy + ph + 0.4, z, 2.9, 0.4, 0.65, yaw, { tint: [0.88, 0.88, 0.82] });
      keepOut.push({ x, z, r: 3.4 });
      return true;
    },
    wall(x, z, yaw, len, h) { // ~2 m breakable segments, each checked on its own (partial walls are fine)
      const segs = Math.max(2, Math.round(len / 1.8)), c = Math.cos(yaw), s = Math.sin(yaw), sl = len / segs;
      let any = false;
      for (let i = 0; i < segs; i++) {
        const o = (i - (segs - 1) / 2) * sl, px = x + o * c, pz = z - o * s;
        if (!ok(px, pz, 0.9)) continue;
        const hh = h * (0.35 + rng() * 0.65), gy = phys.heightAt(px, pz), tn = [0.85 + rng() * 0.12, 0.85 + rng() * 0.1, 0.8];
        brk('wall', px, pz, () => solid(ctx, sb, px, gy + hh / 2 - 0.3, pz, sl / 2 - 0.02, hh / 2 + 0.3, 0.38, yaw, { tint: tn }));
        keepOut.push({ x: px, z: pz, r: sl / 2 + 0.6 });
        any = true;
      }
      return any;
    },
    pillar(x, z) {
      if (!ok(x, z, 1)) return false;
      const gy = phys.heightAt(x, z), h = 1.2 + rng() * 2.8;
      addCylinder(sb, x, gy - 0.3, z, gy + h, 0.55, 0.5, 8, { tint: [0.9, 0.9, 0.85], urep: 3, vrep: h / 1.4 });
      cylCollider(ctx, x, z, gy - 1, gy + h, 0.6);
      keepOut.push({ x, z, r: 1.4 });
      return true;
    },
    stele(x, z, yaw) {
      if (!ok(x, z, 1)) return false;
      const gy = phys.heightAt(x, z);
      solid(ctx, sb, x, gy + 1.4, z, 0.5, 1.7, 0.3, yaw, { tint: [0.88, 0.88, 0.83] });
      keepOut.push({ x, z, r: 1.2 });
      return true;
    },
  };
  for (const k of ['arch', 'pillar', 'stele']) { // each ruin piece becomes a breakable group
    const f = piece[k];
    piece[k] = (x, z, ...a) => { let r = false; brk(k, x, z, () => { r = f(x, z, ...a); }); return r; };
  }
  const cx = W.x, cz = W.z;
  piece.arch(cx - 8, cz - 9.5, 0.35);
  piece.arch(cx - 9, cz + 10, -0.4);
  piece.arch(cx + 8.5, cz - 8, 1.2);
  piece.wall(cx + 5.5, cz - 6.5, 0.5, 6, 2.6);
  piece.wall(cx + 6.5, cz + 6.5, -0.4, 5, 2.4);
  piece.wall(cx - 13, cz - 3, 1.5, 5, 3);
  piece.wall(cx - 13, cz + 6, 1.6, 4, 2.2);
  piece.wall(cx - 1, cz - 12, 0.1, 5, 2.0);
  piece.wall(cx - 2, cz + 13, -0.15, 5, 2.4);
  piece.stele(cx - 5, cz - 4.5, 0.3);
  piece.stele(cx + 5, cz + 3.8, -0.8);
  piece.stele(cx - 10, cz + 3.5, 0.6);
  for (const [dx, dz] of [[-4, -8], [-5.5, -8.6], [4, -9], [-6, 9], [-4.5, 9.8], [7, 3.5], [10, -2.5], [-11, -7], [-9, 7.5]]) piece.pillar(cx + dx, cz + dz);
  // large statues and monoliths standing beside the lanes (breakable)
  {
    const picks = [];
    let n = 0;
    for (const poly of Object.values(LANES)) {
      for (let i = 0; i < poly.length - 1; i++) {
        const [ax, az] = poly[i], [bx, bz] = poly[i + 1], L = Math.hypot(bx - ax, bz - az);
        const ux = (bx - ax) / L, uz = (bz - az) / L;
        for (const f of [0.35, 0.7]) {
          for (const side of [1, -1]) {
            const x = ax + (bx - ax) * f - uz * side * 4.4, z = az + (bz - az) * f + ux * side * 4.4;
            if (n >= 7 || L < 20) continue;
            const pd = pathDist(x, z);
            if (pd < 3.2 || pd > 6.8 || propsNear(x, z, 4.2)) continue;
            if (Math.hypot(x - T.x, z - T.z) < 17 || Math.hypot(x - BASES.A.x, z - BASES.A.z) < 22 || Math.hypot(x - BASES.B.x, z - BASES.B.z) < 22) continue;
            if (riverDist(x, z) < 13 || phys.heightAt(x, z) < 0.2) continue;
            if (picks.some((p) => Math.hypot(p.x - x, p.z - z) < 28)) continue;
            picks.push({ x, z, yaw: Math.atan2(-ux * side, -uz * side) });
            n++;
          }
        }
      }
    }
    picks.forEach((p, i) => {
      const gy = phys.heightAt(p.x, p.z), tn = [0.86, 0.86, 0.8];
      if (i % 2 === 0) { // statue: plinth, body, head, crown
        brk('statue', p.x, p.z, () => {
          solid(ctx, sb, p.x, gy + 0.3, p.z, 0.85, 0.5, 0.85, p.yaw, { tint: tn });
          solid(ctx, sb, p.x, gy + 1.8, p.z, 0.45, 1.0, 0.32, p.yaw, { tint: tn });
          solid(ctx, sb, p.x, gy + 3.05, p.z, 0.3, 0.28, 0.28, p.yaw, { tint: tn });
          solid(ctx, sb, p.x, gy + 3.45, p.z, 0.42, 0.12, 0.42, p.yaw, { tint: [0.8, 0.82, 0.74] });
        });
      } else { // tall monolith
        brk('monolith', p.x, p.z, () => solid(ctx, sb, p.x, gy + 2.1, p.z, 0.48, 2.2, 0.3, p.yaw, { tint: tn }));
      }
      keepOut.push({ x: p.x, z: p.z, r: 1.8 });
    });
  }
  // rubble (visual only)
  for (let i = 0; i < 40; i++) {
    const a = rng() * 6.28, r = 3 + rng() * 11, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (pathDist(x, z) < 2.0 || propsNear(x, z, 1.5)) continue;
    const gy = phys.heightAt(x, z), s = 0.15 + rng() * 0.3;
    addBox(sb, x, gy + s * 0.4, z, s, s * 0.6, s * 1.2, rng() * 6.28, { uvScale: 2.4, tint: [0.8, 0.8, 0.76] });
  }
  keepOut.push({ x: cx, z: cz, r: 2.0 });
}
