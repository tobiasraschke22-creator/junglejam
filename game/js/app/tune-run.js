// Grafik einmessen (Hauptmenü und Optionen, Grafik): misst je Detailstufe, was jedes Grafik-Bauteil auf diesem Gerät kostet, speichert die Werte
// (js-settings, Feld `tune`) und bietet danach drei Einstellungen an: Bildrate, Ausgewogen, Grafik. Rechnung: render/tune-core.js.
// Ablauf: je Stufe einmal die Großschlacht auf Havelheide laden (settings.bench = Spielstand bleibt unberührt), an zwei Stellen erst 4 s Spielberechnung messen,
// dann das Bild einfrieren und mit umgeschalteten Bauteilen zeichnen. readPixels wartet auf die Grafikkarte: so zählt auch, was über dem Bildschirm-Takt liegt.
import { TEST, params } from '../settings.js';
import { createStage, guardKeys } from './benchmark-stage.js';
import { benchSettings, POINTS } from './benchmark.js';
import { device } from './benchmark-sample.js';
import { showChoice } from './tune-view.js';
import { TUNE_VERSION, frameCost, validTune } from '../render/tune-core.js';
import { readStored, writeStored } from '../ui/options-store.js';

const KEY = 'js-tune-run', FAST = TEST && params.has('tunefast');   // ?test&tunefast: wenige Bilder je Messung (game/tools/tune-test.mjs)
const SETTLE = FAST ? 0.5 : 2, LIVE = FAST ? 1 : 4, WARM = FAST ? 1 : 3, FRAMES = FAST ? 2 : 30, SECS = FAST ? 9 : 0.7;
const SPOTS = [POINTS[2], POINTS[0]];     // Front, Wald
const ALL = { name: 'Alles an' };
const PARTS = [ALL, { name: 'Auflösung', res: 0.6 }, { name: 'Sichtweite', view: 0.8 }, { name: 'Schatten', shadows: false }, { name: 'Effekte', post: false }, { name: 'Gras', grass: 0.4 }];

