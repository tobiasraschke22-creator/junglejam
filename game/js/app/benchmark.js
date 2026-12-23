// Leistungstest (Hauptmenü): feste 90-Sekunden-Schlacht auf Havelheide, 80 gegen 80, mit Kamerafahrt an 6 festen Stellen. Danach ein kurzer Bericht zum Teilen.
// Spielstand und Einstellungen bleiben unberührt: settings.bench schaltet Speichern (main.js) und Karriere (career/index.js) ab.
//   main.js: benchmark(start, readSettings) legt den Knopf an; attach(ctx) vor dem Spielstart; ctx.bench.frame() einmal je Bild.
import * as THREE from 'three';
import { TEST, params } from '../settings.js';
import { createStage, guardKeys } from './benchmark-stage.js';
import { evaluate, loadHistory, reportText, saveResult } from './benchmark-report.js';
import { showResult } from './benchmark-view.js';
import { createSampler, device, newSeg } from './benchmark-sample.js';

const AGAIN = 'js-bench-again';
export const SEG = (TEST && +params.get('benchseg')) || 15, SETTLE = 2;   // ?test&benchseg=5: kürzer für game/tools/bench-test.mjs
// Sekunden je Stelle; die ersten SETTLE zählen nicht (Sprung zur neuen Stelle lädt Wald und Gebäude nach)
/** Name, x, z, Höhe über Boden, Blickrichtung, Neigung, Vorwärts m/s, Explosionen. Stellen wie game/tools/budget.mjs. */
export const POINTS = [
  { name: 'Wald', x: -720, z: -560, up: 1.7, yaw: 0.6, pitch: 0, go: 1.5 },
  { name: 'Dorf', x: 480, z: 0, up: 1.7, yaw: Math.PI / 2, pitch: 0, go: 1.5 },
  { name: 'Front', x: 30, z: -352, up: 1.7, yaw: 0, pitch: 0, go: 1 },
  { name: 'Front mit Explosionen', x: 30, z: -352, up: 1.7, yaw: 0, pitch: 0, go: 0, boom: true },
  { name: 'Basis', x: -1150, z: -30, up: 1.7, yaw: -Math.PI / 2, pitch: 0, go: 1.5 },
  { name: 'Flug über die Front', x: 30, z: 150, up: 100, yaw: 0, pitch: -0.25, go: 30 },
];

export const benchSettings = (s) => ({ ...s, map: 'havelheide', mode: 'frontlinie', teamSize: 80, difficulty: 'medium', weather: 'clear', timeOfDay: 'day', realism: 'off', bench: true });

export function benchmark(start, read) {
  const run = () => start(benchSettings(read()));
  let live = null;   // laufender Test
  guardKeys(() => live, () => leave(false));
  document.getElementById('btn-bench')?.addEventListener('click', run);
  return {
    /** "Nochmal": nach dem Neuladen gleich wieder starten. */
    resume() {
      let again = false;
      try { again = sessionStorage.getItem(AGAIN) === '1'; sessionStorage.removeItem(AGAIN); } catch { /* ohne Speicher: Hauptmenü */ }
      if (again) run();
      return again;
    },
    attach(ctx) { return (live = createRun(ctx)); },
  };
}

function leave(again) {
  try { if (again) sessionStorage.setItem(AGAIN, '1'); } catch { /* Hauptmenü */ }
  location.reload();
}

function createRun(ctx) {
  const segs = POINTS.map((p) => newSeg(p.name)), sampler = createSampler(ctx), at = new THREE.Vector3();
  let i = -1, t = 0, last = 0, boomT = 0, booms = 0, done = false;

  const stage = createStage(ctx, () => ({ p: POINTS[Math.max(0, i)], t }), () => leave(false)), { say } = stage;

  function next() {
    i++; t = 0; boomT = SETTLE; booms = 0;
    if (i >= POINTS.length) return finish();
    stage.crowd(POINTS[i]);
  }

  function explosions(dt) {
    if (!POINTS[i].boom || (boomT -= dt) > 0) return;
    boomT = 1;
    const p = POINTS[i], a = p.yaw + (((booms * 0.618034) % 1) - 0.5) * 1.2, d = 18 + ((booms++ * 0.41) % 1) * 45;
    at.set(p.x - Math.sin(a) * d, 0, p.z - Math.cos(a) * d);
    at.y = ctx.physics.heightAt(at.x, at.z);
    ctx.weapons.explode(at, 7, 170, null, { structure: 800, crater: 0.9, impulse: 120, lift: 1.6, shake: 1.4, weapon: 'artillery' });
  }

  function finish() {
    done = true;
    ctx.paused = true;
    stage.remove();
    const prev = loadHistory().at(-1), e = evaluate(segs, { ...device(ctx), sys: sampler.sys() });
    saveResult(e);
    ctx.bench.result = e;
    showResult(e, reportText(e, prev), { title: 'Leistungstest', note: prev ? ` · voriger Test: ${Math.round(prev.avg)} FPS` : '', buttons: [['NOCHMAL TESTEN', () => leave(true)], ['HAUPTMENÜ', () => leave(false)]] });
  }

  const api = {
    result: null,
    get done() { return done; },
    get paused() { return ctx.paused; },
    get point() { return i; },
    prepare: () => stage.prepare('LEISTUNGSTEST'),
    /** Einmal je Bild am Anfang von tick(), nach perfmon.begin(). dt = Spielzeit dieses Bildes. */
    frame(dt) {
      if (done) return;
      stage.shield.hidden = ctx.paused;
      if (ctx.paused) { last = 0; return; }
      const now = performance.now(), ms = last ? now - last : 0;
      last = now;
      if (i < 0) next();
      const s = segs[i];
      sampler.add(t > SETTLE ? s : null, ms);
      t += ms ? ms / 1000 : dt;            // echte Zeit: der Test dauert auf jedem Gerät 90 s
      explosions(ms / 1000);
      const left = Math.max(0, Math.ceil((POINTS.length - i) * SEG - t));
      say(`LEISTUNGSTEST · ${i + 1}/${POINTS.length} ${s.name} · noch ${left} s`);
      if (t >= SEG) next();
    },
  };
  return api;
}
