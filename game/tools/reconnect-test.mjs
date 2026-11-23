// Zwei-Browser-Test fuer Abbruch, Neuverbinden und Speicherstand des Mehrspielers (E9/E10), nur PC-Viewport (1280x720).
// Aufruf: NODE_PATH=$(npm root -g) node game/tools/reconnect-test.mjs [--way direct|relay|both] [--shot ordner]
// Je Weg 3 Runden im selben Browser (gleicher localStorage):
//   R1 Gast-Seite hart weg (Tab schliessen)  -> Host laeuft weiter, Avatar weg, Zeit laeuft, keine Fehler
//   R2 neu beitreten, Host schliesst den Raum -> Gast: deutsche Meldung + "Zum Hauptmenue"
//   R3 neu beitreten, normal weiterspielen    -> Avatare kommen an, Nachrichten laufen
// Nach jeder Runde: 'js-*' im localStorage unveraendert (ausser Feld progress), Gast-Einstellungen nicht vom Host ueberschrieben.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { loadChromium, startServer, cli, GAME_ROOT } from './lib.mjs';

const { opt } = cli();
const way = opt('way', 'both'), shotDir = opt('shot', '');
if (shotDir) fs.mkdirSync(shotDir, { recursive: true });
const errors = [];
let failed = 0;
const check = (name, ok, info = '') => { console.log((ok ? 'OK    ' : 'FEHLER ') + name + (info ? ' ' + info : '')); if (!ok) failed++; };
const text = (p, sel) => p.$eval(sel, (e) => e.textContent);
const wf = (p, fn, arg, timeout = 60000) => p.waitForFunction(fn, arg, { timeout });
const GUEST_SAVE = { mode: 'tdm', map: 'jungle', difficulty: 'hard', teamSize: 2, quality: 'low', sensitivity: 2.5, weather: 'sun', timeOfDay: 'day', realism: 'off', cls: 'assault' };

const chromium = await loadChromium();
const srv = await startServer();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-features=WebRtcHideLocalIpsWithMdns'] });
let relay = null, WS = '';
if (way !== 'direct') {
  const PORT = 20000 + Math.floor(Math.random() * 1000);
  relay = spawn(process.execPath, [path.join(GAME_ROOT, 'relay-server', 'server.js')], { env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((res, rej) => { relay.stdout.on('data', (d) => String(d).includes('[relay]') && res()); relay.on('exit', () => rej(new Error('Relay-Server startet nicht'))); setTimeout(() => rej(new Error('Relay-Zeitüberschreitung')), 8000); });
  WS = `ws://127.0.0.1:${PORT}`;
}

const bound = new WeakSet();
function watch(page, label) {
  if (bound.has(page)) return; bound.add(page);
  page.on('pageerror', (e) => errors.push(label + ' PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_|WebSocket connection/.test(m.text())) errors.push(label + ' ' + m.text()); });
}
async function newPlayer(label, seed) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  if (seed) await ctx.addInitScript((s) => { try { if (!localStorage.getItem('js-settings')) localStorage.setItem('js-settings', s); } catch (e) { /* egal */ } }, JSON.stringify(seed));
  return { ctx, label, page: null };
}
async function openMenu(pl) {
  pl.page = await pl.ctx.newPage(); watch(pl.page, pl.label);
  await pl.page.goto(`http://127.0.0.1:${srv.port}/index.html?test=1&q=low&t=3&d=easy&cls=assault&w=sun`);
  await pl.page.waitForSelector('#btn-mp');
  return pl.page;
}
const reload = async (pl) => {        // wartet erst auf die neue Seite (sonst trifft waitForSelector noch die alte)
  const nav = pl.page.waitForEvent('domcontentloaded', { timeout: 60000 });
  await pl.page.evaluate(() => document.getElementById('btn-menu') ? document.getElementById('btn-menu').click() : location.reload());
  await nav; await pl.page.waitForSelector('#btn-mp', { timeout: 60000 });
};
/** Alle js-*-Schluessel (ohne js-class: das Spiel merkt die Klasse selbst); js-settings ohne die vom Spiel gepflegten Felder progress/loadout. */
const snap = (pl) => (pl.ctx.pages().find((p) => !p.isClosed()) || pl.page).evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!k.startsWith('js-') || k === 'js-class') continue; let v = localStorage.getItem(k); if (k === 'js-settings') { try { const s = JSON.parse(v); delete s.progress; delete s.loadout; v = JSON.stringify(s, Object.keys(s).sort()); } catch (e) { /* roh */ } } o[k] = v; } return JSON.stringify(o, Object.keys(o).sort()); });

