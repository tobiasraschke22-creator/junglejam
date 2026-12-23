// Test des Fotomodus: Pause, öffnen, fliegen, umsehen, Bild speichern (Browser und Tablet-Brücke), schließen, alles wie vorher.
// Usage: NODE_PATH=$(npm root -g) node game/tools/photo-test.mjs [--android] [--map berlin] [--m tdm] [--q low] [--shots ordner]
import fs from 'node:fs';
import { cli, openGame } from './lib.mjs';
const { opt, flag } = cli(['android']);
const shots = opt('shots', null);
let bad = 0;
const ok = (n, v, i = '') => { if (!v) bad++; console.log(`${v ? 'OK  ' : 'FEHLER'} ${n}${i ? ' · ' + i : ''}`); };
const init = flag('android') ? "window.AndroidBridge={lock(){},unlock(){},info(){return '{}'},share(){},savePhoto(n,d){window.__photo=[n,d.length];return true}}" : null;
const g = await openGame({ query: `map=${opt('map', 'berlin')}&m=${opt('m', 'tdm')}&q=${opt('q', 'low')}&d=medium&t=5`, init, viewport: { width: 900, height: 540 } });
const { page } = g, shot = async (n) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: `${shots}/${n}.png` }); } };
const state = () => page.evaluate(() => { const c = window.__game, p = c.camera.position; return { x: p.x, y: p.y, z: p.z, ry: c.camera.rotation.y, fov: c.camera.fov, time: c.time, hud: !document.getElementById('hud').classList.contains('hidden'), pr: c.renderer.getPixelRatio(), kids: document.querySelectorAll('#photo').length, bots: c.ai.bots.map((b) => b.position.x.toFixed(3)).join() }; });
try {
  await g.waitStart();
  const rts = await page.evaluate(() => { const r = window.__game.rts; r?.open(); return !!r?.active; });   // Frontlinie: aus der Draufsicht heraus
  if (rts) await page.waitForTimeout(1500);
  await page.evaluate(() => { window.__game.flow.go('paused', 'test'); });
  let a = await state();
  await page.evaluate(() => document.getElementById('btn-photo').click());
  if (rts) a = { ...(await state()), kids: a.kids };
  await page.keyboard.down('KeyE'); await page.keyboard.down('KeyS'); await page.waitForTimeout(3000); await page.keyboard.up('KeyE'); await page.keyboard.up('KeyS');
  await page.mouse.move(450, 200); await page.mouse.down(); await page.mouse.move(520, 180, { steps: 3 }); await page.mouse.up();
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(700);
  await page.waitForFunction((ry) => window.__game.camera.rotation.y !== ry, a.ry, { timeout: 15000 }).catch(() => {});
  const b = await state();
  if (rts) ok('Draufsicht geschlossen, Kamera beim Spieler', await page.evaluate(() => { const c = window.__game; return !c.rts.active && c.camera.position.distanceTo(c.player.position) < 60; }));
  ok('Kamera fliegt, dreht, zoomt', Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) > 0.5 && b.ry !== a.ry && b.fov !== a.fov, `${Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z).toFixed(1)} m`);
  ok('Zeit und Bots stehen, Anzeige weg', b.time === a.time && b.bots === a.bots && !b.hud);
  await shot('foto');
  await page.selectOption('#photo select', { label: 'Schwarzweiß' });
  if (flag('android')) {
    await page.click('#photo [data-a=save]');
    await page.waitForFunction(() => window.__photo, null, { timeout: 30000 });
    ok('Bild in der Galerie', await page.evaluate(() => /^JungleStrike-[\d-]+\.jpg$/.test(window.__photo[0]) && window.__photo[1] > 20000 && document.querySelector('#photo [data-a=save]').textContent === 'IN DER GALERIE'));
  } else {
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('#photo [data-a=save]')]);
    const f = await d.path(), size = fs.statSync(f).size;
    ok('Bild gespeichert', /^JungleStrike-[\d-]+\.jpg$/.test(d.suggestedFilename()) && size > 20000, `${d.suggestedFilename()} ${Math.round(size / 1024)} KB`);
    if (shots) fs.copyFileSync(f, `${shots}/gespeichert.jpg`);
  }
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  const c = await state();
  ok('Schließen stellt alles zurück', Math.hypot(c.x - a.x, c.y - a.y, c.z - a.z) < 0.01 && c.fov === a.fov && c.hud && !c.kids && c.pr === a.pr);
  ok('Pausemenü ist wieder da', await page.evaluate(() => { const b = document.getElementById('btn-resume'), r = b.getBoundingClientRect(); return document.elementFromPoint(r.x + 5, r.y + 5) === b; }));
  await page.click('#btn-resume');
  await page.waitForTimeout(1200);
  ok('Spiel läuft weiter', (await state()).time > c.time);
} catch (e) { ok('Ablauf', false, e.message.split('\n')[0]); await shot('fehler'); }
ok('0 Konsolenfehler', !g.errors.length, g.errors.slice(0, 3).join(' | '));
await g.close();
process.exit(bad ? 1 : 0);
