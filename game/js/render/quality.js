import {tabletProfile, battleTablet} from './tablet-profile.js';
// Picks the graphics preset (manual = fixed, auto = hardware detection) and holds the quality levels the
// auto controller (autoquality.js) steps through at runtime. Manual presets never adapt.
import { QUALITY } from '../config.js';
import { detectStartPreset } from './hwdetect.js';
import { createAutoQuality } from './autoquality.js';
import { customQuality } from './custom-quality.js';

/** Preset object for a preset name. Ultra keeps key 'high' (the art tier many modules branch on) and carries q.ultra / q.name / q.lvl. */
const preset = (name) => ({ key: name === 'ultra' ? 'high' : name, name, ...QUALITY[name] });

/** setting: 'auto' | 'low' | 'medium' | 'high' | 'ultra' | 'custom' (then `gfx` = the individual controls, see custom-quality.js). Unknown values = Auto. */
export function pickQuality(setting, gfx, big = false) {
  if (setting === 'custom') return customQuality(gfx);
  if (setting && setting !== 'auto' && QUALITY[setting]) return { ...preset(setting), auto: false };
  const detect = detectStartPreset(big);
  const mobile = big ? battleTablet(tabletProfile()) : tabletProfile();   // big = Großschlacht (tablet-profile.js bigBattle)
  const q = { ...preset(detect.key), auto: true, detect, mobile };
  if (mobile) {
    q.pixelRatio = 2;
    if (mobile.target === 60) { q.shadows = false; q.grassBlades = 0; q.vegetation = Math.min(q.vegetation,.4); }
  }
  return q;
}

const MAX_PIXELS = window.AndroidBridge ? 1.65e6 : 3.7e6; // total rendered pixels cap (about 1440p at ratio 1); Ultra gets more
/** Highest allowed pixel ratio: device ratio, preset ratio (high is capped at 1.25) and the total-pixel budget. */
export function pixelCeiling(quality) {
  const cap = quality.ultra ? Math.min(quality.pixelRatio, 1.5) :   // Ultra: resolution cap 1.5 (was 1.75; weak cards ran 15 FPS)
     quality.key === 'high' ? Math.min(quality.pixelRatio, 1.25) : quality.pixelRatio;
  return Math.min(window.devicePixelRatio || 1, cap, Math.sqrt((quality.mobile?.pixels ?? (quality.ultra ? 4.2e6 : MAX_PIXELS)) / Math.max(1, window.innerWidth * window.innerHeight)));
}

/** Apply the fill-rate caps before the post-fx targets are created. */
export function initFillRate(ctx) {
  const r = pixelCeiling(ctx.quality);
  if (ctx.renderer.getPixelRatio() > r + 0.01) { ctx.renderer.setPixelRatio(r); ctx.renderer.setSize(window.innerWidth, window.innerHeight); }
  ctx.quality.pixelRatio = Math.min(ctx.quality.pixelRatio, r);
  window.addEventListener('resize', () => { // a bigger window must not exceed the pixel budget
    const m = pixelCeiling(ctx.quality) * (ctx.quality.govScale ?? 1);
    if (ctx.renderer.getPixelRatio() > m + 0.01) { ctx.renderer.setPixelRatio(m); ctx.renderer.setSize(window.innerWidth, window.innerHeight); }
  });
  // The shadow map is re-rendered every 2nd frame (Ultra: every frame; the sun box is texel-snapped, so it barely moves).
  const sun = ctx.render.sun, rr = ctx.render, renderer = ctx.renderer;
  renderer.shadowMap.autoUpdate = false;
  const orig = rr.render;
  let n = 0;
  rr.render = function () {
    renderer.shadowMap.autoUpdate = false;
    if (sun.castShadow && (ctx.quality.ultra || (n++ & 1) === 0)) renderer.shadowMap.needsUpdate = true; // Ultra: every frame
    orig.call(rr);
  };
}

