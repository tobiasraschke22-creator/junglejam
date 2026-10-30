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

const MAX_PIXELS = 3.7e6; // total rendered pixels cap (about 1440p at ratio 1)
/** Highest allowed pixel ratio: device ratio, preset ratio (high is capped at 1.25) and the total-pixel budget. */
export function pixelCeiling(quality) {
  const preset = quality.key === 'high' ? Math.min(quality.pixelRatio, 1.25) : quality.pixelRatio;
  return Math.min(window.devicePixelRatio || 1, preset, Math.sqrt(MAX_PIXELS / Math.max(1, window.innerWidth * window.innerHeight)));
}

/** Apply the fill-rate caps before the post-fx targets are created. */
export function initFillRate(ctx) {
  const r = pixelCeiling(ctx.quality);
  if (ctx.renderer.getPixelRatio() > r + 0.01) { ctx.renderer.setPixelRatio(r); ctx.renderer.setSize(window.innerWidth, window.innerHeight); }
  ctx.quality.pixelRatio = Math.min(ctx.quality.pixelRatio, r);
  // The shadow map is re-rendered every 2nd frame (the sun box is texel-snapped, so it barely moves).
  const sun = ctx.render.sun, rr = ctx.render, renderer = ctx.renderer;
  renderer.shadowMap.autoUpdate = false;
  const orig = rr.render;
  let n = 0;
  rr.render = function () {
    renderer.shadowMap.autoUpdate = false;
    if (sun.castShadow && (n++ & 1) === 0) renderer.shadowMap.needsUpdate = true;
    orig.call(rr);
  };
}

/**
 * Dynamic resolution: the 3D view is rendered at a lower pixel ratio when the frame rate drops (the HUD is DOM and
 * stays sharp). Reacts within ~2 s (two 1 s windows below target), recovers slowly. Also caps the total pixel count.
 */
