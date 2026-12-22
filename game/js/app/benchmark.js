// Leistungstest (Hauptmenü): feste 90-Sekunden-Schlacht auf Havelheide, 80 gegen 80, mit Kamerafahrt an 6 festen Stellen. Danach ein kurzer Bericht zum Teilen.
// Spielstand und Einstellungen bleiben unberührt: settings.bench schaltet Speichern (main.js) und Karriere (career/index.js) ab.
//   main.js: benchmark(start, readSettings) legt den Knopf an; attach(ctx) vor dem Spielstart; ctx.bench.frame() einmal je Bild.
import * as THREE from 'three';
import { VERSION, TEST, params } from '../settings.js';
import { simulate } from './test-hooks.js';
import { evaluate, loadHistory, saveResult } from './benchmark-report.js';
import { showResult } from './benchmark-view.js';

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
const CROWD = 48;

export const benchSettings = (s) => ({ ...s, map: 'havelheide', mode: 'frontlinie', teamSize: 80, difficulty: 'medium', weather: 'clear', timeOfDay: 'day', realism: 'off', bench: true });

export function benchmark(start, read) {
  const run = () => start(benchSettings(read()));
  let live = null;   // laufender Test
  // Keine Taste erreicht das Spiel (Gadget-Wahl würde speichern, Karte und Draufsicht verfälschen die Messung). Esc = abbrechen, in der Pause normal.
  // Schon beim Laden der Seite angemeldet: vor allen Tasten-Lauschern des Spiels, auch denen mit capture (ui/rts).
  window.addEventListener('keydown', (e) => {
    if (!live || live.done || live.paused || /^F\d/.test(e.code)) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (e.code === 'Escape') leave(false);
  }, true);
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
  const pl = ctx.player, segs = POINTS.map((p) => ({ name: p.name, ms: [], cpu: [], calls: 0, tris: 0, level: null })), sys = {}, at = new THREE.Vector3();
  let i = -1, t = 0, last = 0, seen = -1, boomT = 0, booms = 0, done = false, cpuN = 0;

  const bar = document.createElement('div');
  bar.id = 'bench-bar';
  bar.innerHTML = '<span></span><button type="button">ABBRECHEN</button>';
  const shield = document.createElement('div');   // fängt Klicks und Berührungen ab, solange die Messung läuft
  shield.id = 'bench-shield';
  document.body.append(shield, bar);
  const say = (s) => { bar.firstChild.textContent = s; };
  bar.lastChild.onclick = () => leave(false);

  // Der Spieler wird zur Kamera: unverwundbar, ohne Eingaben, auf der festen Fahrt.
  pl.protectTimer = 1e9;
  pl.update = (dt) => {
    const p = POINTS[Math.max(0, i)], fwd = p.go * t, yaw = p.yaw + 0.35 * Math.sin(t * 0.55);
    const x = p.x - Math.sin(p.yaw) * fwd, z = p.z - Math.cos(p.yaw) * fwd, g = ctx.physics.heightAt(x, z);
    pl.protectTimer = 1e9; pl.velocity.set(0, 0, 0); pl.yaw = yaw; pl.pitch = p.pitch;
    pl.position.set(x, g + p.up - 1.7, z);
    ctx.camera.position.set(x, g + p.up, z);
    ctx.camera.rotation.set(p.pitch, yaw, 0, 'YXZ');
    ctx.camera.updateMatrixWorld(true);
  };

  /** Gleiche Szene bei jedem Test: 24 Soldaten je Seite vor der Kamera, eigene nah, Gegner dahinter. */
  function crowd(p) {
    const size = { A: 0, B: 0 };
    for (const b of ctx.ai.bots) {
      if (!b.alive || b.vehicle || size[b.team] >= CROWD / 2) continue;
      const k = size[b.team]++;
      for (let tr = 0; tr < 6; tr++) {
        const a = p.yaw + ((((k + tr * 7) * 0.618034) % 1) - 0.5) * 2, d = (b.team === pl.team ? 14 : 85) + (((k + tr * 5) * 0.41) % 1) * (b.team === pl.team ? 50 : 80);
        const x = p.x - Math.sin(a) * d, z = p.z - Math.cos(a) * d, y = ctx.physics.heightAt(x, z);
        if (y < 0.3 && tr < 5) continue;   // nicht ins Wasser
        b.position.set(x, y + 0.05, z); b.velocity.set(0, 0, 0); b.path = null; b.protectTimer = 1;
        break;
      }
    }
  }

  function next() {
    i++; t = 0; boomT = SETTLE; booms = 0;
    if (i >= POINTS.length) return finish();
    crowd(POINTS[i]);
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
    bar.remove(); shield.remove();
    for (const k in sys) sys[k] /= Math.max(1, cpuN);
    const prev = loadHistory().at(-1), e = evaluate(segs, { ...device(ctx), sys, errors: document.getElementById('error-box')?.textContent.slice(0, 200) || '' });
    saveResult(e);
    ctx.bench.result = e;
    showResult(e, prev, leave);
  }

  const api = {
    result: null,
    get done() { return done; },
    get paused() { return ctx.paused; },
    get point() { return i; },
    /** Vor dem Start: 20 s Zeitraffer, damit Fahrzeuge und Truppen unterwegs sind. */
    async prepare(seconds = 20) {
      const limit = performance.now() + 25000;
      for (let s = 0; s < seconds && performance.now() < limit; s += 0.5) {
        say(`LEISTUNGSTEST · Schlacht wird vorbereitet … ${Math.round(s / seconds * 100)} %`);
        await new Promise((r) => setTimeout(r, 0));
        simulate(ctx, 0.5);
      }
    },
    /** Einmal je Bild am Anfang von tick(), nach perfmon.begin(). dt = Spielzeit dieses Bildes. */
    frame(dt) {
      if (done) return;
      shield.hidden = ctx.paused;
      if (ctx.paused) { last = 0; return; }
      const now = performance.now(), ms = last ? now - last : 0;
      last = now;
      if (i < 0) next();
      const s = segs[i], pm = ctx.perfmon;
      if (ms && t > SETTLE) {
        s.ms.push(ms);
        if (pm.prev && pm.frames !== seen) {
          let sum = 0;
          pm.systems.forEach((k, n) => { const v = pm.prev.s[n]; sum += v; sys[k] = (sys[k] || 0) + v; });
          s.cpu.push(sum); cpuN++;
        }
        const r = pm.scene();
        s.calls = Math.max(s.calls, r.calls); s.tris = Math.max(s.tris, r.triangles); s.level = ctx.perf?.level ?? null;
      }
      seen = pm.frames;
      t += ms ? ms / 1000 : dt;            // echte Zeit: der Test dauert auf jedem Gerät 90 s
      explosions(ms / 1000);
      const left = Math.max(0, Math.ceil((POINTS.length - i) * SEG - t));
      say(`LEISTUNGSTEST · ${i + 1}/${POINTS.length} ${s.name} · noch ${left} s`);
      if (t >= SEG) next();
    },
  };
  return api;
}

function device(ctx) {
  let gpu = '?';
  try { const g = ctx.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); gpu = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)).replace(/^ANGLE \(|\)$/g, '').slice(0, 90); } catch { /* unbekannt */ }
  const q = ctx.quality, d = new Date(), z = (n) => String(n).padStart(2, '0'), c = ctx.renderer.domElement;
  return {
    version: VERSION, date: `${z(d.getDate())}.${z(d.getMonth() + 1)}.${d.getFullYear()} ${z(d.getHours())}:${z(d.getMinutes())}`, gpu,
    app: window.AndroidBridge ? 'Android' : /Electron/.test(navigator.userAgent) ? 'Windows-App' : 'Browser', cores: navigator.hardwareConcurrency,
    screen: `${screen.width}x${screen.height}, gezeichnet ${c.width}x${c.height}`, quality: `${q.auto ? 'Auto, ' : ''}${q.name || q.key}`,
  };
}
