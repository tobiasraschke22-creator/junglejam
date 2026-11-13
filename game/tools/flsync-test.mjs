// Zwei-Browser-Test Multiplayer E6: Frontlinie ueber das Netz (Host rechnet, Gast zeigt an und gibt Befehle).
// Aufruf: NODE_PATH=$(npm root -g) node game/tools/flsync-test.mjs [--map frontline-nord|jungle]   (Standard frontline-nord)
// Prueft: Gast-Rechnung aus, Kommandant (Gast fuehrt Team B), Stuetzpunkt-Einnahme beim Host -> Leiste/Besitz beim Gast,
// Befehle des Gast-Kommandanten (Karte, Trupp, Taste, Aufheben) wirken beim Host und erscheinen beim Gast, Unterstuetzung ueber den Host,
// Trupps beim Gast, Sprengziel: Gast legt nur mit gehaltener Taste, Stand beim Gast, Trennung stellt alles her.
import { loadChromium, startServer } from './lib.mjs';

const argMap = process.argv.indexOf('--map');
const MAP_ID = argMap > 0 ? process.argv[argMap + 1] : 'frontline-nord';
let failed = 0;
const check = (name, ok, info = '') => { console.log((ok ? 'OK    ' : 'FEHLER ') + name + (info ? ' ' + info : '')); if (!ok) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chromium = await loadChromium();
const srv = await startServer();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-features=WebRtcHideLocalIpsWithMdns'] });
const errors = [];

async function open(label) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 200 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(label + ' PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(label + ' ' + m.text()); });
  await page.goto(`http://127.0.0.1:${srv.port}/index.html?test=1&autostart=1&m=frontlinie&t=8&d=easy&q=low&map=${MAP_ID}&w=sun&cls=assault`);
  await page.waitForFunction(() => window.__game && window.__game.match && window.__game.hud && window.__game.player.alive, null, { timeout: 300000 });
  await page.evaluate(async () => { window.net = await import('/js/net/index.js'); window.sync = await import('/js/net/sync/index.js'); });
  return page;
}

try {
  const H = await open('Host');
  const G = await open('Gast');
  await G.evaluate(() => { window.__game.ai.createBots({ A: 0, B: 0 }, []); });
  check('Beide haben Frontlinie mit Stuetzpunkten', await H.evaluate(() => window.__game.match.frontline?.posts.length === 3) && await G.evaluate(() => window.__game.match.frontline?.posts.length === 3));

  const text = await H.evaluate(async () => { const r = window.net.createRoom({ iceServers: [] }); window.room = r; window.inv = await r.invite(); return window.inv.text; });
  const answer = await G.evaluate(async (t) => { const j = await window.net.joinRoom(t, { iceServers: [] }); j.ready.then((r) => { window.room = r; }); return j.answerText; }, text);
  await H.evaluate((a) => window.inv.accept(a), answer);
  await G.waitForFunction(() => window.room && window.room.peers.size === 1, null, { timeout: 30000 });
  await H.evaluate(() => { window.sync.attachSync(window.__game, window.room); });
  await G.evaluate(() => { window.sync.attachSync(window.__game, window.room); });
  await G.waitForFunction(() => window.__game.net.me === 'p1', null, { timeout: 30000 });
  check('Gast: eigene Frontlinie-Rechnung abgeschaltet', await G.evaluate(() => Object.prototype.hasOwnProperty.call(window.__game.match.frontline, 'update')));

  // ---- Host-Bots ruhigstellen (tot, keine Wiederkehr), damit nur Host und Gast zaehlen
  await H.evaluate(() => { const g = window.__game; for (const b of g.ai.bots) { if (b.alive) g.match.kill(b, null, {}); b.respawnTimer = 1e9; } });
  const gteam = await G.evaluate(() => window.__game.player.team);
  check('Gast ist in Team B', gteam === 'B', gteam);
  await G.waitForFunction(() => window.__game.match.frontline.squads.commanderOf('B') === window.__game.player, null, { timeout: 10000 });
  check('Gast ist Kommandant seines Teams (Gast-Sicht)', true);
  check('Host: Kommandant von B ist der Gast-Avatar', await H.evaluate(() => window.__game.match.frontline.squads.commanderOf('B')?.netId === 'p1'));
  await G.waitForFunction(() => window.__game.match.frontline.squads.list.B.some((s) => s.members.includes(window.__game.player)), null, { timeout: 10000 });
  check('Gast: Trupps vom Host (eigener Spieler in Trupp B)', true);

  // ---- Stuetzpunkt beim Host einnehmen -> Gast sieht Leiste + Besitz
  await G.evaluate(() => { window.__ev = []; for (const n of ['flagCaptured', 'sabotageSpawned', 'sabotageArmed', 'frontlineSupport']) window.__game.events.on(n, (e) => window.__ev.push(n)); });
  await H.evaluate(() => { const g = window.__game, p = g.match.frontline.posts[0]; p.progress = 0.6; g.player.position.set(p.x, p.y + 0.3, p.z); g.player.velocity.set(0, 0, 0); });
  await sleep(1200);
  const mid = await G.evaluate(() => { const p = window.__game.match.frontline.posts[0]; return { pr: p.progress, a: p.count.A }; });
  const hpr = await H.evaluate(() => window.__game.match.frontline.posts[0].progress);
  check('Gast sieht laufende Leiste wie der Host (Host im Radius)', mid.pr > 0.3 && Math.abs(mid.pr - hpr) < 0.2 && mid.a >= 1, JSON.stringify({ ...mid, host: hpr }));
  await H.waitForFunction(() => window.__game.match.frontline.posts[0].owner === 'A', null, { timeout: 60000 });
  await G.waitForFunction(() => window.__game.match.frontline.posts[0].owner === 'A', null, { timeout: 10000 });
  check('Gast sieht Besitzer A und Ereignis', await G.evaluate(() => window.__ev.includes('flagCaptured')));

  // ---- Befehle des Gast-Kommandanten
  const post1 = await G.evaluate(() => { const p = window.__game.match.frontline.posts[1]; return { x: p.x, y: p.y, z: p.z }; });
  const mo = await G.evaluate((pt) => window.__game.match.frontline.command.mapOrder('attack', pt, null), post1);
  check('Gast: Kartenbefehl angenommen (lokal)', !!mo && mo.kind === 'attack');
  await H.waitForFunction(() => { const o = window.__game.ai.S.orders.current.B; return o && o.kind === 'attack' && o.commander && o.target; }, null, { timeout: 10000 });
  const ho = await H.evaluate(() => { const o = window.__game.ai.S.orders.current.B, f = window.__game.match.frontline; return { post: f.posts.indexOf(o.post), x: o.target.x }; });
  check('Host: Befehl des Gastes wirkt (Team B, Ziel Stuetzpunkt 2)', ho.post === 1 && Math.abs(ho.x - post1.x) < 1, JSON.stringify(ho));
  await G.waitForFunction(() => { const o = window.__game.ai.S.orders.current.B; return o && o.kind === 'attack'; }, null, { timeout: 10000 });
  check('Gast: Befehl erscheint in der eigenen Anzeige', true);
  await G.evaluate((pt) => window.__game.match.frontline.command.mapOrder('cover', pt, 'B0'), post1);
  await H.waitForFunction(() => window.__game.ai.S.orders.squadOrder('B0')?.kind === 'cover', null, { timeout: 10000 });
  check('Host: Trupp-Befehl B0 (Deckung)', true);
  await G.waitForFunction(() => window.__game.ai.S.orders.squadOrder('B0')?.kind === 'cover', null, { timeout: 10000 });
  check('Gast: Trupp-Befehl B0 sichtbar (Kommandokarte)', true);
  await G.evaluate(() => window.__game.match.frontline.command.mapCancel(null));
  await H.waitForFunction(() => !window.__game.ai.S.orders.current.B && !window.__game.ai.S.orders.squadOrder('B0'), null, { timeout: 10000 });
  check('Host: Aufheben wirkt', true);
  const kp = await G.evaluate(() => !!window.__game.match.frontline.command.playerOrder('rally'));
  await H.waitForFunction(() => window.__game.ai.S.orders.current.B?.kind === 'rally', null, { timeout: 10000 });
  check('Taste 7 (Sammeln) des Gastes wirkt beim Host', kp);
  const cmdA = await H.evaluate(() => { const g = window.__game; return g.match.frontline.squads.commanderOf('A') === g.player; });
  check('Host bleibt Kommandant von A', cmdA);
  const hostTry = await H.evaluate(() => { const g = window.__game, o = g.ai.S.orders.current.B; return o.kind; });
  check('Host-Befehle von B nicht ueberschrieben (Bot-Kommandant aus)', hostTry === 'rally');

  // ---- Unterstuetzung ueber den Host
  await H.evaluate(() => { window.__game.match.time += 181; });   // erste Unterstuetzung gibt es erst nach 180 s
  await sleep(800);
  const sp = await G.evaluate((pt) => window.__game.match.frontline.command.playerSupport('smoke', pt), post1);
  check('Gast: Rauch angefordert', sp === true);
  await H.waitForFunction(() => window.__game.match.frontline.support.active.some((e) => e.kind === 'smoke' && e.team === 'B'), null, { timeout: 10000 });
  check('Host: Rauch von Team B laeuft', true);
  await G.waitForFunction(() => window.__game.match.frontline.support.active.some((e) => e.kind === 'smoke') && window.__game.match.frontline.support.left('B') > 100, null, { timeout: 10000 });
  check('Gast: Rauch sichtbar + Wartezeit vom Host', true);
  const again = await G.evaluate((pt) => window.__game.match.frontline.command.playerSupport('artillery', pt), post1);
  check('Gast: zweite Unterstuetzung gesperrt', again === false);

  // ---- Sprengziel: Host erzeugt am Stuetzpunkt 1 (Besitzer A), Gast (B) legt nur mit Taste
  await H.evaluate(() => { const g = window.__game, f = g.match.frontline; g.player.position.set(f.posts[2].x, f.posts[2].y + 0.3, f.posts[2].z); f.sabotage.wait = 0; });
  await H.waitForFunction(() => window.__game.match.frontline.sabotage.active, null, { timeout: 10000 });
  const site = await H.evaluate(() => { const s = window.__game.match.frontline.sabotage; return { x: s.x, y: s.y, z: s.z, att: s.attacker, post: window.__game.match.frontline.posts.indexOf(s.post) }; });
  check('Host: Sprengziel bei Stuetzpunkt 1, Angreifer B', site.att === 'B' && site.post === 0, JSON.stringify(site));
  await G.waitForFunction(() => window.__game.match.frontline.sabotage.active, null, { timeout: 10000 });
  const gs = await G.evaluate(() => { const s = window.__game.match.frontline.sabotage; return { x: s.x, z: s.z, att: s.attacker }; });
  check('Gast sieht Sprengziel am gleichen Ort', Math.abs(gs.x - site.x) < 0.05 && gs.att === 'B' && (await G.evaluate(() => window.__ev.includes('sabotageSpawned'))));
  await G.evaluate((s) => { const g = window.__game; g.player.position.set(s.x + 0.5, s.y + 0.2, s.z); g.player.velocity.set(0, 0, 0); }, site);
  await sleep(2500);
  const noUse = await H.evaluate(() => { const s = window.__game.match.frontline.sabotage; return { plant: s.plant, att: s.near.att }; });
  check('Host: Gast steht am Ziel, ohne Taste kein Legen', noUse.att >= 1 && noUse.plant === 0, JSON.stringify(noUse));
  await G.evaluate(() => { const st = window.__game.input.state; st.useTouch = true; st.useHeld = true; });
  await H.waitForFunction(() => window.__game.match.frontline.sabotage.armed, null, { timeout: 90000 });   // Spielzeit laeuft mit SwiftShader langsam
  check('Host: Gast hat die Ladung gelegt (Taste gehalten)', true);
  await G.waitForFunction(() => window.__game.match.frontline.sabotage.armed && window.__ev.includes('sabotageArmed'), null, { timeout: 10000 });
  const fz = await G.evaluate(() => window.__game.match.frontline.sabotage.fuse);
  check('Gast sieht scharfe Ladung + Zuender', fz > 20 && fz <= 30, String(fz));
  await G.evaluate(() => { const st = window.__game.input.state; st.useTouch = false; st.useHeld = false; });

  // ---- Trennung
  await G.evaluate(() => window.__game.net.detach());
  check('Gast: Frontlinie-Haken entfernt', await G.evaluate(() => { const f = window.__game.match.frontline; return !Object.prototype.hasOwnProperty.call(f, 'update') && typeof f.command.mapOrder === 'function'; }));
  await H.evaluate(() => window.__game.net.detach());
  check('Host: Kommandant wieder normal', await H.evaluate(() => window.__game.match.frontline.squads.commanderOf('A') === window.__game.player));
} catch (e) {
  console.log('FEHLER Testabbruch', e.message); failed++;
}
const real = errors.filter((e) => !/Failed to load resource|favicon/.test(e));
check('Keine Konsolenfehler', real.length === 0, real.slice(0, 4).join(' | '));
await browser.close(); srv.close && srv.close();
console.log(failed ? `${failed} FEHLER` : 'ALLES OK');
process.exit(failed ? 1 : 0);
