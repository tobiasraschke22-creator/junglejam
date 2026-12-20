// Parking spot search for the standard jeeps (all maps except the big battle, which uses pool-spots.js).
import { BASES } from '../world/layout.js';

const FOOT = [[-1, -2], [1, -2], [-1, 2], [1, 2], [0, 0], [-1, 0], [1, 0], [0, -2], [0, 2]];

/** Flat, prop-free ground near the team's base, away from the spawn rings and other jeeps. */
export function findJeepSpot(ctx, team, taken) {
  const sg = team === 'A' ? -1 : 1, B = BASES[team] || { x: 0, z: sg * 96 };   // search window is relative to the team base (jungle: z 70..104)
  const P = ctx.physics, cands = [];
  for (let x = B.x - 30; x <= B.x + 30; x += 2) {
    for (let off = -8; off <= 26; off += 2) {
      const z = B.z - sg * off;
      let mn = 1e9, mx = -1e9;
      for (const [dx, dz] of FOOT) { const h = P.heightAt(x + dx, z + dz); if (h < mn) mn = h; if (h > mx) mx = h; }
      if (mx - mn > 0.45 || mn < -0.5) continue;
      const dsp = Math.hypot(x - B.x, z - (B.z + sg * 2));
      if (dsp < 9) continue;
      if (taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < 6)) continue;
      const gy = P.heightAt(x, z);
      const cs = P.query(x - 2.5, z - 3.5, x + 2.5, z + 3.5, []);
      if (cs.some((c) => c.active && !(c.data && (c.data.vehicle || c.data.rbBody)) && P.bounds(c).maxY > gy + 0.25)) continue;
      // the way out (towards the map centre) must be clear for ~10 m
      const z2 = z - sg * 10;
      const ahead = P.query(x - 1.6, Math.min(z, z2), x + 1.6, Math.max(z, z2), []);
      if (ahead.some((c) => c.active && !(c.data && (c.data.vehicle || c.data.rbBody)) && P.bounds(c).maxY > gy + 0.25)) continue;
      cands.push([x, z, Math.hypot(x - B.x, z - B.z)]);
    }
  }
  cands.sort((p, q) => p[2] - q[2]);
  return cands.length ? cands[0] : [B.x + (taken.length ? 6 : -6), B.z - sg * 20, 0];
}
