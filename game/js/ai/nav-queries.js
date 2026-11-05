// Grid queries (blocked cells, nearest free node, highest ground, straight terrain walks); mixed into NavGrid (nav-grid.js).
import { MAP } from '../config.js';
import { K } from './nav-base.js';

export const queries = {
  // ---------------------------------------------------------- queries
  /** Is there no terrain-level surface in this cell? */
  isBlockedAt(x, z) {
    if (x < -this.half || x > this.half || z < -this.half || z > this.half) return true;
    const c = this.cellZ(z) * this.n + this.cellX(x);
    for (let k = 0; k < this.sn[c]; k++) if (this.sg[c * K + k]) return false;
    return true;
  },

  /** Dry terrain ground at least `margin` m inside the map edge (free goals of ai/goals-free.js never use anything else). */
  isSafeAt(x, z, margin = 3) {
    if (x < -this.half + margin || x > this.half - margin || z < -this.half + margin || z > this.half - margin) return false;
    return !this.isBlockedAt(x, z) && this.ph.heightAt(x, z) >= MAP.waterLevel - 0.2;
  },

  /**
   * Nearest node to (x,z). y undefined: terrain nodes only; else the layer closest to y (within 1.6 m).
   * Writes {x,z,y,node} into out. Returns false if none within maxR cells.
   */
  nearestFree(x, z, out, maxR = 6, y, needReach = false) {
    const n = this.n, cx = this.cellX(x), cz = this.cellZ(z);
    let best = Infinity, found = false;
    for (let r = 0; r <= maxR; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const ix = cx + dx, iz = cz + dz;
          if (ix < 0 || iz < 0 || ix >= n || iz >= n) continue;
          const c = iz * n + ix;
          for (let k = 0; k < this.sn[c]; k++) {
            const nd = c * K + k;
            if (needReach && !this.reach[nd]) continue;
            let pen = 0;
            if (y === undefined) { if (!this.sg[nd]) continue; }
            else { const dy = Math.abs(this.sh[nd] - y); if (dy > 1.6) continue; pen = dy * dy * 4; }
            const d = (this.sx[nd] - x) ** 2 + (this.sz[nd] - z) ** 2 + pen;
            if (d < best) { best = d; out.x = this.sx[nd]; out.z = this.sz[nd]; out.y = this.sh[nd]; out.node = nd; found = true; }
          }
        }
      }
      if (found) return true;
    }
    return false;
  },

  /** Highest ground-reachable surface within r metres of (x,z) -> out {x,z,y}. */
  highestNear(x, z, r, out) {
    const n = this.n;
    let best = -1e9;
    const x0 = this.cellX(x - r), x1 = this.cellX(x + r), z0 = this.cellZ(z - r), z1 = this.cellZ(z + r);
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
      const c = iz * n + ix;
      for (let k = 0; k < this.sn[c]; k++) {
        const nd = c * K + k;
        if (!this.reach[nd] || this.sh[nd] <= best) continue;
        if (Math.hypot(this.sx[nd] - x, this.sz[nd] - z) > r) continue;
        best = this.sh[nd]; out.x = this.sx[nd]; out.z = this.sz[nd]; out.y = best;
      }
    }
    return best > -1e8;
  },

  /** Straight walk on terrain-level cells only (used for string pulling). */
  walkable(x0, z0, x1, z1) {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) return !this.isBlockedAt(x0, z0);
    const ux = dx / len, uz = dz / len, px = -uz * 0.5, pz = ux * 0.5;
    const steps = Math.ceil(len / 0.8);
    for (let s = 0; s <= steps; s++) {
      const t = Math.min(len, s * 0.8);
      const x = x0 + ux * t, z = z0 + uz * t;
      if (this.isBlockedAt(x, z) || this.isBlockedAt(x + px, z + pz) || this.isBlockedAt(x - px, z - pz)) return false;
      if (s > 0) {
        const hPrev = this.gh[this.cellZ(z - uz * 0.8) * this.n + this.cellX(x - ux * 0.8)];
        const hNow = this.gh[this.cellZ(z) * this.n + this.cellX(x)];
        if (Math.abs(hNow - hPrev) > 1.1) return false;
      }
    }
    return true;
  },
};
