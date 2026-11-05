// Plant shapes of the Gebirge (dry steppe): sun-bleached grass tufts, thorn shrubs, poplars and small broadleaf trees.
// Same card / trunk builders as the jungle plants (plants.js); only colours and proportions differ.
import { card, trunk } from './plants.js';

const TAU = Math.PI * 2;
const UP = [0, 1, 0];
const ONE = [1, 1, 1];

/** Dry grass tuft: two crossed cards in straw colours. */
export function dryTuft(b, x, y, z, rng, scale = 1, tone = ONE) {
  const s = (0.55 + rng() * 0.45) * scale, a0 = rng() * Math.PI, k = 0.85 + rng() * 0.3;
  const t0 = rng() < 0.3 ? [1.9 * k, 1.5 * k, 0.55 * k] : [1.35 * k, 1.5 * k, 0.5 * k];     // golden or olive-green
  const tint = [t0[0] * tone[0], t0[1] * tone[1], t0[2] * tone[2]];                       // times the patch colour (mountain-detail.js tone)
  for (let i = 0; i < 2; i++) {
    const a = a0 + i * 1.35;
    card(b, 'grass', x, y + s * 0.42, z, [Math.cos(a), 0, Math.sin(a)], UP, s * 0.62, s * 0.5, UP, tint, 0.14, 0.7);
  }
}

/** Thorn shrub: three crossed cards + a cap, grey-olive. */
export function thornBush(b, x, y, z, rng, s = 1, tone = ONE) {
  const g = 0.8 + rng() * 0.3, a0 = rng() * Math.PI, tint = [1.3 * g * tone[0], 0.9 * g * tone[1], 0.5 * g * tone[2]];
  for (let i = 0; i < 2; i++) {
    const a = a0 + i * 1.57;
    card(b, 'bush', x, y + s * 0.62, z, [Math.cos(a), 0, Math.sin(a)], UP, s * 0.95, s * 0.68, UP, tint, 0.1, 0.6);
  }
  card(b, 'bush', x, y + s * 0.95, z, [Math.cos(a0), 0, Math.sin(a0)], [-Math.sin(a0), 0, Math.cos(a0)], s * 0.8, s * 0.8, UP, tint, 0.1, 0.9);
  return { r: 0.9 * s, h: 1.3 * s };
}

/** Poplar: slim trunk, tall narrow crown of stacked cards. Returns { r, H, top }. */
export function poplar(b, bb, x, y, z, rng) {
  const H = 11 + rng() * 6, r0 = 0.2 + rng() * 0.08, lean = (rng() - 0.5) * 0.8, la = rng() * TAU;
  const tone = 0.8 + rng() * 0.2;
  trunk(bb, x, y - 0.2, z, H * 0.62, (h) => r0 * (1 - 0.35 * h / H), Math.cos(la) * lean, Math.sin(la) * lean, 6, 4, [tone, tone * 0.95, tone * 0.9]);
  const g = 0.85 + rng() * 0.2, n = 7;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), cy = y + H * (0.34 + 0.6 * t), w = 1.6 * (1 - 0.55 * t * t) + 0.5, th = rng() * Math.PI;
    for (let k = 0; k < 2; k++) {
      const a = th + k * 1.57;
      card(b, 'canopy', x, cy, z, [Math.cos(a), 0, Math.sin(a)], UP, w, 1.35, UP, [g * 1.15, g * 0.82, g * 0.42], 0.45, 0.8);
    }
  }
  return { r: r0 * 1.2, H, top: y + H };
}

/** Small broadleaf tree (mulberry / oak): short bent trunk, rounded crown. */
export function broadTree(b, bb, x, y, z, rng) {
  const H = 5 + rng() * 3.5, r0 = 0.28 + rng() * 0.12, lean = 0.4 + rng() * 1.2, la = rng() * TAU;
  const tone = 0.8 + rng() * 0.25;
  const top = trunk(bb, x, y - 0.2, z, H, (h) => r0 * (1 - 0.45 * h / H) * (1 + 0.5 * Math.max(0, 1 - h / 1.4)), Math.cos(la) * lean, Math.sin(la) * lean, 7, 3.5, [tone, tone * 0.95, tone * 0.88]);
  const g = 0.8 + rng() * 0.25, n = 11;
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU, rr = Math.sqrt(rng()) * 2.6, th = rng() * TAU, tilt = (rng() - 0.35) * 0.8, ct = Math.cos(tilt);
    const px = top[0] + Math.cos(a) * rr, pz = top[2] + Math.sin(a) * rr, py = top[1] - 0.8 + rng() * 2.2 - rr * 0.25;
    const sz = 1.5 + rng() * 1.3, nn = [px - top[0], py - top[1] + 1.5, pz - top[2]], il = 1 / Math.hypot(...nn);
    card(b, 'canopy', px, py, pz, [Math.cos(th), 0, Math.sin(th)], [-Math.sin(th) * ct, Math.sin(tilt), Math.cos(th) * ct], sz, sz, [nn[0] * il, nn[1] * il, nn[2] * il], [g * 1.2, g * 0.88, g * 0.45], 0.5, 0.85);
  }
  return { r: r0 * 1.15, H, top: top[1] };
}
