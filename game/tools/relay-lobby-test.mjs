// Test des Mehrspieler-Menues mit Weg "eigener Server" (js/ui/net-lobby-relay.js + relay-server/), Handy 390x844.
// Aufruf: NODE_PATH=$(npm root -g) node game/tools/relay-lobby-test.mjs [--shot ordner]   (vorher: cd game/relay-server && npm install)
// Prüft: Standard "direkt", Server-Feld erscheint, falsche Adresse/Code -> deutsche Meldung, Raum über Server, Gast tritt per Code bei,
// beide im Spiel mit aktivem Netz (Host-Bots, Nachrichten laufen über den Server), Host weg -> Gast-Meldung, js-settings unberührt.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { loadChromium, startServer, cli, GAME_ROOT } from './lib.mjs';

const { opt } = cli();
const shotDir = opt('shot', '');
if (shotDir) fs.mkdirSync(shotDir, { recursive: true });
const PORT = 19000 + Math.floor(Math.random() * 1000);
const relay = spawn(process.execPath, [path.join(GAME_ROOT, 'relay-server', 'server.js')], { env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((res, rej) => { relay.stdout.on('data', (d) => String(d).includes('[relay]') && res()); relay.on('exit', () => rej(new Error('Relay-Server startet nicht'))); setTimeout(() => rej(new Error('Relay-Zeitüberschreitung')), 8000); });
const chromium = await loadChromium();
const srv = await startServer();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
let failed = 0;
const check = (name, ok, info = '') => { console.log((ok ? 'OK    ' : 'FEHLER ') + name + (info ? ' ' + info : '')); if (!ok) failed++; };
const WS = `ws://127.0.0.1:${PORT}`;

async function open(label) {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  page.on('pageerror', (e) => errors.push(label + ' PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_|WebSocket connection/.test(m.text())) errors.push(label + ' ' + m.text()); });
  await page.goto(`http://127.0.0.1:${srv.port}/index.html?test=1&q=low&t=3&d=easy&cls=assault&w=sun`);
  await page.waitForSelector('#btn-mp');
  return page;
}
const text = (p, sel) => p.$eval(sel, (e) => e.textContent);
const shot = (p, name) => (shotDir ? p.screenshot({ path: `${shotDir}/${name}.png` }) : null);
const noScroll = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

try {
  const A = await open('Host'), B = await open('Gast');
  await A.evaluate(() => { for (const [id, v] of [['opt-mode', 'conquest'], ['opt-map', 'quick'], ['opt-teamsize', '3']]) { const s = document.getElementById(id); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); } });

  await A.click('#btn-mp');
  check('Standard ist direkt, kein Server-Feld', (await A.$eval('#nl-conn', (s) => s.value)) === 'direct' && await A.$eval('#nl-relay-cfg', (e) => e.hidden));
  await A.selectOption('#nl-conn', 'relay');
  check('Server-Feld erscheint', await A.$eval('#nl-relay-cfg', (e) => !e.hidden));
  await A.click('#nl-create');
  check('Ohne Adresse -> Meldung', (await text(A, '#nl-msg')).includes('Adresse'), (await text(A, '#nl-msg')).trim());
  await A.fill('#nl-relay-url', 'ws://127.0.0.1:9');
  await A.click('#nl-create');
  await A.waitForFunction(() => /Verbindung zum Server|Adresse/.test(document.getElementById('nl-msg').textContent) && !document.getElementById('nl-msg').textContent.includes('Verbinde'), null, { timeout: 20000 });
  check('Falsche Adresse -> deutsche Meldung', (await text(A, '#nl-msg')).includes('Server'), (await text(A, '#nl-msg')).trim());
  await shot(A, 'host-start-relay');

  await A.fill('#nl-relay-url', WS);
  await A.click('#nl-create');
  await A.waitForFunction(() => /^[A-Z0-9]{5}$/.test(document.getElementById('nl-code').textContent.trim()), null, { timeout: 20000 });
  const code = (await text(A, '#nl-code')).trim();
  check('Host: Raum-Code vom Server', /^[A-Z0-9]{5}$/.test(code), code);
  check('Host: Weitergabe-Feld mit Adresse + Code, Einladungsfelder weg', (await A.$eval('#nl-relay-share', (e) => e.value)).includes(code) && await A.$eval('#nl-host-box', (e) => e.hidden) && await A.$eval('#nl-relay-box', (e) => !e.hidden));
  check('Host: Start gesperrt ohne Mitspieler', await A.$eval('#nl-startgame', (b) => b.disabled));
  await shot(A, 'host-lobby-relay');

  await B.click('#btn-mp');
  await B.selectOption('#nl-conn', 'relay');
  await B.fill('#nl-relay-url', WS);
  await B.click('#nl-join');
  check('Gast: Code-Feld statt Einladungstext', await B.$eval('#nl-join-relay', (e) => !e.hidden) && await B.$eval('#nl-join-direct', (e) => e.hidden));
  await B.fill('#nl-relay-code', 'ZZZZZ');
  await B.click('#nl-do-join-relay');
  await B.waitForFunction(() => document.getElementById('nl-msg').textContent.includes('Raum'), null, { timeout: 20000 });
  check('Gast: falscher Code -> Meldung', (await text(B, '#nl-msg')).includes('Raum'), (await text(B, '#nl-msg')).trim());
  await shot(B, 'gast-beitritt-relay');
  await B.fill('#nl-relay-code', code.toLowerCase());
  await B.click('#nl-do-join-relay');
  for (const P of [A, B]) await P.waitForFunction(() => document.querySelectorAll('#nl-players li').length === 2, null, { timeout: 30000 });
  check('Lobby zeigt beide (über Server)', true);
  check('Handy: kein seitliches Scrollen', (await noScroll(A)) && (await noScroll(B)));
  check('Gast sieht Einstellungen des Hosts', (await text(B, '#nl-info')).includes('Schnell'), (await text(B, '#nl-info')).replace(/\s+/g, ' '));
  await shot(B, 'gast-lobby-relay');

  await A.click('#nl-startgame');
  for (const [P, n] of [[A, 'Host'], [B, 'Gast']]) {
    await P.waitForFunction(() => window.__game && window.__game.net && window.__game.net.active && window.__game.player && window.__game.player.alive, null, { timeout: 240000 })
      .then(() => check(n + ': im Spiel, Netz aktiv', true), (e) => check(n + ': im Spiel, Netz aktiv', false, e.message));
  }
  const kinds = await Promise.all([A, B].map((P) => P.evaluate(() => __game.net.S.room.kind)));
  check('Beide laufen über den Server (kind relay)', kinds.join() === 'relay,relay', kinds.join());
  await B.waitForFunction(() => __game.net.avatars.length >= 5, null, { timeout: 30000 }).catch(() => {});
  const av = await B.evaluate(() => __game.net.avatars.length);
  check('Gast sieht Host-Figur und Bots (Posen kommen an)', av >= 1 + 4, String(av));
  check('Gast: js-settings unverändert', await B.evaluate(() => { try { const s = JSON.parse(localStorage.getItem('js-settings') || '{}'); return s.mode !== 'conquest' || s.map !== 'quick'; } catch { return true; } }));
  check('Server-Adresse gemerkt (js-relay)', await B.evaluate((u) => JSON.parse(localStorage.getItem('js-relay')).url === u, WS));

  await A.evaluate(() => __game.net.S.room.close('test'));
  await B.waitForSelector('#nl-lost:not([hidden])', { timeout: 20000 });
  check('Gast: Meldung bei Verbindungsabbruch', (await text(B, '#nl-lost')).includes('Verbindung'), (await text(B, '#nl-lost')).trim());
} catch (e) {
  check('Testlauf', false, e.message);
}
check('Keine Konsolenfehler', errors.length === 0, errors.slice(0, 5).join(' | '));
await browser.close(); srv.close(); relay.kill();
process.exit(failed ? 1 : 0);
