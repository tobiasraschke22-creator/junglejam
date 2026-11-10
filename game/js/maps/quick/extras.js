// Schnell-Karte structures: a stepped stone dais around the centre flag, four stone pillars as cover and an invisible ring wall at the cliffs.
import { ExtraKit } from '../../world/extras-kit.js';
import { buildWear } from './wear.js';

export function buildExtras(ctx, mats) {
  const k = new ExtraKit(ctx, mats);
  const y = k.h(0, 0), shade = [0.82, 0.82, 0.78];
  k.box('stone', 0, y + 0.1, 0, 4.2, 0.3, 4.2, 0, { tint: shade });          // lower step 0.4 m above the paving
  k.box('stone', 0, y + 0.3, 0, 2.6, 0.45, 2.6, 0, { tint: [0.9, 0.9, 0.86] }); // upper step: 0.75 m above (step of 0.35)
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const px = sx * 13, pz = sz * 13, gy = k.h(px, pz);
    k.box('stone', px, gy + 0.25, pz, 1.1, 0.4, 1.1, 0.4, { tint: shade });   // plinth
    k.cyl('stone', px, gy, pz, gy + 3.8, 0.65, { tint: [0.95, 0.95, 0.9], r1: 0.55, vrep: 3 });
    k.box('stone', px, gy + 3.9, pz, 0.9, 0.18, 0.9, 0.4, { tint: shade });
  }
  // invisible ring wall at the foot of the cliffs: the capsule physics would creep up any slope below ~6 m/m
  const N = 48, R = 47.6;
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) / N) * Math.PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R;
    k.wall(x, k.h(x, z) + 12, z, Math.PI * R / N + 0.2, 20, 0.5, Math.atan2(-Math.cos(a), -Math.sin(a)));
  }
  buildWear(k);
  return k.finish();
}
