// Test Gamepad (nachgebildet): Menü bedienen, laufen, umsehen, feuern, ducken, hinlegen, nachladen, Pause, Weiter; Zielhilfe.
// Usage: NODE_PATH=$(npm root -g) node game/tools/gamepad-test.mjs [--part game|menu] [--shots ordner]
import fs from 'node:fs';
import { cli, openGame } from './lib.mjs';
const { opt } = cli([]);
const part = opt('part', 'game'), shots = opt('shots', null);
let bad = 0;
const ok = (n, v, i = '') => { if (!v) bad++; console.log(`${v ? 'OK  ' : 'FEHLER'} ${n}${i ? ' · ' + i : ''}`); };
const init = () => {
  const P = { connected: true, index: 0, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), rumbles: 0 };
  P.vibrationActuator = { playEffect: () => { P.rumbles++; return Promise.resolve(); } };
  window.__pad = P; navigator.getGamepads = () => [P, null, null, null];
  window.__btn = (i, on) => { P.buttons[i] = { pressed: on, value: on ? 1 : 0 }; };
};
const g = await openGame({ query: 'map=berlin&m=tdm&q=low&d=medium&t=5&w=clear', menu: part === 'menu', init, viewport: { width: 1100, height: 700 } });
const { page } = g, shot = async (n) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: `${shots}/pad-${n}.png` }); } };
const tap = async (i, ms = 150) => { await page.evaluate((i) => window.__btn(i, true), i); await page.waitForTimeout(ms); await page.evaluate((i) => window.__btn(i, false), i); await page.waitForTimeout(250); };
const cur = () => page.evaluate(() => document.querySelector('.pad-focus')?.textContent.trim().slice(0, 40) || '');
try {
  if (part === 'menu') {
    await page.waitForTimeout(1500);
    const seen = [];
    for (const b of [13, 13, 13, 12, 15, 13]) { await tap(b); seen.push(await cur()); }
    ok('Steuerkreuz wandert durchs Menü', new Set(seen.filter(Boolean)).size >= 3, seen.join(' | '));
    await page.evaluate(() => { document.getElementById('btn-options').click(); });
    await page.waitForTimeout(300);
    for (let i = 0; i < 3; i++) await tap(13);
    ok('Auswahl bleibt im offenen Fenster', await page.evaluate(() => !!document.querySelector('#options .pad-focus')), await cur());
    await page.evaluate(() => [...document.querySelectorAll('#opt-tabs button')].find((b) => b.textContent === 'Steuerung').click());
    await page.evaluate(() => { document.querySelector('.pad-list').scrollIntoView(); });
    await shot('optionen');
    await tap(1);
    ok('B schließt die Optionen', await page.evaluate(() => document.getElementById('options').classList.contains('hidden')));
  } else {
    await g.waitStart();
    await page.evaluate(() => { window.__game.player.protectTimer = 1e9; });
    const run = (...list) => page.evaluate((list) => {                         // feste Zeitschritte: hier laufen nur 2 bis 3 Bilder je Sekunde
      const c = window.__game, P = window.__pad, I = c.input, r = { fire: false, reload: false, prone: false, use: false, fired: 0, pause: false };
      const off = c.events.on('weaponFired', () => { r.fired++; });
      const p0 = c.player.position.clone(), y0 = c.player.yaw;
      const t0 = performance.now(), real = performance.now; let t = window.__t || t0; performance.now = () => t;
      // Zwischen zwei Aufrufen läuft das echte (angehaltene) Spiel und gibt alles frei: jede Folge beginnt mit losgelassenen Knöpfen
      for (const o of [{ s: 0.07 }, ...list]) { P.axes = o.axes || [0, 0, 0, 0]; for (let i = 0; i < 17; i++) window.__btn(i, (o.b || []).includes(i)); r.fire = false;
      for (let i = 0; i < Math.round((o.s || 0.5) * 30); i++) {
        t += 33.3; I.gamepad.frame(0.0333, true);
        for (const k of ['fire', 'reload', 'prone', 'use', 'pause']) if (I.state[k]) r[k] = true;
        I.state.pause = false; c.player.protectTimer = 1e9; c.player.update(0.0333, c); c.weapons.update(0.0333); I.endFrame();
      } }
      window.__t = t; performance.now = real; off?.();
      return { ...r, dist: Math.hypot(c.player.position.x - p0.x, c.player.position.z - p0.z), yaw: c.player.yaw - y0, sprint: c.player.sprinting, h: c.player.height, aim: I.state.aim, rumbles: P.rumbles, key: [...I.desktop.padHeld] };
    }, list);
    await page.evaluate(() => { window.__game.paused = true; });
    await run({ s: 0.2 });
    let r = await run({ axes: [0, -0.55, 0, 0], s: 1 }); const slow = r.dist;
    r = await run({ axes: [0, -1, 0, 0], s: 1 });
    ok('Laufen stufenlos', slow > 0.5 && r.dist > slow * 1.3, `${slow.toFixed(1)} / ${r.dist.toFixed(1)} m/s`);
    r = await run({ axes: [0, -1, 0, 0], s: 0.1 }, { axes: [0, -1, 0, 0], b: [10], s: 0.2 }, { axes: [0, -1, 0, 0], s: 0.6 });
    ok('Sprinten (Stick gedrückt)', r.sprint, r.key.join());
    r = await run({ axes: [0, 0, 0.8, 0], s: 0.5 }); ok('Umsehen', r.yaw < -0.5, r.yaw.toFixed(2));
    r = await run({ b: [6, 7], s: 0.6 }); ok('Zielen, Feuer, Vibration', r.aim && r.fired > 2 && r.rumbles > 2, `${r.fired} Schüsse`);
    r = await run({ b: [7], s: 0.3 }, { s: 0.2 }); ok('Loslassen beendet Feuer', !r.fire && !r.key.length);
    r = await run({ b: [2], s: 0.12 }, { s: 0.2 }); ok('X kurz: Nachladen', r.reload && !r.use);
    r = await run({ b: [2], s: 0.6 }); ok('X lang: Benutzen', r.use && !r.reload); await run({ s: 0.1 });
    r = await run({ b: [1], s: 0.12 }, { s: 0.6 }); ok('B kurz: Ducken', Math.abs(r.h - 1.15) < 0.02, r.h.toFixed(2));
    r = await run({ b: [1], s: 0.5 }, { s: 0.8 }); ok('B lang: Hinlegen', r.h < 0.65, r.h.toFixed(2));
    r = await run({ b: [0], s: 0.1 }, { s: 1 }); ok('A: Aufstehen', r.h === 1.8, r.h.toFixed(2));
    r = await run({ b: [9], s: 0.1 }); ok('Menü-Taste: Pause', r.pause); await run({ s: 0.1 });
    const a = await page.evaluate(async () => {
      const c = window.__game, p = c.player, { createPadAim } = await import('./js/input/pad-aim.js');
      const los = c.physics.lineOfSight; c.physics.lineOfSight = () => true;
      const b = c.ai.bots.find((x) => x.alive && x.team !== p.team && !x.vehicle), V = p.position.constructor, f = new V(0, 0, -1).applyQuaternion(c.camera.quaternion);
      const A = createPadAim(c), go = () => { let k = 1; for (let i = 0; i < 30; i++) k = A.slow(0.033); return k; };
      b.position.copy(c.camera.position).addScaledVector(f, 30); b.position.y -= b.height * 0.65; const on = go();
      b.position.y += 500; const off = go(); c.physics.lineOfSight = los; return [on, off];
    });
    ok('Zielhilfe bremst nur am Gegner', a[0] < 0.6 && a[1] > 0.95, a.map((v) => v.toFixed(2)).join(' / '));
    await page.evaluate(() => { const c = window.__game; c.paused = false; for (let i = 0; i < 17; i++) window.__btn(i, false); });
    await page.waitForTimeout(1200); await tap(9, 900); await page.waitForTimeout(600);
    ok('Pausemenü offen', await page.evaluate(() => !document.getElementById('pause').classList.contains('hidden')));
    await tap(13, 300); await shot('pause'); const c1 = await cur(); await tap(1, 500); await page.waitForTimeout(500);
    ok('B im Pausemenü: weiter', await page.evaluate(() => document.getElementById('pause').classList.contains('hidden') && !window.__game.paused), c1);
  }
  ok('0 Konsolenfehler', !g.errors.length, g.errors.slice(0, 2).join(' | '));
} catch (e) { ok('Ablauf', false, e.message.slice(0, 300)); }
await g.close();
process.exit(bad ? 1 : 0);
