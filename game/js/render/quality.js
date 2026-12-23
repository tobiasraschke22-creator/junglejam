import {tabletProfile, battleTablet} from './tablet-profile.js';
// Picks the graphics preset (manual = fixed, auto = hardware detection) and holds the quality levels the
// auto controller (autoquality.js) steps through at runtime. Manual presets never adapt.
import { QUALITY } from '../config.js';
import { detectStartPreset } from './hwdetect.js';
import { createAutoQuality } from './autoquality.js';
import { customQuality } from './custom-quality.js';
import { PROFILES, RATIOS, solve, validTune } from './tune-core.js';

/** Preset object for a preset name. Ultra keeps key 'high' (the art tier many modules branch on) and carries q.ultra / q.name / q.lvl. */
const preset = (name) => ({ key: name === 'ultra' ? 'high' : name, name, ...QUALITY[name] });

/** setting: 'auto' | 'low' | 'medium' | 'high' | 'ultra' | 'custom' (then `gfx` = the individual controls, see custom-quality.js). Unknown values = Auto. */
export function pickQuality(setting, gfx, big = false, tune = null, profile = 'balanced') {
  if (setting === 'probe') return probeQuality(tune);
  if (setting === 'tuned') { const q = tunedQuality(tune, profile, big); if (q) return q; setting = 'auto'; }   // nothing measured on this device: Auto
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

const tunePixels = () => (window.AndroidBridge ? 2.3e6 : 3.7e6);
/** Einmessen: Stufe `tier` mit allen Bauteilen, ohne Nachregeln. */
export function probeQuality(tier) {
  const p = preset(QUALITY[tier] ? tier : 'medium');
  return { ...p, auto: false, probe: true, pixelRatio: 2, postfx: p.key !== 'low', mobile: { pixels: tunePixels() } };
}
/** Die Einstellung, die solve() für dieses Gerät und Profil wählt (auch für die Anzeige im Menü). */
export function tunedChoice(tune, profile) {
  const t = validTune(tune);
  if (!t) return null;
  const mp = (tier) => { const r = pixelCeiling(probeQuality(tier)); return innerWidth * innerHeight * r * r / 1e6; };
  return solve(t, (PROFILES[profile] || PROFILES.balanced).target, mp, window.AndroidBridge ? 0.75 : 0.85);   // Tablet: mehr Reserve, es wird warm und langsamer
}
function tunedQuality(tune, profile, big) {
  const c = tunedChoice(tune, profile);
  if (!c) return null;
  const P = PROFILES[profile] || PROFILES.balanced, f = Math.min(1, c.fps / P.target);   // Ziel nicht erreichbar: Schwellen mitsenken, sonst nimmt der Regler ohne Gewinn alles weg
  const regulate = Object.fromEntries(Object.entries(P.regulate).map(([k, v]) => [k, v * f]));
  return { ...probeQuality(c.tier), probe: false, auto: true, tuned: c, shadows: c.shadows, postfx: c.post, detect: detectStartPreset(big), mobile: { pixels: tunePixels(), ...regulate }, label: `Eingemessen, ${P.name}` };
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
 * Quality steps (0 = best). Only the auto controller (autoquality.js) moves between them; with a manual preset the step stays 0.
 * Every step = { ratio: share of the full pixel ratio, level: 0..6 }. Levels (cuts add up):
 *   1 / 2 (pixel ratio only)   3 shadows off   4 grass distance -40 %   5 vegetation tiles + camera far -20 %, rain / dust / haze -50 %   6 post-processing off
 *   every level also lowers the rigid-body (debris) budget: 100 / 90 / 80 / 70 / 60 / 50 / 40 % (physics cost falls with it)
 * Auto: steps = levels 0..6 with ratio 1 / 0.85 / 0.7. Tuned ("Einmessen"): 5 % resolution steps around the measured one, then levels 3..6.
 * hooks: { atmo, grass, vegGroup, weather, dust }. Exposes ctx.perf = { fps, step, level, max, auto, probe }.
 */
const AUTO_STEPS = [1, 0.85, 0.7, 0.7, 0.7, 0.7, 0.7].map((ratio, level) => ({ ratio, level }));
function tunedSteps(t) {
  const floor = Math.max(0.5, Math.round((t.res - 0.2) * 100) / 100), r = RATIOS.filter((v) => v >= floor - 1e-6);
  return [...r.map((ratio) => ({ ratio, level: 0 })), ...[3, 4, 5, 6].map((level) => ({ ratio: r.at(-1), level }))];
}

export function createGovernor(ctx, hooks) {
  const q = ctx.quality, renderer = ctx.renderer, tuned = q.tuned || null;
  const steps = tuned ? tunedSteps(tuned) : AUTO_STEPS;
  const RB_SCALE = [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4], BOT_DETAIL = [1, 1, 0.75, 0.75, 0.5, 0.5, 0.5];   // BOT_DETAIL: Nahdetail-Bots der Großschlacht (ai/instancing.js)
  const perf = ctx.perf = { fps: 60, step: 0, level: 0, max: steps.length - 1, auto: null, botDetail: 1 };
  const base = {
    ratio: pixelCeiling(q),
    sunShadow: ctx.render.sun.castShadow,
    composer: ctx.render.composer,
    grassCount: hooks.grass?.mesh.geometry.instanceCount ?? 0,
    grassR: hooks.grass?.uniforms.uR.value ?? 0,
    rbMax: null,
  };
  const applied = { ratio: 1, shadows: true, grass: 1, radius: 1, view: 1, dust: 1, post: true };

  /** Every switch that can change while the game runs. grass = share of the blades, radius = share of the grass distance. */
  function set({ ratio, shadows, grass, radius, view, dust, post }) {
    q.govScale = ratio;
    if (ratio !== applied.ratio) {
      applied.ratio = ratio;
      renderer.setPixelRatio(Math.min(pixelCeiling(q), Math.max(0.5, base.ratio * ratio)));
      renderer.setSize(window.innerWidth, window.innerHeight); // the post-fx composer follows the pixel ratio
    }
    if (shadows !== applied.shadows) { // one shader variant switch
      applied.shadows = shadows;
      ctx.render.sun.castShadow = shadows && base.sunShadow; // (render wrapper in initFillRate owns the shadow-map updates)
    }
    if ((grass !== applied.grass || radius !== applied.radius) && hooks.grass) {
      applied.grass = grass; applied.radius = radius;
      hooks.grass.uniforms.uR.value = base.grassR * radius;
      hooks.grass.mesh.geometry.instanceCount = Math.floor(base.grassCount * grass);
    }
    if (view !== applied.view) { applied.view = view; hooks.atmo?.setViewScale(view); }
    if (dust !== applied.dust) { applied.dust = dust; hooks.weather?.setDensity?.(dust); hooks.dust?.scale(dust); }
    if (post !== applied.post) {
      applied.post = post;
      ctx.render.composer = post ? base.composer : null; // renderer.js then draws straight to the canvas
    }
  }

  function apply(n) {
    const { ratio, level } = steps[n], g = tuned?.grass ?? 1, cut = level >= 4;   // world/cull.js reads ctx.perf.level too
    perf.level = level;
    perf.botDetail = BOT_DETAIL[level];
    set({ ratio, shadows: level < 3, grass: g * (cut ? 0.4 : 1), radius: Math.sqrt(g) * (cut ? 0.6 : 1), view: (tuned?.view ?? 1) * (level >= 5 ? 0.8 : 1), dust: level >= 5 ? 0.5 : 1, post: level < 6 });
    ctx.render.ao && (ctx.render.ao.enabled = level < 1); // Ultra: the occlusion pass is the first thing to go
    if (ctx.rb) {   // debris budget follows every level
      if (base.rbMax === null) base.rbMax = ctx.rb.max;
      ctx.rb.max = Math.max(30, Math.round(base.rbMax * RB_SCALE[level]));
      ctx.rb.trim?.();
    }
  }

  function setLevel(n) {
    n = Math.max(0, Math.min(perf.max, n));
    if (n === perf.step) return;
    perf.step = n;
    apply(n);
    console.log('[perf] step', n);
  }

  perf.setLevel = setLevel; // test hook (ctx.perf.setLevel(n))
  /** Einmessen (app/tune-run.js): Bauteile einzeln schalten. */
  perf.probe = (p) => { const g = p.grass ?? 1; set({ ratio: p.res ?? 1, shadows: p.shadows ?? true, grass: g, radius: Math.sqrt(g), view: p.view ?? 1, dust: 1, post: p.post ?? true }); };
  if (tuned) { perf.step = Math.max(0, steps.findIndex((s) => Math.abs(s.ratio - tuned.res) < 0.01)); apply(perf.step); }
  const auto = q.auto ? createAutoQuality(ctx, setLevel) : null;
  return {
    update() { auto?.update(); },
    setLevel,
  };
}
