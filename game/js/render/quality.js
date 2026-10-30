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
  const baseMax = Math.min(window.devicePixelRatio || 1, quality.pixelRatio);
  const minRatio = Math.max(0.5, baseMax * 0.5);
  let ratio = renderer.getPixelRatio();
  let acc = 0, frames = 0;
  return {
    get ratio() { return ratio; },
    update(dt) {
      const maxRatio = Math.max(minRatio, baseMax * (quality.govScale ?? 1)); // the performance governor lowers the ceiling
      if (!quality.auto) return;
      acc += dt; frames++;
      if (acc < 2) return;
      const fps = frames / acc;
      acc = 0; frames = 0;
      let next = Math.min(ratio, maxRatio);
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
    ratio: Math.min(window.devicePixelRatio || 1, q.pixelRatio),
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
      renderer.shadowMap.autoUpdate = shadows;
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
      if (!tiles) for (const m of hooks.vegGroup?.children || []) m.visible = true;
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
        if (perf.fps < 28) { low++; high = 0; } else if (perf.fps > 50) { high++; low = 0; } else { low = 0; high = 0; }
        if (low >= 4) setLevel(perf.level + 1);
        else if (high >= 10 && perf.level > 0) setLevel(perf.level - 1);
      }
      // level 4: hide far vegetation tiles
      if (applied.tiles && hooks.vegGroup) {
        tileT += dt;
        if (tileT > 0.5) {
          tileT = 0;
          const far = q.viewDist * 0.75, cp = ctx.camera.position;
          for (const m of hooks.vegGroup.children) {
            const s = m.geometry.boundingSphere;
            if (!s) continue;
            m.visible = Math.hypot(s.center.x - cp.x, s.center.z - cp.z) - s.radius < far;
          }
        }
      }
    },
    setLevel,
  };
}