export function createTuner(start, read) {
  let live = null, state = null;
  const pass = () => start({ ...benchSettings(read()), quality: 'probe', probeTier: state.tiers[state.i] });
  const abort = () => location.reload();
  guardKeys(() => live, abort);
  function begin() {
    state = { tiers: window.AndroidBridge ? ['low', 'medium'] : ['low', 'medium', 'high'], i: 0, results: {} };
    pass();
  }
  document.getElementById('btn-tune')?.addEventListener('click', begin);

  /** Eine Stufe fertig: nächste laden (Neuladen gibt den Grafikspeicher frei) oder auswerten. */
  function done(ctx, m) {
    state.results[state.tiers[state.i]] = m;
    const least = frameCost(m, { shadows: false, post: false, grass: 0, view: 0.8 }, m.mp * 0.25);
    if (++state.i < state.tiers.length && (least < 60 || FAST)) {
      try { sessionStorage.setItem(KEY, JSON.stringify(state)); location.reload(); return; } catch { /* ohne Speicher: mit dem auswerten, was da ist */ }
    }
    const d = device(ctx), tune = { v: TUNE_VERSION, date: d.date, gpu: d.gpu, tiers: state.results };
    if (validTune(tune)) writeStored({ tune });
    showChoice(tune, readStored().tuneProfile, (profile) => { if (profile) writeStored({ quality: 'tuned', tuneProfile: profile }); location.reload(); });
  }

  return {
    resume() {
      try { state = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch { state = null; }
      if (state) pass();
      return !!state;
    },
    attach(ctx) { return (live = createPass(ctx, state, abort, (m) => done(ctx, m))); },
  };
}

function createPass(ctx, state, abort, done) {
  const pm = ctx.perfmon, gl = ctx.renderer.getContext(), px = new Uint8Array(4), draw = pm.systems.indexOf('render');
  const parts = state.tiers[state.i] === 'low' ? PARTS.slice(0, 3) : PARTS, title = `EINMESSEN ${state.i + 1}/${state.tiers.length}`;
  let spot = 0, t = 0, last = 0, seen = pm.frames, frozen = null, finished = false, best = null;
  let cpu = 0, cpuN = 0;
  const stage = createStage(ctx, () => ({ p: { ...SPOTS[spot], go: 0 }, t: 0 }), abort);

  /** Warten, bis die Grafikkarte alles Bisherige fertig hat. */
  function sync() {
    ctx.renderer.setRenderTarget(null);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  }
  /** Ein Bild zeichnen und auf die Grafikkarte warten: [Zeichenbefehle, fertig] in ms. */
  function shot() {
    const a = performance.now();
    ctx.render.render();
    const b = performance.now();
    sync();
    return [b - a, performance.now() - a];
  }
  const mean = (a) => { const s = [...a].sort((x, y) => x - y), c = Math.floor(s.length * 0.15), k = s.slice(c, s.length - c); return k.reduce((x, y) => x + y, 0) / k.length; };

  /** Alle Bauteile zweimal reihum; je Aufruf höchstens rund 60 ms Arbeit, damit die Anzeige lebt. */
  function* measure() {
    const sub = [], full = parts.map(() => []), mp = [];
    for (let round = 0; round < 2; round++) for (let k = 0; k < parts.length; k++) {
      ctx.perf.probe(parts[k]);
      const c = ctx.renderer.domElement;
      mp[k] = c.width * c.height / 1e6;
      stage.say(`${title} · ${parts[k].name}`);
      yield;
      for (let w = 0; w < WARM; w++) shot();
      const t0 = performance.now();
      let n = 0, slice = t0;
      while (n < FRAMES && (n < 2 || performance.now() - t0 < SECS * 1000)) {
        for (let two = 0; two < 2; two++, n++) { const s = shot(); full[k].push(s[1]); if (!k) sub.push(s[0]); }   // immer paarweise: die Schatten werden nur jedes 2. Bild neu gezeichnet
        if (performance.now() - slice > 60) { yield; sync(); slice = performance.now(); }   // das Bild dazwischen zählt nicht mit
      }
    }
    ctx.perf.probe({});
    const f = full.map(mean), save = (name) => { const k = parts.findIndex((p) => p.name === name); return k < 0 ? 0 : Math.max(0, f[0] - f[k]); };
    return {
      mp: mp[0], cpu: cpu / Math.max(1, cpuN), sub: mean(sub), full: f[0], perMP: save('Auflösung') / Math.max(0.01, mp[0] - mp[1]),
      shadows: save('Schatten'), post: save('Effekte'), grass: save('Gras') / 0.6, view: save('Sichtweite') / 2,
    };
  }

  return {
    get done() { return finished; },
    get paused() { return ctx.flow.is('paused'); },
    prepare: () => stage.prepare(title, FAST ? 2 : 10),
    frame(dt) {
      if (finished) return;
      stage.shield.hidden = ctx.flow.is('paused');
      if (ctx.flow.is('paused')) { last = 0; return; }           // Fenster verlassen: wartet
      const now = performance.now(), ms = last ? now - last : 0;
      last = now;
      if (!frozen) {
        if (!t) stage.crowd(SPOTS[spot]);
        t += ms ? ms / 1000 : dt;
        if (t > SETTLE && pm.prev && pm.frames !== seen) { cpu += pm.prev.s.reduce((a, b, i) => (i === draw ? a : a + b), 0); cpuN++; }
        seen = pm.frames;
        stage.say(`${title} · Spielberechnung`);
        if (t < SETTLE + LIVE || !cpuN) return;
        frozen = measure();
      }
      ctx.paused = true;
      const r = frozen.next();
      if (!r.done) return;
      if (!best || r.value.full > best.full) best = { ...r.value, cpu: Math.max(best?.cpu || 0, r.value.cpu) }; else best.cpu = Math.max(best.cpu, r.value.cpu);
      frozen = null; t = 0; cpu = cpuN = 0;
      if (++spot < SPOTS.length) { ctx.paused = false; return; }
      spot--; finished = true;
      stage.remove();
      done(Object.fromEntries(Object.entries(best).map(([k, v]) => [k, Math.round(v * 100) / 100])));
    },
  };
}
