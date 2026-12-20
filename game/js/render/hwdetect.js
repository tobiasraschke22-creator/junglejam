// PC hardware detection and the start-preset rule table for the "Auto" graphics setting.
// Everything that decides the start preset lives in GPU_TIERS and CAPS below; edit only those two tables.
import { PARAM, params } from '../settings.js';

const ORDER = ['low', 'medium', 'high', 'ultra'];
const lowest = (a, b) => (ORDER.indexOf(a) <= ORDER.indexOf(b) ? a : b);

/** GPU name -> base tier. The first matching rule wins; an unknown or hidden GPU counts as 'medium'. */
export const GPU_TIERS = [
  [/swiftshader|llvmpipe|software|basic render|microsoft basic/i, 'low'],
  [/intel.*\b(hd|uhd) graphics/i, 'low'],
  [/intel.*iris/i, 'medium'],
  [/\b(gt|mx) ?[0-9]{3,4}\b/i, 'low'],                       // old GeForce GT / MX
  [/radeon(\(tm\))? graphics|vega ?([3-9]|1[01])\b/i, 'low'], // Ryzen iGPU, Vega 3..11
  [/rtx ?(20[78]0|30[789]0|40[789]0|50[789]0)|rx ?(6[89]00|7[89]00|90[78]0)|arc b[5-9]|apple m[1-9] (pro|max|ultra)/i, 'ultra'],   // strong cards: Ultra (only if the caps below allow)
  [/rtx|gtx ?(10[6-9]0|16[0-9]0|9[78]0)|rx ?[5-9][0-9]{3}|radeon pro|arc a[5-9]|apple m[0-9]/i, 'high'],
  [/geforce|gtx|radeon|rx ?[0-9]{3}\b|vega|arc|apple/i, 'medium'],
];

/** Caps from the rest of the machine; every matching entry can only lower the tier. test(hw, tier, big) - big = Großschlacht (Bauplan 19 E13). */
export const CAPS = [
  { why: 'Ultra braucht >= 6 Kerne', test: (h) => h.cores <= 5, cap: 'high' },
  { why: 'Ultra braucht >= 8 GB RAM', test: (h) => h.mem != null && h.mem < 8, cap: 'high' },
  { why: 'Bildschirm > 8,5 MPixel bei Ultra', test: (h, tier) => h.pixels > 8.5e6 && tier === 'ultra', cap: 'high' },
  { why: 'Android-Tablet (Mobil-GPU) nie Ultra/Hoch', test: (h) => h.android, cap: 'medium' },
  { why: 'Großschlacht (über 64 Akteure) auf dem Tablet: Niedrig', test: (h, tier, big) => big && h.android, cap: 'low' },
  { why: 'Großschlacht (über 64 Akteure) mit < 8 Kernen: höchstens Hoch', test: (h, tier, big) => big && h.cores < 8, cap: 'high' },
  { why: 'Kerne <= 2', test: (h) => h.cores <= 2, cap: 'low' },
  { why: 'Kerne <= 3', test: (h) => h.cores <= 3, cap: 'medium' },
  { why: 'RAM <= 2 GB', test: (h) => h.mem != null && h.mem <= 2, cap: 'low' },
  { why: 'RAM <= 4 GB', test: (h) => h.mem != null && h.mem <= 4, cap: 'medium' },
  { why: 'Bildschirm > 4 MPixel bei Mittelklasse-GPU', test: (h, tier) => h.pixels > 4e6 && tier === 'medium', cap: 'low' },
  { why: 'Bildschirm > 8,5 MPixel', test: (h) => h.pixels > 8.5e6, cap: 'medium' },
];

function gpuName() {
  let name = '';
  try {
    const c = document.createElement('canvas');
    const g = c.getContext('webgl') || c.getContext('experimental-webgl');
    if (g) {
      const e = g.getExtension('WEBGL_debug_renderer_info');
      name = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER) || '');
      g.getExtension('WEBGL_lose_context')?.loseContext(); // free the throw-away context
    }
  } catch (e) { /* GPU name stays unknown */ }
  return name;
}

export function detectHardware() {
  const dpr = window.devicePixelRatio || 1;
  const sw = screen.width || window.innerWidth, sh = screen.height || window.innerHeight;
  return {
    cores: navigator.hardwareConcurrency || 4,
    mem: navigator.deviceMemory ?? null, // GB, Chrome only (bucketed, max 8)
    gpu: gpuName() || '?',
    sw, sh, dpr, pixels: sw * sh * dpr * dpr,
    android: !!window.AndroidBridge,
  };
}

/** -> { key, tier, why[], hw, forced }.  ?hw=low|medium|high forces the start preset (test aid). */
export function detectStartPreset(big = false) {
  const hw = detectHardware();
  let tier = 'medium';
  for (const [re, t] of GPU_TIERS) if (re.test(hw.gpu)) { tier = t; break; }
  let key = tier;
  const why = [];
  for (const c of CAPS) if (c.test(hw, tier, big)) { const k = lowest(key, c.cap); if (k !== key) { key = k; why.push(c.why + ' -> ' + c.cap); } }
  let forced = false;
  try {
    const f = params.get(PARAM.hw);
    if (ORDER.includes(f)) { key = f; forced = true; }
  } catch (e) { /* ignore */ }
  return { key, tier, why, hw, forced };
}
