// Richer per-pixel recipes for wood, stone and concrete (medium/high only; low keeps the cheaper originals in textures.js).
// Same size (256 px) and same tiling as before, so the GPU cost is identical - only the CPU paint at load time is a bit longer.
import { fbm, clamp01, mix, hash2, TAU } from './noise.js';

const NPLANK = 4;

/** Weathered boards: 4 planks per tile (own tone + grain phase), butt joints, knots with bent grain, checks, silvering. */
export function woodRich(u, v, o, k = 0) {
  const id = Math.min(NPLANK - 1, Math.floor(v * NPLANK)), pv = v * NPLANK - id;               // plank index + position inside it
  const h1 = hash2(id, k, 3), h2 = hash2(id, k, 5), h3 = hash2(id, k, 7);
  // knot (about half of the planks), grain bends around it
  let kn = 0, bend = 0;
  if (h1 > 0.45) {
    const ku = 0.15 + h2 * 0.7, kv = 0.3 + h3 * 0.4, du = (u - ku) * 3.2, dv = pv - kv, dd = Math.sqrt(du * du + dv * dv * 1.4);
    kn = Math.max(0, 1 - dd / 0.34); bend = kn * kn * (dv > 0 ? 1 : -1) * 0.5;
  }
  const warp = fbm(u, v, 2, 6, 3, 11 + k) + bend;
  const ring = 0.5 + 0.5 * Math.sin((v * 9 + warp * 1.7 + h2 * 5) * TAU);
  const fine = fbm(u, v, 4, 90, 3, 23 + k), broad = fbm(u, v, 2, 14, 2, 5 + k);
  let t = clamp01(0.3 + ring * 0.2 + (fine - 0.5) * 0.6 + (broad - 0.5) * 0.45 + (h1 - 0.5) * 0.16);
  const check = Math.abs(fbm(u, v, 3, 70, 2, 41 + k) - 0.5) < 0.01 ? 0.72 : 1;                // drying cracks along the grain
  t *= check * (1 - kn * kn * 0.55);
  let r = mix(92, 206, t), g = mix(62, 152, t), b = mix(38, 98, t);
  const sv = clamp01((fbm(u, v, 3, 5, 3, 61 + k) - 0.5) * 3.2) * 0.65;                          // sun-bleached silver patches
  const l = (r * 0.3 + g * 0.59 + b * 0.11) * 0.96;
  r = mix(r, l * 1.02, sv); g = mix(g, l, sv); b = mix(b, l * 0.94, sv);
  const gap = Math.min(pv, 1 - pv) < 0.045 ? 0.42 : 1;                                          // dark gap between boards
  const bu = (u + h2) % 1, butt = bu < 0.012 ? 0.5 : 1;                                         // staggered end joint
  const nail = Math.abs(((u * 4 + h3) % 1) - 0.5) < 0.012 && Math.abs(pv - 0.5) < 0.25 && pv > 0.2 ? 0.4 : 1;
  const f = gap * butt * nail;
  o[0] = r * f; o[1] = g * f; o[2] = b * f;
}

/** Sandstone blocks: strata, pits, lichen, moss in the damp lows, flaked spots. */
export function stoneRich(u, v, o) {
  const n1 = fbm(u, v, 4, 4, 5, 31), n2 = fbm(u, v, 16, 16, 3, 37), crack = Math.abs(fbm(u, v, 5, 5, 3, 41) - 0.5) * 2;
  const strata = 0.5 + 0.5 * Math.sin((v * 6 + fbm(u, v, 2, 3, 3, 71) * 2.2) * TAU);
  const pit = clamp01((fbm(u, v, 36, 36, 2, 73) - 0.68) * 8);
  let t = 0.5 + (n1 - 0.5) * 0.7 + (n2 - 0.5) * 0.3 + (strata - 0.5) * 0.14 - pit * 0.22;
  if (crack < 0.07) t *= 0.55 + crack * 6;
  let r = mix(86, 182, clamp01(t)), g = r * 0.985, b = r * 0.9;
  const flake = clamp01((fbm(u, v, 8, 8, 3, 77) - 0.66) * 7);                                    // flaked-off skin: lighter, warmer
  r += flake * 26; g += flake * 18; b += flake * 6;
  const lich = clamp01((fbm(u, v, 7, 7, 3, 181) - 0.62) * 6) * clamp01(n2 * 1.4);                // yellow-grey crust lichen
  r = mix(r, 168, lich * 0.55); g = mix(g, 160, lich * 0.55); b = mix(b, 92, lich * 0.55);
  const moss = clamp01((fbm(u, v, 3, 3, 4, 53) - 0.5) * 5) * clamp01(0.55 + n2 * 0.7);
  r = mix(r, 52, moss * 0.85); g = mix(g, 90, moss * 0.85); b = mix(b, 32, moss * 0.85);
  o[0] = r; o[1] = g; o[2] = b;
}

/** Board-formed concrete: faint form lines, water stains, spalled patches with rust, oil blots, aggregate speckle. */
export function concreteRich(u, v, o) {
  const n1 = fbm(u, v, 4, 4, 5, 131), n2 = fbm(u, v, 24, 24, 3, 137), pit = clamp01((fbm(u, v, 40, 40, 2, 139) - 0.72) * 9);
  const stain = clamp01((fbm(u, v, 3, 6, 4, 141) - 0.5) * 3), agg = fbm(u, v, 110, 110, 1, 143);
  const streak = clamp01((fbm(u, v, 18, 1.5, 3, 147) - 0.55) * 3);
  const crack = Math.abs(fbm(u, v, 5, 5, 3, 151) - 0.5) < 0.006 ? 0.72 : 1;
  const board = Math.abs(((v * 6) % 1) - 0.5) > 0.47 ? 0.9 : 1;                                   // form-board seams
  let t = 0.62 + (n1 - 0.5) * 0.5 + (n2 - 0.5) * 0.2 + (agg - 0.5) * 0.16 - pit * 0.25 - stain * 0.12 - streak * 0.1;
  t = clamp01(t) * crack * board;
  let r = mix(96, 176, t) * (1 - stain * 0.05), g = mix(98, 176, t), b = mix(92, 168, t) * (1 - stain * 0.08);
  const sp = clamp01((fbm(u, v, 4, 4, 4, 171) - 0.7) * 14);                                       // spalled: coarse aggregate shows
  if (sp > 0) { const a = hash2(Math.floor(u * 96), Math.floor(v * 96), 9); r = mix(r, 70 + a * 90, sp * 0.8); g = mix(g, 66 + a * 84, sp * 0.8); b = mix(b, 60 + a * 76, sp * 0.8); }
  const rust = clamp01((fbm(u, v, 6, 6, 3, 173) - 0.74) * 10);                                    // exposed rebar rust
  r += rust * 46; g -= rust * 8; b -= rust * 28;
  const oil = clamp01((fbm(u, v, 2, 2, 3, 175) - 0.66) * 6);
  r *= 1 - oil * 0.28; g *= 1 - oil * 0.28; b *= 1 - oil * 0.25;
  const e = Math.min(u, 1 - u, v, 1 - v), hx = (u * 4) % 1 - 0.5, hy = (v * 4) % 1 - 0.5;
  const f = (e < 0.012 ? 0.7 : 1) * (hx * hx + hy * hy < 0.0009 ? 0.6 : 1);
  o[0] = r * f; o[1] = g * f; o[2] = b * f;
}
