// Pure geometry helpers for map data (no state): river centre line and distance to lane polylines.

/** River centre line x(z) of a river definition { baseX, amp, period }. */
export function riverXOf(river, z) { return river.xAt ? river.xAt(z) : river.baseX + river.amp * Math.sin(z / river.period); }

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  const qx = ax + dx * t - px, qz = az + dz * t - pz;
  return Math.sqrt(qx * qx + qz * qz);
}

/** Distance from (x,z) to the nearest segment of a list of polylines [[x,z], ...]. */
export function pathDistIn(paths, x, z) {
  let best = Infinity;
  for (const p of paths) {
    for (let i = 0; i < p.length - 1; i++) {
      const d = segDist(x, z, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]);
      if (d < best) best = d;
    }
  }
  return best;
}
