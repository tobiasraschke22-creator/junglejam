// Koralleninsel, Gelände: Sichelinsel (offen nach Westen) um eine Lagune, Leuchtturm-Eiland davor, Sandbank mit dem Frachter in der Mitte.
// Im Spiel wird gewatet, nicht geschwommen: das Riff ringsum liegt überall gleich flach (REEF), die Tiefe draußen ist nur gemalt (world/sea.js).
import { fbm2, smoothstep, lerp } from '../../core/noise.js';

export const SIZE = 480, SEA = -1.2, REEF = -2.55;
export const RING = { x: 10, r: 105, k: 1.1, end: 2.2 };
export const BASES = { A: { x: 25, z: -128, radius: 16, height: 2.8 }, B: { x: 25, z: 128, radius: 16, height: 2.8 } };
export const ISLET = { x: -112, z: 0, r: 27 };
export const BATTERY = { x: 116, z: 0, radius: 15, height: 12.5 };
export const TOWNS = [{ x: -34, z: -100, radius: 21, height: 1.7 }, { x: -34, z: 100, radius: 21, height: 1.7 }];
export const GAP_X = -6;      // Bruchstelle des Frachters: hier kreuzt der Damm

const TIP = { x: RING.x + RING.r * Math.cos(RING.end), z: RING.r * RING.k * Math.sin(RING.end) };
const seg = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };

/** Abstand zur Uferlinie in Metern: positiv an Land, negativ im Wasser. */
export function shore(x, z) {
  const px = x - RING.x, pz = z / RING.k, a = Math.abs(Math.atan2(pz, px)), az = Math.abs(z);
  const d = a <= RING.end ? Math.abs(Math.hypot(px, pz) - RING.r) : Math.hypot(x - TIP.x, az - TIP.z);
  const ring = 34 + 9 * Math.exp(-((a / 0.6) ** 2)) - d;
  const base = 38 - Math.hypot(x - BASES.A.x, az + BASES.A.z);
  const islet = ISLET.r - Math.hypot(x - ISLET.x, z);
  return Math.max(ring, base, islet) + fbm2(x * 0.03, z * 0.03, 2, 91) * 6;
}

const pad = (h, x, z, p) => lerp(h, p.height, 1 - smoothstep(p.radius, p.radius + 13, Math.hypot(x - p.x, z - p.z)));

export function height(x, z) {
  const s = shore(x, z), az = Math.abs(z), a = Math.abs(Math.atan2(z / RING.k, x - RING.x));
  let h = REEF + (SEA - REEF) * smoothstep(-16, 0, s) + 1.7 * smoothstep(-2, 15, s);
  const ridge = 11 * Math.exp(-((a / 0.62) ** 2)) * (x > 40 ? 1 : 0);
  h += smoothstep(9, 30, s) * (1.6 + ridge + fbm2(x * 0.022, z * 0.022, 3, 17) * 3.4);
  // Sandbank unter dem Frachter, Dämme nach Norden und Süden, Untiefen zum Eiland und zum Oststrand
  const bar = (d, w, y) => { h = Math.max(h, lerp(REEF, y, 1 - smoothstep(w, w + 7, d))); };
  bar(seg(x, z, -36, 0, 36, 0), 8, -0.85);
  bar(seg(x, az, GAP_X, 0, GAP_X, 75), 3.2, -0.88);
  bar(seg(x, az, TIP.x, TIP.z, ISLET.x, 18), 5, -1.95);
  bar(seg(x, z, 36, 0, 80, 0), 4, -1.6);
  for (const p of [BASES.A, BASES.B, BATTERY, ...TOWNS]) h = pad(h, x, z, p);
  return h + (s > -4 ? fbm2(x * 0.13, z * 0.13, 2, 5) * 0.12 : 0);
}

/** Boden: Sand am Wasser, Wiese und Erde im Inneren, Fels nur an steilen Stellen. `bare` = keine Grashalme. */
export function surface(x, z, h) {
  const beach = 1 - smoothstep(0.55, 1.45, h + fbm2(x * 0.09, z * 0.09, 2, 44) * 0.5);
  const fort = 1 - smoothstep(9, 14, Math.hypot(x - BATTERY.x, z - BATTERY.z));
  return { mud: 0, rock: fort * 0.6, dirt: 0, bare: beach };
}
const SAND = [0.60, 0.47, 0.29], WET = [0.40, 0.33, 0.21], REEFC = [0.42, 0.44, 0.30], CORAL = [0.34, 0.19, 0.16], GRASS = [0.13, 0.21, 0.05];
/** Bodenfarbe (FEATURES.groundTint): heller Strand, nasser Saum, Riff mit Korallenflecken; im Inneren nur die Farbe der Halme. */
export function tint(x, z, h, ny, out) {
  const n = fbm2(x * 0.09, z * 0.09, 2, 44), beach = 1 - smoothstep(0.55, 1.45, h + n * 0.5);
  const wet = 1 - smoothstep(-1.3, -0.75, h), deep = 1 - smoothstep(-2.45, -1.7, h), c = smoothstep(0.12, 0.4, fbm2(x * 0.11, z * 0.11, 3, 63)) * deep;
  for (let i = 0; i < 3; i++) out[i] = lerp(GRASS[i], lerp(lerp(lerp(SAND[i] * (1 + n * 0.12), WET[i], wet), REEFC[i], deep), CORAL[i], c), beach);
  out[3] = beach;
}
export const noVeg = (x, z) => height(x, z) < 0.75 || Math.hypot(x - BATTERY.x, z - BATTERY.z) < 17;
