// Schnell-Karte wear (ExtraKit, merged into the existing stone mesh, no colliders): moss carpets and cracked slabs on the plaza,
// rubble heaps at the pillar plinths and a fallen column segment. Everything stays off the lanes' centre lines.
import { mulberry32 } from '../../core/noise.js';

const PILLARS = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [a * 13, b * 13]);
const GREY = [0.68, 0.68, 0.64], MOSS = [0.38, 0.62, 0.3];

export function buildWear(k) {
  const rng = mulberry32(5150);
  const on = (x, z) => Math.hypot(x, z) > 7 && Math.hypot(x, z) < 29 && PILLARS.every(([px, pz]) => Math.hypot(x - px, z - pz) > 2.4);
  for (let i = 0, put = 0; i < 160 && put < 30; i++) {                          // moss carpets / cracked slabs (flat, 3-5 cm above the paving)
    const x = (rng() * 2 - 1) * 28, z = (rng() * 2 - 1) * 28;
    if (!on(x, z) || Math.abs(x) < 2.6 || Math.abs(z) < 0.2) continue;
    const moss = rng() < 0.6, hx = 0.5 + rng() * 1.1, hz = 0.5 + rng() * 1.0;
    k.box('stone', x, k.h(x, z) + 0.025, z, hx, 0.025, hz, rng() * 3, { tint: moss ? MOSS : [0.55, 0.55, 0.52], topTint: moss ? [0.45, 0.72, 0.34] : GREY, noCol: true });
    put++;
  }
  for (const [px, pz] of PILLARS) {                                              // rubble at the plinth foot
    for (let i = 0; i < 6; i++) {
      const a = rng() * Math.PI * 2, d = 1.5 + rng() * 0.9, x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d, s = 0.1 + rng() * 0.2;
      k.box('stone', x, k.h(x, z) + s * 0.8, z, s * 1.3, s, s, rng() * 3, { tint: rng() < 0.5 ? GREY : [0.5, 0.5, 0.47], noCol: true });
    }
  }
  const fx = -20, fz = 17.5, fy = k.h(fx, fz);                                   // fallen column segment with a snapped stump
  k.box('stone', fx, fy + 0.33, fz, 1.5, 0.33, 0.33, 0.5, { tint: [0.92, 0.92, 0.88], noCol: true });
  k.box('stone', fx + 2.3, fy + 0.2, fz + 0.9, 0.5, 0.2, 0.45, 1.1, { tint: GREY, noCol: true });
}
