// Test des Einmessens: Rechnung mit ausgedachten Geräten (ohne Browser), dann der ganze Ablauf: Knopf, alle Stufen, Auswahl, Optionen, Spielstart mit der Einstellung.
// Zusage: am Spielstand ändern sich nur `tune`, `tuneProfile` und (nach der Auswahl) `quality`.
// Usage: NODE_PATH=$(npm root -g) node game/tools/tune-test.mjs --part calc|run|use [--android] [--shots ordner]
//   calc = nur Rechnung, run = Messlauf bis zur Auswahl (klein gezeichnet, ohne Grafikkarte langsam), use = Optionen und Spielstart mit vorgegebenen Messwerten. Teile parallel starten.
import fs from 'node:fs';
import { cli, openGame } from './lib.mjs';
import { PROFILES, describe, frameCost, solve, validTune, TUNE_VERSION } from '../js/render/tune-core.js';
const { opt, flag } = cli(['android']);
const part = opt('part', 'calc'), shots = opt('shots', null), android = flag('android');
let bad = 0;
const ok = (name, v, info = '') => { if (!v) bad++; console.log(`${v ? 'OK  ' : 'FEHLER'} ${name}${info ? ' · ' + info : ''}`); };

// ---- Rechnung: k = Faktor der Grafikkarte, cpu = Spielberechnung in ms
const T = (mp, cpu, sub, full, perMP, shadows, post, grass, view) => ({ mp, cpu, sub, full, perMP, shadows, post, grass, view });
const dev = (k, cpu) => ({ v: TUNE_VERSION, date: '', gpu: '', tiers: { low: T(2, cpu, 3, 6 * k, 1.8 * k, 0, 0, 0, 0.2 * k), medium: T(2, cpu, 5, 15 * k, 4 * k, 3 * k, 1.5 * k, 2 * k, 0.4 * k), high: T(2, cpu, 6, 26 * k, 7 * k, 5 * k, 3 * k, 4 * k, 0.7 * k) } });
for (const [name, k, cpu] of [['stark', 0.2, 4], ['MX150', 1.3, 9], ['Tablet', 1.8, 12], ['sehr schwach', 5, 15], ['Prozessor bremst', 0.5, 30]]) {
  const t = dev(k, cpu), r = Object.fromEntries(Object.entries(PROFILES).map(([p, v]) => [p, solve(t, v.target, () => 2)])), look = (c) => (c.fits ? c.score : -1);
  for (const p in r) console.log(`     ${name}, ${p}: ${r[p].fps} FPS${r[p].fits ? '' : ' (Ziel nicht erreichbar)'} · ${describe(r[p])}`);
  ok(`${name}: Grafik >= Ausgewogen >= Bildrate`, look(r.gfx) >= look(r.balanced) && look(r.balanced) >= look(r.fps));
  ok(`${name}: passende Einstellungen halten das Ziel`, Object.entries(r).every(([p, c]) => !c.fits || cpu > 10 || frameCost(t.tiers[c.tier], c, 2 * c.res ** 2) <= 1000 / PROFILES[p].target));
}
ok('kaputte Messwerte werden abgelehnt', [null, 5, {}, { v: 0 }, { v: 1, tiers: {} }, { v: 1, tiers: { low: { mp: 1 } } }, { v: 1, tiers: { low: { ...dev(1, 1).tiers.low, full: null } } }].every((x) => validTune(x) === null));
const mix = validTune({ v: TUNE_VERSION, tiers: { low: dev(1, 5).tiers.low, high: {} } });
ok('halb kaputte Messwerte: nur die gültige Stufe zählt', Object.keys(mix.tiers).join() === 'low' && solve(mix, 60, () => 2).tier === 'low');
const slow = solve({ tiers: { low: T(2, 9, 28, 33, 5, 0, 0, 0, 1) } }, 45, () => 2);
ok('Prozessor bremst: Auflösung bleibt voll', slow.res === 1 && slow.view === 1, describe(slow));
if (part === 'calc') process.exit(bad ? 1 : 0);