async function setMenu(P) {
  await P.evaluate(() => { for (const [id, v] of [['opt-mode', 'conquest'], ['opt-map', 'quick'], ['opt-teamsize', '3']]) { const s = document.getElementById(id); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); } });
}
async function lobbyDirect(A, B) {
  await A.click('#btn-mp'); await A.click('#nl-create');
  await wf(A, () => document.getElementById('nl-invite-out').value.startsWith('JS1.O.'), null, 20000);
  await B.click('#btn-mp'); await B.click('#nl-join');
  await B.fill('#nl-invite-in', await A.$eval('#nl-invite-out', (e) => e.value));
  await B.click('#nl-do-join');
  await wf(B, () => document.getElementById('nl-answer-out').value.startsWith('JS1.A.'), null, 20000);
  await A.fill('#nl-answer-in', await B.$eval('#nl-answer-out', (e) => e.value));
  await A.click('#nl-accept');
}
async function lobbyRelay(A, B) {
  for (const P of [A, B]) { await P.click('#btn-mp'); await P.selectOption('#nl-conn', 'relay'); }
  await A.fill('#nl-relay-url', WS); await A.click('#nl-create');
  await wf(A, () => /^[A-Z0-9]{5}$/.test(document.getElementById('nl-code').textContent.trim()), null, 20000);
  const code = (await text(A, '#nl-code')).trim();
  await B.fill('#nl-relay-url', WS); await B.click('#nl-join'); await B.fill('#nl-relay-code', code);
  await B.click('#nl-do-join-relay');
}
/** Verbinden und Spiel starten; true wenn beide im Spiel mit aktivem Netz sind. */
async function connectAndStart(kind, name, H, G) {
  await (kind === 'relay' ? lobbyRelay : lobbyDirect)(H.page, G.page);
  let ok = true;
  try {
    for (const P of [H.page, G.page]) await wf(P, () => document.querySelectorAll('#nl-players li').length === 2, null, 30000);
    await H.page.click('#nl-startgame');
    for (const P of [H.page, G.page]) await wf(P, () => window.__game && window.__game.net && window.__game.net.active && window.__game.player && window.__game.player.alive, null, 240000);
    await wf(H.page, () => __game.net.avatars.length === 1, null, 60000);
    await wf(G.page, () => __game.net.avatars.length >= 1, null, 60000);
  } catch (e) { ok = false; check(name + ': verbinden und starten', false, e.message.split('\n')[0]); }
  return ok;
}
const ticks = (P) => P.evaluate(() => __game.time);

