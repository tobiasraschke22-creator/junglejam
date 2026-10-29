// Picks a graphics preset and adapts the resolution at runtime when the frame rate drops.
import { QUALITY } from '../config.js';

export function pickQuality(setting, isTouch) {
  if (setting && setting !== 'auto' && QUALITY[setting]) return { key: setting, auto: false, ...QUALITY[setting] };
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  let key;
  if (isTouch) key = cores >= 8 && mem >= 6 ? 'medium' : 'low';
  else key = cores >= 6 ? 'high' : 'medium';
  return { key, auto: true, ...QUALITY[key] };
}

/** Lowers / raises the pixel ratio to hold ~45+ fps. Call every frame. */
export function createAdaptiveResolution(renderer, quality) {
  const maxRatio = Math.min(window.devicePixelRatio || 1, quality.pixelRatio);
  const minRatio = Math.max(0.5, maxRatio * 0.5);
  let ratio = renderer.getPixelRatio();
  let acc = 0, frames = 0;
  return {
    get ratio() { return ratio; },
    update(dt) {
      if (!quality.auto) return;
      acc += dt; frames++;
      if (acc < 2) return;
      const fps = frames / acc;
      acc = 0; frames = 0;
      let next = ratio;
      if (fps < 40) next = Math.max(minRatio, ratio * 0.85);
      else if (fps > 57) next = Math.min(maxRatio, ratio * 1.08);
      if (Math.abs(next - ratio) > 0.02) {
        ratio = next;
        renderer.setPixelRatio(ratio);
        renderer.setSize(window.innerWidth, window.innerHeight);
      }
    },
  };
}
