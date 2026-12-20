// Deterministic plant placement of one forest tile (world/veg-stream.js): jittered grid, the map decides per spot what grows there.
// Result: Float32Array, STRIDE floats per plant = x, y, z, scale, yaw, rank (0..3: far thinning), kind (index into cfg.kinds), tint (0..1)
// - the same tile always gives the same plants. Maps either give chance(x, z, h, ny) -> 0..1 (one kind, E4) or pick(x, z, h, ny, roll, out)
// which sets out.kind (-1 = none), out.tint and out.scale (E6, several kinds: trees, shrubs, reeds).
import { mulberry32 } from '../core/noise.js';

export const STRIDE = 8;
const _p = { kind: -1, tint: 0, scale: 1 };

/** cfg = { tile, cell, seed, chance | pick, scale: [min, max], kinds? }, heightAt(x, z) from the physics grid. */
export function generateTile(cfg, heightAt, tx, tz) {
  const rnd = mulberry32(Math.imul(tx + 4096, 73856093) ^ Math.imul(tz + 4096, 19349663) ^ cfg.seed);
  const n = Math.max(1, Math.round(cfg.tile / cfg.cell)), cell = cfg.tile / n, x0 = tx * cfg.tile, z0 = tz * cfg.tile;
  const out = new Float32Array(n * n * STRIDE);
  let k = 0;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = x0 + (i + 0.15 + rnd() * 0.7) * cell, z = z0 + (j + 0.15 + rnd() * 0.7) * cell;
      const roll = rnd(), r1 = rnd(), yaw = rnd() * 6.2832, rank = Math.floor(rnd() * 4);
      const h = heightAt(x, z);
      const ny = 4 / Math.hypot(heightAt(x - 2, z) - heightAt(x + 2, z), 4, heightAt(x, z - 2) - heightAt(x, z + 2));   // normal.y of the ground (4 m stencil)
      let kind = 0, tint = 0, mul = 1;
      if (cfg.pick) {
        cfg.pick(x, z, h, ny, roll, _p);
        if (_p.kind < 0) continue;
        kind = _p.kind; tint = _p.tint; mul = _p.scale;
      } else if (roll >= cfg.chance(x, z, h, ny)) continue;
      const sc = cfg.kinds ? cfg.kinds[kind].scale : cfg.scale;
      out[k++] = x; out[k++] = h - (cfg.kinds ? cfg.kinds[kind].sink : 0.2); out[k++] = z; out[k++] = (sc[0] + r1 * (sc[1] - sc[0])) * mul; out[k++] = yaw; out[k++] = rank; out[k++] = kind; out[k++] = tint;
    }
  }
  return out.slice(0, k);
}

/**
 * Ground cover layer (Bauplan 19 E13): a finer jittered grid (cfg.cover.cell, e.g. 3.4 m) over the same tile; cfg.cover.pick(x, z, h, ny, roll, out)
 * has the same contract as pick() (kinds with cover: true). The slope uses a 2-sample stencil (cheap: thousands of candidates per tile).
 */
export function generateCover(cfg, heightAt, tx, tz) {
  const cv = cfg.cover, rnd = mulberry32(Math.imul(tx + 977, 83492791) ^ Math.imul(tz + 1213, 2654435761) ^ (cfg.seed + 0x5bd1));
  const n = Math.max(1, Math.round(cfg.tile / cv.cell)), cell = cfg.tile / n, x0 = tx * cfg.tile, z0 = tz * cfg.tile;
  const out = new Float32Array(n * n * STRIDE);
  let k = 0;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = x0 + (i + 0.1 + rnd() * 0.8) * cell, z = z0 + (j + 0.1 + rnd() * 0.8) * cell;
      const roll = rnd(), r1 = rnd(), yaw = rnd() * 6.2832;
      const h = heightAt(x, z), dx = heightAt(x + 2, z) - h, dz = heightAt(x, z + 2) - h, ny = 1 / Math.hypot(dx / 2, 1, dz / 2);
      cv.pick(x, z, h, ny, roll, _p);
      if (_p.kind < 0) continue;
      const sc = cfg.kinds[_p.kind].scale;
      out[k++] = x; out[k++] = h - cfg.kinds[_p.kind].sink; out[k++] = z; out[k++] = (sc[0] + r1 * (sc[1] - sc[0])) * _p.scale; out[k++] = yaw; out[k++] = Math.floor(((yaw * 5.77) % 1) * 4); out[k++] = _p.kind; out[k++] = _p.tint;
    }
  }
  return out.slice(0, k);
}
