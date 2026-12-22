// Test des Leistungstests: Knopf im Hauptmenü, Durchlauf aller 6 Stellen, Bericht, Kopieren / Teilen, Vergleich mit dem vorigen Test, Abbrechen.
// Wichtigste Zusage: Spielstand und Einstellungen (ganzer localStorage außer js-bench) sind danach Zeichen für Zeichen gleich.
// Usage: flock /tmp/browser.lock env NODE_PATH=$(npm root -g) node game/tools/bench-test.mjs [--seg 5] [--q low] [--android] [--shots ordner]
import fs from 'node:fs';
import path from 'node:path';
import { cli, openGame, GAME_ROOT } from './lib.mjs';

const { opt, flag } = cli(['android']);
const seg = +opt('seg', '5'), q = opt('q', 'low'), shots = opt('shots', null), android = flag('android');
let bad = 0;
const ok = (name, v, info = '') => { if (!v) bad++; console.log(`${v ? 'OK  ' : 'FEHLER'} ${name}${info ? ' · ' + info : ''}`); };
const save = { difficulty: 'hard', teamSize: 8, mode: 'conquest', map: 'berlin', quality: q, realism: 'tactical', weather: 'rain', progress: { kills: 321, xp: 7482, v: 2 }, unbekanntesFeld: { a: 1 } };
const init = `(()=>{const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(this===localStorage&&k!=='js-bench'&&localStorage.getItem(k)!==String(v))(window.__writes=window.__writes||[]).push(k+' '+String(v).slice(0,400)+' '+(new Error().stack||'').split('\\n').slice(2,6).join(' < '));return o.call(this,k,v)}})();if(!localStorage.getItem('js-settings')){localStorage.setItem('js-settings',${JSON.stringify(JSON.stringify(save))});localStorage.setItem('js-class','medic');localStorage.setItem('js-campaign-v1','3');
  localStorage.setItem('js-bench',JSON.stringify([{v:'1.0',date:'01.01.2026 10:00',quality:'Alt',avg:12.3,low:4.5,worst:99}]))}
  ${android ? "window.AndroidBridge={lock(){},unlock(){},info(){return '{}'},share(t){window.__shared=t}};" : ''}`;
const g = await openGame({ query: `benchseg=${seg}`, menu: true, init, viewport: { width: android ? 1280 : 1334, height: 800 } });
const { page } = g, snap = () => page.evaluate(() => JSON.stringify(Object.keys(localStorage).filter((k) => k !== 'js-bench').sort().map((k) => [k, localStorage.getItem(k)])));
const shot = async (n) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: `${shots}/bench${android ? '-android' : ''}-${n}.png` }); } };
try {
  await page.waitForSelector('#btn-bench');
  await page.waitForTimeout(800);
  const pkg = JSON.parse(fs.readFileSync(path.join(GAME_ROOT, '../desktop/package.json'), 'utf8')).version;
  const { v, tag } = await page.evaluate(async () => ({ v: (await import('./js/settings.js')).VERSION, tag: document.querySelector('.brand-tag').textContent }));
  ok('Version überall gleich', v === pkg && tag.includes(pkg), `${pkg} / ${v} / ${tag.trim()}`);
  ok('Knopf ohne Scrollen sichtbar', await page.evaluate(() => { const r = document.getElementById('btn-bench').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }));
  await shot('menue');
  const before = await snap();
  await page.click('#btn-bench');
  await page.waitForFunction(() => window.__game?.bench?.point >= 2, null, { timeout: 200000 });
  await shot('lauf');
  for (const k of ['j', 'm', 'Tab', 'c', 'g', 'F1', 'Digit5']) await page.keyboard.press(k);
  await page.waitForTimeout(1200);
  ok('Tasten wirken im Test nicht', await page.evaluate(() => !window.__game.paused && !window.__game.rts?.active));
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  ok('Fenster verlassen hält den Test an', await page.evaluate(() => window.__game.paused));
  await page.evaluate(() => { delete document.hidden; });
  await page.click('#btn-resume');
  ok('danach geht er weiter', await page.evaluate(() => !window.__game.paused && !document.pointerLockElement));
  await page.waitForSelector('#bench-result', { timeout: 200000 });
  const r = await page.evaluate(() => ({ e: window.__game.bench.result, text: document.querySelector('#bench-result textarea').value, alive: window.__game.player.alive, bots: window.__game.ai.bots.length }));
  await shot('ergebnis');
  console.log(r.text);
  ok('ganzer Bericht sichtbar', await page.evaluate(() => { const t = document.querySelector('#bench-result textarea'), p = document.querySelector('#bench-result .panel').getBoundingClientRect(); return t.scrollHeight <= t.clientHeight + 2 && p.top >= 0 && p.bottom <= innerHeight; }));
  ok('6 Stellen mit Messwerten', r.e.segs.length === 6 && r.e.segs.every((s) => s.avg > 0 && s.cpu > 0 && s.calls > 20 && s.tris > 20));
  ok('160 Akteure, Spieler lebt', r.bots === 159 && r.alive);
  ok('voriger Test steht im Bericht', r.text.includes('12.3 FPS'));
  ok('keine Fehler im Bericht', r.text.includes('Fehler: keine'));
  const after = await snap(), writes = await page.evaluate(() => window.__writes || []);
  ok('Spielstand und Einstellungen unverändert', before === after, before === after ? '' : writes.join(' || '));
  ok('Ergebnis gespeichert', await page.evaluate(() => JSON.parse(localStorage.getItem('js-bench')).length === 2));
  if (android) { await page.click('[data-a="share"]'); ok('Teilen am Tablet', (await page.evaluate(() => window.__shared)) === r.text); }
  await page.click('[data-a="copy"]');
  await page.waitForFunction(() => document.querySelector('[data-a="copy"]').textContent === 'KOPIERT', null, { timeout: 3000 }).then(() => ok('Kopieren', true), () => ok('Kopieren', false));
  await page.click('[data-a="again"]');
  await page.waitForFunction(() => window.__game?.bench?.point >= 0, null, { timeout: 200000 });
  ok('Nochmal startet neu', true);
  await page.click('#bench-bar button');
  await page.waitForFunction(() => !window.__game && document.getElementById('btn-bench')?.offsetParent, null, { timeout: 20000 });
  ok('Abbrechen führt ins Hauptmenü', true);
  ok('Spielstand auch danach unverändert', before === await snap());
} catch (e) { ok('Ablauf', false, e.message.split('\n')[0]); await shot('fehler'); }
ok('0 Konsolenfehler', !g.errors.length, g.errors.slice(0, 4).join(' | '));
await g.close();
process.exit(bad ? 1 : 0);
