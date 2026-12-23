// Auto graphics controller (PC): benchmark + adaptive control on top of the governor levels (render/quality.js).
// Only runs for the "Auto" setting. Driven once per frame from governor.update (= world.update, not while paused).
//   1. warm-up 1.5 s, then a 3 s benchmark: average < 35 FPS -> one level down at once.
//   2. 2 s average < 32 FPS -> one level down at once; 32..38 FPS for 6 s in a row -> one level down.
//   3. one level up only after 15 s with an average > 55 FPS (never in the first 10 s). If a step up is followed by a
//      step down within 45 s, the wait for the next step up doubles (15 -> 30 -> 60 -> 120 s): no oscillation.
import { describe } from './tune-core.js';
export const AUTO = {
  warm: 1.5, bench: 3, benchFps: 35, noRaise: 10,
  downFps: 32, softFps: 38, softHold: 6, upFps: 55, upDip: 48, upHold: 15, upMax: 120, flapWindow: 45,
  hold: 0.6, bin: 0.25, bins: 8, // 8 bins x 0.25 s = the 2 s window
};

export function createAutoQuality(ctx, setLevel) {
  const perf = ctx.perf, T = {...AUTO, ...ctx.quality.mobile};
  const info = perf.auto = { bench: null, steps: [], upNeed: T.upHold };
  let last = 0, slow = 0, t = 0, bT = 0, bN = 0, benched = false, hold = 0;
  let binT = 0, binN = 0, softT = 0, upT = 0, upN = 0, lastUp = -1e9;
  const bins = [];

  function clear() { bins.length = 0; binT = binN = softT = upT = upN = 0; }

  function step(dir, why) {
    const from = perf.step, to = from - dir; // dir -1 = quality down = level up
    hold = T.hold; clear();
    if (to < 0 || to > perf.max) return;
    if (dir > 0) lastUp = t;
    else if (t - lastUp < T.flapWindow) info.upNeed = Math.min(info.upNeed * 2, T.upMax);
    setLevel(to);
    info.steps.push(`${Math.round(t)}s ${dir > 0 ? 'hoch' : 'runter'} ${from}->${to} (${why}, ${Math.round(perf.fps)} FPS)`);
    if (info.steps.length > 8) info.steps.shift();
  }

  function evaluate() {
    let st = 0, sn = 0;
    for (const b of bins) { st += b.t; sn += b.n; }
    const fps = sn / st;
    perf.fps = fps;
    if (fps < T.downFps) return step(-1, 'unter '+T.downFps+' FPS');
    softT = fps < T.softFps ? softT + bins[bins.length - 1].t : 0;
    if (softT >= T.softHold) return step(-1, 'dauerhaft unter '+T.softFps+' FPS');
    if (fps < T.upDip) { upT = upN = 0; return; }
    upT += bins[bins.length - 1].t; upN += bins[bins.length - 1].n;
    if (upT >= info.upNeed) {
      const mean = upN / upT;
      upT = upN = 0;
      if (mean > T.upFps && t >= T.noRaise && perf.step > 0) step(1, 'über '+T.upFps+' FPS');
    }
  }

  return {
    update() {
      const now = performance.now(), dt = (now - last) / 1000;
      last = now;
      // A single gap > 1 s is a pause, a hidden tab or a shader-compile stall: ignore it. Three in a row are real slow frames.
      slow = dt > 1 ? slow + 1 : 0;
      if (dt <= 0 || (dt > 1 && slow < 3)) { clear(); return; }
      t += dt;
      if (t < T.warm) return;
      if (!benched) {
        bT += dt; bN++;
        if (bT >= T.bench) {
          benched = true;
          info.bench = bN / bT;
          perf.fps = info.bench;
          if (info.bench < T.benchFps) step(-1, `Benchmark ${info.bench.toFixed(1)} FPS`);
        }
        return;
      }
      if (hold > 0) { hold -= dt; return; }
      binT += dt; binN++;
      if (binT < T.bin) return;
      bins.push({ t: binT, n: binN });
      binT = binN = 0;
      if (bins.length > T.bins) bins.shift();
      if (bins.length === T.bins) evaluate();
    },
  };
}

/** Text lines for the performance report (copy-able text only). */
export function describeQuality(ctx) {
  const q = ctx.quality, p = ctx.perf, pr = Math.round(ctx.renderer.getPixelRatio() * 100) / 100;
  const nm = q.name || q.key;
  if (!q.auto) return [`Grafik: ${q.custom ? `Eigene (Basis ${q.key}, Schatten ${q.shadows ? 'an' : 'aus'}, Sicht ${q.viewDist} m, Pflanzen ${q.vegetation}, Nachbearbeitung ${q.postfx ? 'an' : 'aus'})` : 'manuell ' + nm} (fest, keine Anpassung) | Pixelratio ${pr}`];
  const d = q.detect, a = p?.auto;
  const L = [
    ...(q.tuned ? [`Grafik: ${q.label} | ${describe(q.tuned)}`] : []),
    `Grafik: Auto | Start-Preset ${d.key}${d.forced ? ' (erzwungen)' : ''} | GPU-Klasse ${d.tier} | RAM ${d.hw.mem ?? '?'} GB | Grenzen: ${d.why.join(', ') || '-'}`,
    `Auto-Stufe ${p?.step ?? '?'}/${p?.max ?? '?'} | Skala ${Math.round((q.govScale ?? 1) * 100)}% (Pixelratio ${pr}) | Benchmark ${a?.bench != null ? a.bench.toFixed(1) + ' FPS' : 'laeuft'} | FPS(2s) ${Math.round(p?.fps ?? 0)} | Warten bis Hochschalten ${a?.upNeed ?? '?'}s`,
  ];
  if (a?.steps.length) L.push('Auto-Schritte: ' + a.steps.join('; '));
  return L;
}
