// Small preview square of a camo pattern (reuses the weapon texture canvas).
import { camoTexture } from '../weapons/camo-tex.js';
import { el } from '../ui/options-ui.js';

export function camoSwatch(pat) {
  const s = el('canvas', 'car-sw');
  s.width = s.height = 22;
  try { s.getContext('2d').drawImage(camoTexture(pat).image, 0, 0, 22, 22); } catch (e) { /* preview only */ }
  return s;
}