// ---- Ablauf
const save = { difficulty: 'hard', teamSize: 8, mode: 'conquest', map: 'berlin', quality: 'medium', realism: 'tactical', weather: 'rain', progress: { kills: 321, xp: 7482, v: 2 }, unbekanntesFeld: { a: 1 }, ...(part === 'use' ? { tune: dev(1.3, 9) } : {}) };
const init = `(()=>{if(!localStorage.getItem('js-settings'))localStorage.setItem('js-settings',JSON.stringify(${JSON.stringify(save)}));${android ? "window.AndroidBridge={lock(){},unlock(){},info(){return '{}'},share(){}};" : ''}})()`;
const g = await openGame({ query: 'tunefast=1', menu: true, init, viewport: part === 'run' ? { width: 480, height: 300 } : { width: 1280, height: 800 } });
const rest = (o) => { const { tune, tuneProfile, quality, ...r } = o; return JSON.stringify(r); };
const { page } = g, stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('js-settings')));
const shot = async (n) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: `${shots}/tune-${n}.png` }); } };
try {
  await page.waitForSelector('#btn-tune');
  await page.waitForTimeout(800);
  const before = await stored();
  if (part === 'use') await use(before); else await run(before);
} catch (e) { ok('Ablauf', false, e.message.split('\n')[0]); await shot('fehler'); }
ok('0 Konsolenfehler', !g.errors.length, g.errors.slice(0, 4).join(' | '));
await g.close();
process.exit(bad ? 1 : 0);

async function run(before) {
  await page.evaluate(() => { document.getElementById('btn-options').click(); document.getElementById('opt-tune').click(); });   // Start aus den Optionen: sie müssen zugehen
  await page.waitForFunction(() => /EINMESSEN 1/.test(document.getElementById('bench-bar')?.textContent || ''), null, { timeout: 120000 });
  ok('Anzeige und Abbrechen liegen obenauf', await page.evaluate(() => { const b = document.querySelector('#bench-bar button'), r = b.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b; }));
  await shot('lauf');
  await page.waitForSelector('#tune-result', { timeout: 240000 });
  await shot('ergebnis');
  const a = await stored();
  console.log('     ' + JSON.stringify(a.tune?.tiers));
  ok('alle Stufen gemessen', Object.keys(a.tune?.tiers || {}).length === (android ? 2 : 3));
  ok('Auflösung kostet Zeit', Object.values(a.tune.tiers).every((m) => m.perMP > 0 && m.full > 0 && m.cpu > 0));
  ok('Einstellung erst nach der Auswahl geändert', a.quality === before.quality);
  ok('übriger Spielstand unverändert', rest(before) === rest(a) && JSON.stringify(a.progress) === JSON.stringify(before.progress));
  ok('drei Einstellungen zur Wahl', (await page.$$('.tune-pick')).length === 3);
  await Promise.all([page.waitForNavigation(), page.click('[data-p="gfx"]')]);
  await page.waitForSelector('#btn-tune');
  const c = await stored();
  ok('Auswahl gespeichert', c.quality === 'tuned' && c.tuneProfile === 'gfx' && rest(before) === rest(c));
}

async function use(before) {
  ok('Knopf ohne Scrollen sichtbar', await page.evaluate(() => { const r = document.getElementById('btn-tune').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }));
  await shot('menue');
  await page.click('#btn-options');
  await page.waitForSelector('#opt-tune');
  await page.click('#opt-body [data-v="gfx"]');
  await shot('optionen');
  ok('Optionen zeigen das Ziel', await page.evaluate(() => [...document.querySelectorAll('#opt-body .seg button.on')].some((b) => b.dataset.v === 'gfx')));
  await page.click('#opt-body [data-v="fps"]');
  ok('Ziel in den Optionen wechselbar', (await stored()).tuneProfile === 'fps');
  const now = await stored();   // die Optionen ergänzen beim Speichern Standardwerte: alles Vorherige muss gleich bleiben
  ok('übriger Spielstand unverändert', Object.keys(before).every((k) => ['quality', 'tuneProfile'].includes(k) || JSON.stringify(before[k]) === JSON.stringify(now[k])));
  await page.click('#opt-back');
  await page.click('#btn-play');
  await page.waitForFunction(() => window.__game?.perf && window.__game.flow.is('playing', 'intro'), null, { timeout: 170000 });
  const q = await page.evaluate(() => { const c = window.__game; return { t: c.quality.tuned, step: c.perf.step, max: c.perf.max, scale: c.quality.govScale, auto: !!c.perf.auto, sun: c.render.sun.castShadow }; });
  ok('Spiel startet mit der Einstellung', q.t && q.auto && q.sun === q.t.shadows && q.max > 6 && (q.step > 0 || q.t.res === 1), JSON.stringify(q));
}