async function runWay(kind) {
  const H = await newPlayer('Host-' + kind, null), G = await newPlayer('Gast-' + kind, GUEST_SAVE);
  await openMenu(H); await openMenu(G); await setMenu(H.page);
  const base = { H: await snap(H), G: await snap(G) };
  const strip = (j) => { const o = JSON.parse(j); delete o['js-relay']; return JSON.stringify(o); };
  const same = async (what) => {      // js-relay (eigener Schluessel) entsteht beim ersten Server-Weg und muss dann die Server-Adresse tragen
    const [hr, gr] = [await snap(H), await snap(G)], [h, g] = [strip(hr), strip(gr)];
    const rl = kind === 'relay' ? [hr, gr].every((x) => { const v = JSON.parse(x)['js-relay']; return v && JSON.parse(v).url === WS; }) : [hr, gr].every((x) => !JSON.parse(x)['js-relay']);
    check(`${kind} ${what}: Speicher Host + Gast unverändert`, h === strip(base.H) && g === strip(base.G) && rl, (h === strip(base.H) && g === strip(base.G) && rl) ? '' : h === strip(base.H) ? (g === strip(base.G) ? 'js-relay falsch' : 'Gast: ' + g) : 'Host: ' + h);
  };

  // R1: Gast-Tab hart schliessen
  if (!(await connectAndStart(kind, kind + ' R1', H, G))) return;
  check(`${kind} R1: Gast spielt mit Host-Einstellungen, Speicher bleibt eigener`, await G.page.evaluate(() => __game.settings.map === 'quick' && __game.settings.mode === 'conquest') && JSON.parse(await snap(G)).hasOwnProperty('js-settings') && JSON.parse(JSON.parse(await snap(G))['js-settings']).map === 'jungle');
  const t0 = await ticks(H.page);
  await G.page.close({ runBeforeUnload: false });
  await wf(H.page, () => __game.net.avatars.length === 0 && !__game.match.actors.some((a) => a.isRemote), null, 45000)
    .then(() => check(kind + ' R1: Host entfernt Gast-Avatar nach hartem Abbruch', true), (e) => check(kind + ' R1: Host entfernt Gast-Avatar nach hartem Abbruch', false, e.message.split('\n')[0]));
  await wf(H.page, (t) => __game.time > t + 2 && __game.player.alive, t0, 60000)
    .then(() => check(kind + ' R1: Host läuft weiter (Zeit läuft, Spieler lebt)', true), () => check(kind + ' R1: Host läuft weiter', false));
  check(kind + ' R1: Host-Netz weiter aktiv', await H.page.evaluate(() => __game.net.active));
  if (shotDir) await H.page.screenshot({ path: `${shotDir}/${kind}-r1-host.png` });
  await reload(H);                                   // Host zurück ins Menü (Raum zu)
  G.page = null; await openMenu(G);                  // neuer Tab im selben Browser = gleicher localStorage
  await same('R1');

  // R2: neu beitreten, Host schliesst
  if (!(await connectAndStart(kind, kind + ' R2', H, G))) return;
  check(kind + ' R2: Neuverbinden spielt normal (Gast sieht Host-Figur und Bots)', await G.page.evaluate(() => __game.net.avatars.length >= 5));
  await H.page.evaluate(() => __game.net.S.room.close('test'));
  await G.page.waitForSelector('#nl-lost:not([hidden])', { timeout: 30000 });
  const msg = (await text(G.page, '#nl-lost')).trim();
  check(kind + ' R2: Gast bekommt deutsche Meldung + Knopf', /Verbindung/.test(msg) && /HAUPTMEN/i.test(msg), msg.replace(/\s+/g, ' '));
  check(kind + ' R2: Gast-Spiel ohne Absturz (Netz inaktiv)', await G.page.evaluate(() => !__game.net || !__game.net.active));
  await G.page.click('#nl-tomenu');
  await G.page.waitForSelector('#menu:not(.hidden)', { timeout: 60000 });
  check(kind + ' R2: Gast zurück im Menü', true);
  await same('R2');
  await G.page.waitForSelector('#btn-mp', { timeout: 30000 });
  await reload(H);

  // R3: nochmal neu verbinden und normal weiterspielen
  if (!(await connectAndStart(kind, kind + ' R3', H, G))) return;
  const [a0] = await G.page.evaluate(() => [__game.net.avatars.map((a) => a.position.x)]);
  await wf(G.page, (p) => __game.net.avatars.some((a, i) => a.position.x !== p[i]), a0, 30000)
    .then(() => check(kind + ' R3: Posen kommen an (Avatare bewegen sich)', true), () => check(kind + ' R3: Posen kommen an', false));
  await H.page.evaluate(() => __game.net.S.room.close('ende')).catch(() => {});
  await same('R3');
  await H.ctx.close(); await G.ctx.close();
}

try {
  for (const k of ['direct', 'relay']) if (way === 'both' || way === k) await runWay(k);
} catch (e) { check('Testlauf', false, (e.stack || e.message).split('\n').slice(0, 12).join(' | ')); }
check('Keine Konsolenfehler', errors.length === 0, errors.slice(0, 5).join(' | '));
await browser.close(); srv.close(); if (relay) relay.kill();
process.exit(failed ? 1 : 0);
