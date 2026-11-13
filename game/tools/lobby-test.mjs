// Zwei-Browser-Test des Mehrspieler-Menues (js/ui/net-lobby*.js): A erstellt Raum, B tritt bei, Lobby zeigt beide, Start bringt beide ins Spiel.
// Aufruf: NODE_PATH=$(npm root -g) node game/tools/lobby-test.mjs [--shot ordner]
// Prueft: Raum-Code, Einladung/Antwort per Kopieren-Felder, Spielerliste + Teams, nur Host startet, gleicher Modus/Karte, Netz aktiv,
// kaputter Text -> deutsche Meldung, Abbruch -> Meldung + Rueckweg ins Menue, Handy-Screenshot (390x844).
import fs from 'node:fs';
import { loadChromium, startServer, cli } from './lib.mjs';

const { opt } = cli();
const shotDir = opt('shot', '');
if (shotDir) fs.mkdirSync(shotDir, { recursive: true });
const chromium = await loadChromium();
const srv = await startServer();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-features=WebRtcHideLocalIpsWithMdns'] });
const errors = [];
let failed = 0;
const check = (name, ok, info = '') => { console.log((ok ? 'OK    ' : 'FEHLER ') + name + (info ? ' ' + info : '')); if (!ok) failed++; };

async function open(label, vp) {
  const ctx = await browser.newContext({ viewport: vp });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(label + ' PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(label + ' ' + m.text()); });
  await page.goto(`http://127.0.0.1:${srv.port}/index.html?test=1&q=low&t=3&d=easy&cls=assault&w=sun`);
  await page.waitForSelector('#btn-mp');
  return page;
}
const text = (p, sel) => p.$eval(sel, (e) => e.textContent);
const shot = (p, name) => (shotDir ? p.screenshot({ path: `${shotDir}/${name}.png` }) : null);

try {
  const A = await open('Host', { width: 390, height: 844 }), B = await open('Gast', { width: 390, height: 844 });
  // Host waehlt Modus/Karte im Menue
  await A.evaluate(() => { for (const [id, v] of [['opt-mode', 'conquest'], ['opt-map', 'quick'], ['opt-teamsize', '3']]) { const s = document.getElementById(id); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); } });

  await A.click('#btn-mp'); await A.click('#nl-create');
  await A.waitForFunction(() => document.getElementById('nl-invite-out').value.startsWith('JS1.O.'), null, { timeout: 15000 });
  const code = (await text(A, '#nl-code')).trim();
  check('Host: Raum-Code', /^[A-Z0-9]{5}$/.test(code), code);
  check('Host: Start gesperrt ohne Mitspieler', await A.$eval('#nl-startgame', (b) => b.disabled));
  await shot(A, 'host-lobby-leer');

  await B.click('#btn-mp'); await B.click('#nl-join');
  await B.fill('#nl-invite-in', 'hallo');
  await B.click('#nl-do-join');
  const bad = (await text(B, '#nl-msg')).trim();
  check('Gast: kaputter Text -> deutsche Meldung', /Text|Verbindung/.test(bad), bad);

  const invite = await A.$eval('#nl-invite-out', (e) => e.value);
  await B.fill('#nl-invite-in', invite);
  await B.click('#nl-do-join');
  await B.waitForFunction(() => document.getElementById('nl-answer-out').value.startsWith('JS1.A.'), null, { timeout: 15000 });
  await shot(B, 'gast-antwort');
  const answer = await B.$eval('#nl-answer-out', (e) => e.value);
  await A.fill('#nl-answer-in', answer);
  await A.click('#nl-accept');
  await A.waitForFunction(() => document.querySelectorAll('#nl-players li').length === 2, null, { timeout: 30000 });
  await B.waitForFunction(() => document.querySelectorAll('#nl-players li').length === 2, null, { timeout: 30000 });
  check('Lobby zeigt beide (Host und Gast)', true);
  const teamsA = await A.$$eval('#nl-players em', (l) => l.map((e) => e.textContent));
  const teamsB = await B.$$eval('#nl-players em', (l) => l.map((e) => e.textContent));
  check('Teams verschieden und auf beiden gleich', teamsA[0] !== teamsA[1] && teamsA.join() === teamsB.join(), teamsA.join(' / '));
  check('Gast sieht Einstellungen des Hosts', /Eroberung|Conquest|Flaggen/i.test(await text(B, '#nl-info')) || (await text(B, '#nl-info')).includes('Schnell'), (await text(B, '#nl-info')).replace(/\s+/g, ' '));
  check('Nur Host hat Start-Knopf', await A.$eval('#nl-startgame', (b) => !b.hidden && !b.disabled) && await B.$eval('#nl-startgame', (b) => b.hidden));
  await shot(A, 'host-lobby'); await shot(B, 'gast-lobby');

  await A.click('#nl-startgame');
  for (const [P, n] of [[A, 'Host'], [B, 'Gast']]) {
    await P.waitForFunction(() => window.__game && window.__game.net && window.__game.net.active && window.__game.player && window.__game.player.alive, null, { timeout: 240000 })
      .then(() => check(n + ': im Spiel, Netz aktiv', true), (e) => check(n + ': im Spiel, Netz aktiv', false, e.message));
  }
  await B.waitForFunction(() => window.__game && window.__game.net && window.__game.net.avatars.length === 5, null, { timeout: 60000 })
    .then(() => check('Gast: 5 Avatare empfangen', true), (e) => check('Gast: 5 Avatare empfangen', false, e.message));
  const info = await Promise.all([A, B].map((P) => P.evaluate(() => ({ mode: __game.settings.mode, map: __game.settings.map, ts: __game.settings.teamSize, role: __game.net.role, team: __game.player.team, avatars: __game.net.avatars.length, bots: __game.ai.bots.length }))));
  check('Gleicher Modus/Karte/Teamgröße', info[0].mode === info[1].mode && info[0].map === info[1].map && info[0].ts === info[1].ts && info[0].mode === 'conquest' && info[0].map === 'quick', JSON.stringify(info));
  check('Rollen und Avatare', info[0].role === 'host' && info[1].role === 'guest' && info[0].avatars === 1 && info[1].avatars === 1 + info[0].bots);
  check('Host fuellt mit Bots auf (je Team teamSize), Gast ohne Bots', info[0].bots === 2 * (info[0].ts - 1) && info[1].bots === 0, JSON.stringify([info[0].bots, info[1].bots, info[0].ts]));
  check('Gast: eigener Speicher unverändert', await B.evaluate(() => { try { const s = JSON.parse(localStorage.getItem('js-settings') || '{}'); return s.mode !== 'conquest' || s.map !== 'quick'; } catch { return true; } }));

  // Abbruch: Host schliesst -> Gast bekommt Meldung + Weg ins Menue
  await A.evaluate(() => __game.net.S.room.close('test'));
  await B.waitForSelector('#nl-lost:not([hidden])', { timeout: 20000 });
  check('Gast: Meldung bei Verbindungsabbruch', (await text(B, '#nl-lost')).includes('Verbindung'), (await text(B, '#nl-lost')).trim());
  await shot(B, 'gast-abbruch');
  await B.click('#nl-tomenu');
  await B.waitForSelector('#menu:not(.hidden)', { timeout: 30000 });
  check('Gast: zurück im Menü', true);
} catch (e) {
  check('Testlauf', false, e.message);
}
check('Keine Konsolenfehler', errors.length === 0, errors.slice(0, 5).join(' | '));
await browser.close();
srv.close();
process.exit(failed ? 1 : 0);
