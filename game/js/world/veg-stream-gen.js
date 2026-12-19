// Deterministic tree placement of one forest tile (world/veg-stream.js): jittered grid, the map decides per spot how likely a tree is.
// Result: Float32Array, STRIDE floats per tree = x, y, z, scale, yaw, rank (0..3: far thinning) - the same tile always gives the same trees.
import { mulberry32 } from '../core/noise.js';

export const STRIDE = 6;

/** cfg = { tile, cell, seed, chance(x, z, h, ny) -> 0..1, scale: [min, max] }, heightAt(x, z) from the physics grid. */
export function generateTile(cfg, heightAt, tx, tz) {
  const rnd = mulberry32(Math.imul(tx + 4096, 73856093) ^ Math.imul(tz + 4096, 19349663) ^ cfg.seed);
  const n = Math.max(1, Math.round(cfg.tile / cfg.cell)), cell = cfg.tile / n, x0 = tx * cfg.tile, z0 = tz * cfg.tile;
  const out = new Float32Array(n * n * STRIDE);
  let k = 0;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = x0 + (i + 0.15 + rnd() * 0.7) * cell, z = z0 + (j + 0.15 + rnd() * 0.7) * cell;
      const roll = rnd(), s = cfg.scale[0] + rnd() * (cfg.scale[1] - cfg.scale[0]), yaw = rnd() * 6.2832, rank = Math.floor(rnd() * 4);
      const h = heightAt(x, z);
      const ny = 4 / Math.hypot(heightAt(x - 2, z) - heightAt(x + 2, z), 4, heightAt(x, z - 2) - heightAt(x, z + 2));   // normal.y of the ground (4 m stencil)
      if (roll >= cfg.chance(x, z, h, ny)) continue;
      out[k++] = x; out[k++] = h - 0.2; out[k++] = z; out[k++] = s; out[k++] = yaw; out[k++] = rank;
    }
  }
  return out.slice(0, k);
}
