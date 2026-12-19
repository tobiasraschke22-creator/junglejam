// Height grid with a spacing other than 1 m (MAP.gridStep, 3-km maps of Bauplan 19 E3). Physics installs these two methods on the
// instance only when grid.step !== 1, so every 1-m map keeps the original code path (bit-identical heightAt).

/** Bilinear height from a grid with `step` metres between samples. */
export function heightAtStep(x, z) {
  const g = this.grid, inv = g.inv || (g.inv = 1 / g.step), m = g.n - 1;
  let fx = (x + g.half) * inv, fz = (z + g.half) * inv;
  if (fx < 0) fx = 0; else if (fx > m) fx = m;
  if (fz < 0) fz = 0; else if (fz > m) fz = m;
  let ix = Math.floor(fx), iz = Math.floor(fz);
  if (ix >= m) ix = m - 1;
  if (iz >= m) iz = m - 1;
  const tx = fx - ix, tz = fz - iz, n = g.n, d = g.data;
  const a = d[iz * n + ix], b = d[iz * n + ix + 1], c = d[(iz + 1) * n + ix], e = d[(iz + 1) * n + ix + 1];
  return a + (b - a) * tx + (c - a) * tz + (a - b - c + e) * tx * tz;
}

/** Crater like Physics.deformTerrain, on the coarser grid (same bowl + rim profile, same 3 m depth limit). */
export function deformTerrainStep(x, z, radius, depth) {
  const g = this.grid, s = g.step, m = g.n - 1;
  if (!this._base) this._base = g.data.slice();
  const r = radius * 1.25;
  const ix0 = Math.max(0, Math.floor((x - r + g.half) / s)), ix1 = Math.min(m, Math.ceil((x + r + g.half) / s));
  const iz0 = Math.max(0, Math.floor((z - r + g.half) / s)), iz1 = Math.min(m, Math.ceil((z + r + g.half) / s));
  if (ix0 > ix1 || iz0 > iz1) return null;
  for (let iz = iz0; iz <= iz1; iz++) {
    for (let ix = ix0; ix <= ix1; ix++) {
      const d = Math.hypot(ix * s - g.half - x, iz * s - g.half - z) / radius;
      if (d > 1.25) continue;
      let dh;
      if (d < 1) { const k = 1 - d * d; dh = -depth * k * k; }
      else { const k = (d - 1) / 0.25; dh = depth * 0.18 * Math.sin(k * Math.PI); }
      const i = iz * g.n + ix;
      g.data[i] = Math.max(this._base[i] - 3, g.data[i] + dh);
    }
  }
  return { minX: x - r, minZ: z - r, maxX: x + r, maxZ: z + r };
}
