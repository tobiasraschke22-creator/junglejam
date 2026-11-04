// Finds a flat, prop-free parking spot for a tank near a team's base (works on every map: uses layout BASES / SPAWNS live bindings).
import { BASES, SPAWNS, SPAWN_YAW } from '../world/layout.js';

const FOOT = [];
for (const x of [-2, 0, 2]) for (const z of [-4, -2, 0, 2, 4]) FOOT.push([x, z]);
const isRb = (c) => c.data && (c.data.vehicle || c.data.rbBody);

/** Is the terrain under a parked tank still flat and dry (no crater / rim since the spot was chosen)? */
export function spotUsable(ctx, sp) {
  const c = Math.cos(sp.yaw), s = Math.sin(sp.yaw);
  let mn = 1e9, mx = -1e9;
  for (const [dx, dz] of FOOT) {
    const h = ctx.physics.heightAt(sp.x + dx * c + dz * s, sp.z - dx * s + dz * c);
    if (h < mn) mn = h; if (h > mx) mx = h;
  }
  return mx - mn <= 0.8 && mn >= -0.4;
}

/** taken = [[x, z], ...] spots already used by other vehicles. Returns { x, z, yaw }. */
export function findTankSpot(ctx, team, taken) {
  const P = ctx.physics, base = BASES[team] || { x: 0, z: team === 'A' ? -96 : 96 };
  const yaw = SPAWN_YAW && SPAWN_YAW[team] != null ? SPAWN_YAW[team] : (team === 'A' ? Math.PI : 0);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const fx = -s, fz = -c;                                            // forward (towards the map centre)
  const sp = SPAWNS && SPAWNS[team] ? SPAWNS[team] : [];
  const cands = [];
  const ql = [];
  /** Is the oriented box (centre x,z; half sizes hx, hz; heading yaw) free of props taller than gy + 0.3? */
  const free = (x, z, hx, hz, gy) => {
    const ext = Math.max(hx, hz) * 1.5;
    const list = P.query(x - ext, z - ext, x + ext, z + ext, ql);
    for (const k of list) {
      if (!k.active || isRb(k)) continue;
      const b = P.bounds(k);
      if (b.maxY < gy + 0.3) continue;
      const dx = (b.minX + b.maxX) / 2 - x, dz = (b.minZ + b.maxZ) / 2 - z;
      const ex = (b.maxX - b.minX) / 2, ez = (b.maxZ - b.minZ) / 2;
      const lx = dx * c - dz * s, lz = dx * s + dz * c;               // into tank frame
      const elx = Math.abs(c) * ex + Math.abs(s) * ez, elz = Math.abs(s) * ex + Math.abs(c) * ez;
      if (Math.abs(lx) < hx + elx && Math.abs(lz) < hz + elz) return false;
    }
    return true;
  };
  for (let r = 6; r <= 36; r += 2) {
    for (let a = 0; a < 24; a++) {
      const ang = (a / 24) * Math.PI * 2;
      const x = base.x + Math.cos(ang) * r, z = base.z + Math.sin(ang) * r;
      if (Math.abs(x) > 105 || Math.abs(z) > 105) continue;
      if (taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < 9)) continue;
      if (sp.some((q) => Math.hypot(q.x - x, q.z - z) < 7)) continue;
      let mn = 1e9, mx = -1e9;
      for (const [dx, dz] of FOOT) {
        const h = P.heightAt(x + dx * c + dz * s, z - dx * s + dz * c);
        if (h < mn) mn = h; if (h > mx) mx = h;
      }
      if (mx - mn > 0.8 || mn < -0.4) continue;
      const gy = P.heightAt(x, z);
      if (!free(x, z, 2.7, 4.7, gy)) continue;
      let score = r + (mx - mn) * 4;
      if (!free(x + fx * 9.5, z + fz * 9.5, 2.4, 5, gy)) score += 14;      // prefer an open way out
      cands.push([x, z, score]);
    }
  }
  cands.sort((p, q) => p[2] - q[2]);
  const best = cands.length ? cands[0] : [base.x + 14, base.z + (team === 'A' ? 12 : -12), 0];
  return { x: best[0], z: best[1], yaw };
}