/**
 * Quality levels (0 = preset as chosen). Only the auto controller (autoquality.js) moves between them; with a manual
 * preset the level stays 0. Order of the cuts: pixel ratio, shadows, vegetation, view distance, post-processing.
 *   1 pixel ratio x0.85   2 pixel ratio x0.70   3 shadows off   4 grass distance -40 %
 *   5 vegetation tiles + camera far -20 %, rain / dust / haze -50 %   6 post-processing off
 *   every stage also lowers the rigid-body (debris) budget: 100 / 90 / 80 / 70 / 60 / 50 / 40 % (physics cost falls with it)
 * hooks: { atmo, grass, vegGroup, weather, dust }. Exposes ctx.perf = { fps, level, max, auto }.
 */
export function createGovernor(ctx, hooks) {
  const q = ctx.quality, renderer = ctx.renderer;
  const MAX = 6, RATIO = [1, 0.85, 0.7], RB_SCALE = [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4], BOT_DETAIL = [1, 1, 0.75, 0.75, 0.5, 0.5, 0.5];   // BOT_DETAIL: Nahdetail-Bots der Großschlacht (ai/instancing.js)
  const perf = ctx.perf = { fps: 60, level: 0, max: MAX, auto: null, botDetail: 1 };
  const base = {
    ratio: pixelCeiling(q),
    sunShadow: ctx.render.sun.castShadow,
    composer: ctx.render.composer,
    grassCount: hooks.grass?.mesh.geometry.instanceCount ?? 0,
    grassR: hooks.grass?.uniforms.uR.value ?? 0,
    rbMax: null,
  };
  const applied = { ratio: 1, shadows: true, grass: false, view: false, post: false };

  function apply(level) {
    const scale = RATIO[Math.min(level, 2)];
    q.govScale = scale;
    perf.botDetail = BOT_DETAIL[Math.min(level, MAX)];
    if (scale !== applied.ratio) {
      applied.ratio = scale;
      renderer.setPixelRatio(Math.min(pixelCeiling(q), Math.max(0.5, base.ratio * scale)));
      renderer.setSize(window.innerWidth, window.innerHeight); // the post-fx composer follows the pixel ratio
    }
    const shadows = level < 3; // one shader variant switch
    if (shadows !== applied.shadows) {
      applied.shadows = shadows;
      ctx.render.sun.castShadow = shadows && base.sunShadow; // (render wrapper in initFillRate owns the shadow-map updates)
    }
    const grass = level >= 4;
    if (grass !== applied.grass && hooks.grass) {
      applied.grass = grass;
      hooks.grass.uniforms.uR.value = base.grassR * (grass ? 0.6 : 1);
      hooks.grass.mesh.geometry.instanceCount = Math.floor(base.grassCount * (grass ? 0.4 : 1));
    }
    const view = level >= 5; // world/cull.js reads ctx.perf.level too
    if (view !== applied.view) {
      applied.view = view;
      hooks.atmo?.setViewScale(view ? 0.8 : 1);
      hooks.weather?.setDensity?.(view ? 0.5 : 1);
      hooks.dust?.scale(view ? 0.5 : 1);
    }
    ctx.render.ao && (ctx.render.ao.enabled = level < 1); // Ultra: the occlusion pass is the first thing to go
    const post = level >= 6;
    if (post !== applied.post) {
      applied.post = post;
      ctx.render.composer = post ? null : base.composer; // renderer.js then draws straight to the canvas
    }
    if (ctx.rb) {   // debris budget follows every stage
      if (base.rbMax === null) base.rbMax = ctx.rb.max;
      ctx.rb.max = Math.max(30, Math.round(base.rbMax * RB_SCALE[Math.min(level, MAX)]));
      ctx.rb.trim?.();
    }
  }

  function setLevel(n) {
    n = Math.max(0, Math.min(MAX, n));
    if (n === perf.level) return;
    perf.level = n;
    apply(n);
    console.log('[perf] level', n);
  }

  perf.setLevel = setLevel; // test hook (ctx.perf.setLevel(n))
  const auto = q.auto ? createAutoQuality(ctx, setLevel) : null;
  return {
    update() { auto?.update(); },
    setLevel,
  };
}
