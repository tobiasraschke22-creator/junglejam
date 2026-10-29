// Bot sight helper: dense foliage blobs on a coarse grid and a fast segment query.
const CELL = 4;

export function createFoliageQuery(blobs, groundAt) {
  const grid = new Map();
  for (const b of blobs) {
    b.y ??= groundAt(b.x, b.z);
    const x0 = Math.floor((b.x - b.r) / CELL), x1 = Math.floor((b.x + b.r) / CELL);
    const z0 = Math.floor((b.z - b.r) / CELL), z1 = Math.floor((b.z + b.r) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const k = i + ',' + j;
      (grid.get(k) || grid.set(k, []).get(k)).push(b);
    }
  }

  /**
   * Density 0..1 of foliage that the segment a -> b (Vector3-like {x,y,z}) passes through.
   * Each blob is treated as a vertical capsule/ellipsoid: radius r, from ground y to y + h.
   */
  function foliageBetween(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.01) return 0;
    const steps = Math.min(80, Math.max(2, Math.ceil(len / 0.8)));
    const step = len / steps;
    let inside = 0;
    for (let s = 1; s < steps; s++) { // endpoints excluded: a bot standing in a bush still sees out
      const t = s / steps, x = a.x + dx * t, y = a.y + dy * t, z = a.z + dz * t;
      const list = grid.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL));
      if (!list) continue;
      for (const f of list) {
        const rel = y - f.y;
        if (rel < -0.2 || rel > f.h) continue;
        const ddx = x - f.x, ddz = z - f.z;
        // blobs are thicker in the lower part
        const rr = f.r * (1 - 0.35 * Math.max(0, rel) / f.h);
        if (ddx * ddx + ddz * ddz < rr * rr) { inside += step; break; }
      }
    }
    return 1 - Math.exp(-inside * 0.75);
  }
  return foliageBetween;
}