export function createAdaptiveResolution(renderer, quality, isTouch = matchMedia('(pointer: coarse)').matches) {
  const ceiling = () => pixelCeiling(quality);
  const minRatio = () => Math.max(0.5, ceiling() * 0.5);
  let ratio = renderer.getPixelRatio();
  let acc = 0, frames = 0, bad = 0, good = 0;
  const apply = (r) => {
    ratio = r;
    renderer.setPixelRatio(ratio);
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  // first frame: honour the pixel cap (e.g. 1440p / 4K screens)
  if (ratio > ceiling() + 0.01) apply(ceiling());
  window.addEventListener('resize', () => { if (ratio > ceiling() + 0.01) apply(ceiling()); });
  const target = isTouch ? 40 : 50;
  return {
    get ratio() { return ratio; },
    update(dt) {
      acc += dt; frames++;
      if (acc < 1) return;
      const fps = frames / acc;
      acc = 0; frames = 0;
      const maxRatio = Math.max(minRatio(), ceiling() * (quality.govScale ?? 1)); // the governor lowers the ceiling
      if (fps < target) { bad++; good = 0; } else if (fps > 58) { good++; bad = 0; } else { bad = 0; good = 0; }
      let next = Math.min(ratio, maxRatio);
      if (bad >= 2) { next = Math.max(minRatio(), ratio * (fps < target * 0.6 ? 0.78 : 0.88)); bad = 1; }
      else if (good >= 4) { next = Math.min(maxRatio, ratio * 1.06); good = 2; }
      if (Math.abs(next - ratio) > 0.02) apply(next);
    },
  };
}

/**
 * Runtime performance governor. Measures the frame rate (ignores the first 3 s; it is driven from
 * world.update, which does not run while paused) and steps through cheap quality levels:
 *   1 pixel ratio -15 %   2 shadows off   3 grass distance -40 %   4 vegetation tiles -25 % + camera far -20 %
 *   5 rain / dust / haze -50 %   6 rigid-body budget -40 %
 * hooks: { atmo, grass, vegGroup, weather, dust, camera }. Exposes ctx.perf = { fps, level }.
 */
export function createGovernor(ctx, hooks) {
  const q = ctx.quality, renderer = ctx.renderer;
  const MAX = 6;
  const perf = ctx.perf = { fps: 60, level: 0, max: MAX };
  let t = 0, frames = 0, win = 0, low = 0, high = 0, cool = 3, tileT = 0;
  const base = {
    ratio: pixelCeiling(q),
    sunShadow: ctx.render.sun.castShadow,
    grassCount: hooks.grass?.mesh.geometry.instanceCount ?? 0,
    grassR: hooks.grass?.uniforms.uR.value ?? 0,
    rbMax: null,
  };
  const applied = { ratio: 1, shadows: true, grass: false, tiles: false, fx: false, rb: false };

  function apply(level) {
    // 1: resolution
    const scale = level >= 1 ? 0.85 : 1;
    q.govScale = scale;
    if (scale !== applied.ratio) {
      applied.ratio = scale;
      const r = Math.max(0.5, base.ratio * scale);
      if (!q.auto || level >= 1 || renderer.getPixelRatio() > r) {
        renderer.setPixelRatio(r);
        renderer.setSize(window.innerWidth, window.innerHeight); // the post-fx composer follows the pixel ratio
      }
    }
    // 2: shadows (one shader variant switch)
    const shadows = !(level >= 2);
    if (shadows !== applied.shadows) {
      applied.shadows = shadows;
      ctx.render.sun.castShadow = shadows && base.sunShadow;
      // (render wrapper in initFillRate owns shadowMap.autoUpdate / needsUpdate)
    }
    // 3: grass / undergrowth distance
    const grass = level >= 3;
    if (grass !== applied.grass && hooks.grass) {
      applied.grass = grass;
      hooks.grass.uniforms.uR.value = base.grassR * (grass ? 0.6 : 1);
      hooks.grass.mesh.geometry.instanceCount = Math.floor(base.grassCount * (grass ? 0.4 : 1));
    }
    // 4: vegetation tile distance + camera far
    const tiles = level >= 4;
    if (tiles !== applied.tiles) {
      applied.tiles = tiles;
      hooks.atmo?.setViewScale(tiles ? 0.8 : 1);
    }
    // 5: particles
    const fx = level >= 5;
    if (fx !== applied.fx) {
      applied.fx = fx;
      hooks.weather?.setDensity?.(fx ? 0.5 : 1);
      hooks.dust?.scale(fx ? 0.5 : 1);
    }
    // 6: rigid-body budget
    const rb = level >= 6;
    if (ctx.rb && (rb !== applied.rb || (rb && ctx.rb.max > Math.max(30, base.rbMax * 0.6)))) {
      if (base.rbMax === null) base.rbMax = ctx.rb.max;
      applied.rb = rb;
      ctx.rb.max = rb ? Math.max(30, Math.round(base.rbMax * 0.6)) : base.rbMax;
    }
  }

  function setLevel(n) {
    n = Math.max(0, Math.min(MAX, n));
    if (n === perf.level) return;
    perf.level = n;
    apply(n);
    cool = 2.5; low = 0; high = 0; // let the hitch of a variant switch pass before judging again
    console.log('[perf] level', n);
  }

  return {
    update(dt) {
      t += dt;
      if (t < 3) return;
      frames++; win += dt;
      if (win >= 1) {
        perf.fps = frames / win;
        frames = 0; win = 0;
        if (cool > 0) { cool -= 1; return; }
        const lowT = ctx.isTouch ? 28 : 45, highT = ctx.isTouch ? 50 : 57; // phones keep 28, desktop targets 60
        if (perf.fps < lowT) { low++; high = 0; } else if (perf.fps > highT) { high++; low = 0; } else { low = 0; high = 0; }
        if (low >= 4) setLevel(perf.level + 1);
        else if (high >= 10 && perf.level > 0) setLevel(perf.level - 1);
      }
      // level 4: the tile culler (world/cull.js) reads ctx.perf.level and tightens its distance limit
    },
    setLevel,
  };
}
