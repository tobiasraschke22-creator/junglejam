// Plant shapes of the Gebirge (dry steppe): sun-bleached grass tufts, thorn shrubs, poplars and small broadleaf trees.
// Same card / trunk builders as the jungle plants (plants.js); only colours and proportions differ.
import { card, trunk } from './plants.js';
import { crown } from './plants-crown.js';

const TAU = Math.PI * 2;
const UP = [0, 1, 0];
const ONE = [1, 1, 1];

/** Dry grass tuft: two crossed cards in straw colours. */
export function dryTuft(b, x, y, z, rng, scale = 1, tone = ONE) {
  const s = (0.55 + rng() * 0.45) * scale, a0 = rng() * Math.PI, k = 0.85 + rng() * 0.3;
  const t0 = rng() < 0.3 ? [1.45 * k, 1.2 * k, 0.8 * k] : [1.05 * k, 1.15 * k, 0.75 * k];     // golden or olive-green
  const tint = [t0[0] * tone[0], t0[1] * tone[1], t0[2] * tone[2]];                       // times the patch colour (mountain-detail.js tone)
  for (let i = 0; i < 2; i++) {
    const a = a0 + i * 1.35;
    card(b, 'grass', x, y + s * 0.42, z, [Math.cos(a), 0, Math.sin(a)], UP, s * 0.62, s * 0.5, UP, tint, 0.14, 0.7);
  }
}

/** Thorn shrub: small rounded crown of leaf bunches on the ground. */
export function thornBush(b, x, y, z, rng, s = 1, tone = ONE) {
  const g = 0.85 + rng() * 0.3, wide = 0.75 + rng() * 0.3;
  crown(b, 'bush', x, y + s * 0.42, z, s * wide, s * 0.72, rng, { n: 9, size: s * 0.6, tint: [1.12 * g * tone[0], 0.95 * g * tone[1], 0.75 * g * tone[2]], sway: 0.1, flat: 0.7, dark: 0.45 });
  return { r: 0.9 * s, h: 1.3 * s };
}

/** Poplar: slim trunk up into a tall narrow crown. Returns { r, H, top }. */
export function poplar(b, bb, x, y, z, rng) {
  const H = 11 + rng() * 6, r0 = 0.2 + rng() * 0.08, lean = (rng() - 0.5) * 0.8, la = rng() * TAU, dx = Math.cos(la) * lean, dz = Math.sin(la) * lean;
  const tone = 0.95 + rng() * 0.2, g = 0.9 + rng() * 0.2, tint = [g * 0.8, g * 0.82, g * 0.74];
  trunk(bb, x, y - 0.2, z, H * 0.8, (h) => r0 * (1 - 0.7 * h / (H * 0.8)), dx, dz, 6, 4, [tone, tone * 0.97, tone * 0.92]);
  crown(b, 'spray', x + dx * 0.3, y + H * 0.42, z + dz * 0.3, 1.7, H * 0.25, rng, { n: 15, size: 1.5, tint, sway: 0.35, flat: 0.1, dark: 0.45 });
  crown(b, 'spray', x + dx, y + H * 0.74, z + dz, 1.3, H * 0.25, rng, { n: 13, size: 1.3, tint: tint.map((v) => v * 1.06), sway: 0.5, flat: 0.1, dark: 0.6 });
  return { r: r0 * 1.2, H, top: y + H };
}

/** Broadleaf tree (oak / mulberry): short bent trunk, three limbs, crown of one big and two smaller leaf masses. */
export function broadTree(b, bb, x, y, z, rng) {
  const H = 5 + rng() * 3.5, r0 = 0.28 + rng() * 0.12, lean = 0.3 + rng() * 0.8, la = rng() * TAU;
  const tone = 0.9 + rng() * 0.25, bark = [tone, tone * 0.95, tone * 0.88];
  const top = trunk(bb, x, y - 0.2, z, H * 0.86, (h) => r0 * (1 - 0.8 * h / H) * (1 + 0.5 * Math.max(0, 1 - h / 1.4)), Math.cos(la) * lean, Math.sin(la) * lean, 7, 3.5, bark);
  const g = 0.88 + rng() * 0.24, w = rng() < 0.5 ? 0 : 0.12, tint = [g * (1 + w), g, g * (0.86 - w)], R = 2.5 + rng() * 0.7;
  crown(b, 'canopy', top[0], top[1] + 0.5, top[2], R, R * 0.86, rng, { n: 20, size: 1.45, tint, sway: 0.4, flat: 0.3, dark: 0.42 });
  for (let i = 0; i < 2; i++) {                                                   // side masses, each on its own limb
    const a = la + 1.2 + i * 2.7 + rng() * 0.7, d = R * 0.85, hx = x + Math.cos(a) * d, hz = z + Math.sin(a) * d, hy = top[1] - 0.6 + rng() * 0.6, q = H * 0.5;
    trunk(bb, x + (top[0] - x) * 0.35, y + q, z + (top[2] - z) * 0.35, hy - y - q, (h) => r0 * 0.42 * (1 - 0.12 * h), hx - x, hz - z, 4, 1.6, bark);
    crown(b, 'canopy', hx, hy + 0.2, hz, R * 0.62, R * 0.52, rng, { n: 9, size: 1.15, tint: tint.map((v) => v * (0.93 + i * 0.1)), sway: 0.4, flat: 0.3, dark: 0.45 });
  }
  return { r: r0 * 1.15, H, top: top[1] };
}
