// Schnell-Karte terrain: soft hills, the central square as a flat pad, and a steep mountain ring that closes the arena.
import { smoothstep } from '../../core/noise.js';
import { SQUARE_R } from './layout.js';

export const QUICK_TERRAIN = {
  hillAmp: 2.6, baseY: 2.0,
  plateaus: [{ x: 0, z: 0, radius: SQUARE_R + 1, height: 2.0, rampRadius: SQUARE_R + 7 }],
  /** Cliff ring at r ~ 49 (24 m, rises within ~1.5 m: the capsule physics climbs anything below ~3.6 m/m, so it has to be a real wall). */
  edge: (x, z, h) => h + smoothstep(48.4, 50, Math.hypot(x, z)) * 24,
};

/** Paved plaza (rock texture) and clear ground: no plants inside the square. */
export const quickSurface = (x, z) => {
  const r = Math.hypot(x, z);
  return r < SQUARE_R + 4 ? { rock: (1 - smoothstep(SQUARE_R - 3, SQUARE_R + 3, r)) * 0.9, dirt: 0 } : null;
};
export const quickNoVeg = (x, z) => { const r = Math.hypot(x, z); return r < SQUARE_R + 1.5 || r > 64; };   // nothing beyond the cliff ring's first trees
