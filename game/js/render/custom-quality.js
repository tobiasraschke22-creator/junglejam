// "Eigene" graphics setting: five individual controls on top of the presets (options menu, Grafik).
// Shadows on/off, view distance, vegetation density, resolution, post-processing. A custom setting is fixed (no auto
// adaptation). The art tier (quality.key, which many systems read) is the preset the player started from.
import { QUALITY } from '../config.js';

export const VIEW = { short: 110, normal: 160, far: 230 };      // metres; equals the low / medium / high presets
export const VEG = { few: 0.35, normal: 0.65, many: 1.0 };      // vegetation density; equals the presets
export const RES = [50, 70, 85, 100];                           // % of the full pixel ratio

const pick = (v, table, def) => (v in table ? v : def);
const BASES = ['low', 'medium', 'high'];   // presets a custom setting can start from

/** Controls shown for a preset (the preset's own values). */
export function presetValues(key) {
  const q = QUALITY[key] || QUALITY.medium;
  const k = BASES.includes(key) ? key : key === 'ultra' ? 'high' : 'medium';   // Ultra shows as High (its extras are not single controls)
  const nearest = (obj, v) => Object.keys(obj).reduce((a, b) => (Math.abs(obj[b] - v) < Math.abs(obj[a] - v) ? b : a));
  const full = Math.min(window.devicePixelRatio || 1, 1.25);
  const pct = Math.min(1, q.pixelRatio / full) * 100;
  return {
    base: k, shadows: q.shadows, view: nearest(VIEW, q.viewDist), veg: nearest(VEG, q.vegetation),
    res: RES.reduce((a, b) => (Math.abs(b - pct) < Math.abs(a - pct) ? b : a)), post: q.postfx,
  };
}

/** Old saves and URLs may carry nothing or garbage: every field gets a valid value. */
export function normalizeGfx(g) {
  const d = presetValues('medium');
  g = g && typeof g === 'object' ? g : {};
  return {
    base: BASES.includes(g.base) ? g.base : d.base,
    shadows: typeof g.shadows === 'boolean' ? g.shadows : d.shadows,
    view: pick(g.view, VIEW, d.view),
    veg: pick(g.veg, VEG, d.veg),
    res: RES.includes(g.res) ? g.res : d.res,
    post: typeof g.post === 'boolean' ? g.post : d.post,
  };
}

/** The quality object (same shape as pickQuality's presets) for a custom setting. */
export function customQuality(gfx) {
  const g = normalizeGfx(gfx), key = g.base, P = QUALITY[key];
  const grass = P.grassBlades ? Math.max(4000, Math.round(P.grassBlades * VEG[g.veg] / P.vegetation)) : 0; // grass follows "Pflanzen"
  return {
    key, auto: false, custom: true, ...P,
    shadows: g.shadows, viewDist: VIEW[g.view], vegetation: VEG[g.veg], grassBlades: grass, postfx: g.post,
    pixelRatio: Math.max(0.5, g.res / 100 * Math.min(window.devicePixelRatio || 1, 1.25)),
  };
}
