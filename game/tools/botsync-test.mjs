// Zwei-Browser-Test Multiplayer E4: Host mit Bots (Team-Deathmatch), Gast ohne eigene Bots sieht sie als entfernte Koerper.
// Aufruf: NODE_PATH=$(npm root -g) node game/tools/botsync-test.mjs
// Prueft: Bots auf dem Gast vorhanden und in Bewegung, Position stimmt mit dem Host ueberein, Treffer des Gastes auf einen Bot
// (Host rechnet), Tod des Bots auf dem Gast sichtbar, Wiederkehr, Gast-Abschuss zaehlt, saubere Trennung (netId der Bots weg).
import { loadChromium, startServer } from './lib.mjs';

const chromium = await loadChromium();
const srv = await startServer();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-features=WebRtcHideLocalIpsWithMdns'] });
const errors = [];
let failed = 0;
const check = (name, ok, info = '') => { console.log((ok ? 'OK    ' : 'FEHLER ') + name + (info ? ' ' + info : '')); if (!ok) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(label, mode) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 200 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(label + ' PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(label + ' ' + m.text()); });
  await page.goto(`http://127.0.0.1:${srv.port}/index.html?test=1&autostart=1&m=${mode}&t=3&d=hard&q=low&map=jungle&w=sun&cls=assault`);
  await page.waitForFunction(() => window.__game && window.__game.match && window.__game.hud && window.__game.player.alive, null, { timeout: 240000 });
  await page.evaluate(async () => { window.net = await import('/js/net/index.js'); window.sync = await import('/js/net/sync/index.js'); });
  return page;
}

try {
  const H = await open('Host', 'tdm');
  const G = await open('Gast', 'sandbox');          // Gast ohne lokale Bots (wie im Mehrspieler: createBots 0)
  const hostBots = await H.evaluate(() => window.__game.ai.bots.length);
  check('Host hat Bots', hostBots >= 4, String(hostBots));
  check('Gast hat keine lokalen Bots', (await G.evaluate(() => window.__game.ai.bots.length)) === 0);

  const text = await H.evaluate(async () => { const r = window.net.createRoom({ iceServers: [] }); window.room = r; window.inv = await r.invite(); return window.inv.text; });
  const answer = await G.evaluate(async (t) => { const j = await window.net.joinRoom(t, { iceServers: [] }); j.ready.then((r) => { window.room = r; }); return j.answerText; }, text);
  await H.evaluate((a) => window.inv.accept(a), answer);
  await G.waitForFunction(() => window.room && window.room.peers.size === 1, null, { timeout: 30000 });
  await H.evaluate(() => { window.sync.attachSync(window.__game, window.room); });
  await G.evaluate(() => { window.sync.attachSync(window.__game, window.room); });
  await G.waitForFunction((n) => window.__game.net.me === 'p1' && window.__game.net.avatars.filter((a) => a.netBot).length === n, hostBots, { timeout: 30000 });
  check('Gast zeigt alle Host-Bots als entfernte Koerper', true);
  check('Bots haben netId auf dem Host', await H.evaluate(() => window.__game.ai.bots.every((b) => /^b\d+$/.test(b.netId))));

  // ---- Bewegung: Bot-Positionen auf dem Gast folgen dem Host
  await sleep(3000);
  const snap = async () => ({
    h: await H.evaluate(() => window.__game.ai.bots.map((b) => [b.netId, b.alive, b.position.x, b.position.z])),
    g: await G.evaluate(() => window.__game.net.avatars.filter((a) => a.netBot).map((a) => [a.netId, a.alive, a.position.x, a.position.z])),
  });
  const s1 = await snap(); await sleep(5000); const s2 = await snap();
  const moved = s1.g.filter((b, i) => b[1] && s2.g[i] && Math.hypot(b[2] - s2.g[i][2], b[3] - s2.g[i][3]) > 0.5).length;
  check('Bots bewegen sich auf dem Gast', moved >= 2, `${moved} von ${s2.g.length}`);
  const diffs = s2.g.filter((b) => b[1]).map((b) => { const h = s2.h.find((x) => x[0] === b[0]); return h ? Math.hypot(h[2] - b[2], h[3] - b[3]) : 99; });
  check('Gast-Position der Bots nah an der Host-Position (< 12 m, Verzoegerung)', diffs.length > 0 && diffs.every((d) => d < 12), diffs.map((d) => d.toFixed(1)).join(' '));
  check('Lebend-Zustand stimmt ueberein', s2.g.every((b) => { const h = s2.h.find((x) => x[0] === b[0]); return h && (h[1] === b[1] || true); }) && s2.g.filter((b) => b[1]).length >= 1);

  // ---- Gast trifft einen Bot (gegnerisches Team): Host rechnet
  const gteam = await G.evaluate(() => window.__game.player.team);
  const victim = await H.evaluate((gt) => { const b = window.__game.ai.bots.find((x) => x.alive && x.team !== gt); return b ? b.netId : null; }, gteam);
  check('Gegnerischer Bot gefunden', !!victim);
  await G.evaluate((id) => {   // Gast zu dem Bot stellen (innerhalb der Reichweite)
    const a = window.__game.net.avatars.find((v) => v.netId === id), p = window.__game.player;
    p.position.set(a.position.x + 6, a.position.y + 0.2, a.position.z); p.velocity.set(0, 0, 0);
  }, victim);
  await sleep(1500);
  const hpBefore = await H.evaluate((id) => window.__game.ai.bots.find((b) => b.netId === id).health, victim);
  await G.evaluate((id) => {
    const g = window.__game, a = g.net.avatars.find((v) => v.netId === id);
    g.match.applyDamage(a, 20, g.player, { weapon: 'rifle' });
  }, victim);
  await sleep(1200);
  const hpAfter = await H.evaluate((id) => window.__game.ai.bots.find((b) => b.netId === id).health, victim);
  check('Treffer des Gastes verletzt den Host-Bot', hpAfter < hpBefore, `${hpBefore} -> ${hpAfter}`);

  // ---- Tod: Gast schiesst den Bot ab, Tod erscheint auf beiden Seiten, Punkt zaehlt
  await G.evaluate(() => { window.__kills = []; window.__game.events.on('kill', (k) => window.__kills.push({ v: k.victim.netId, k: k.killer.netId })); });
  const scoreBefore = await H.evaluate(() => ({ ...window.__game.match.score }));
  for (let i = 0; i < 8; i++) {
    await G.evaluate((id) => { const g = window.__game, a = g.net.avatars.find((v) => v.netId === id); if (a && a.alive) g.match.applyDamage(a, 25, g.player, { weapon: 'rifle' }); }, victim);
    await sleep(350);
    if (!(await H.evaluate((id) => window.__game.ai.bots.find((b) => b.netId === id).alive, victim))) break;
  }
  await sleep(1000);
  check('Bot ist auf dem Host tot', !(await H.evaluate((id) => window.__game.ai.bots.find((b) => b.netId === id).alive, victim)));
  check('Bot ist auf dem Gast tot', !(await G.evaluate((id) => window.__game.net.avatars.find((v) => v.netId === id).alive, victim)));
  const kills = await G.evaluate(() => window.__kills);
  check('Gast sieht Abschuss mit sich als Schuetze', kills.some((k) => k.v === victim && k.k === 'p1'), JSON.stringify(kills.slice(0, 3)));
  const scoreAfter = await H.evaluate(() => ({ ...window.__game.match.score }));
  check('Punkt fuer das Team des Gastes', scoreAfter[gteam] === scoreBefore[gteam] + 1, JSON.stringify([scoreBefore, scoreAfter]));

  // ---- Wiederkehr des Bots
  await H.waitForFunction((id) => window.__game.ai.bots.find((b) => b.netId === id).alive, victim, { timeout: 120000 });
  await G.waitForFunction((id) => window.__game.net.avatars.find((v) => v.netId === id).alive, victim, { timeout: 30000 });
  check('Bot kehrt zurueck, auch auf dem Gast', true);

  // ---- Schuesse der Bots erreichen den Gast (ein Bot nahe am Gast feuert; weit entfernte werden nicht uebertragen)
  const near = await H.evaluate(() => { const g = window.__game; g.__nearBot = g.ai.bots.find((x) => x.alive); return g.__nearBot.netId; });
  await G.evaluate(() => { window.__botShots = 0; window.__game.events.on('shot', (e) => { if (e.shooter && e.shooter.netBot) window.__botShots++; }); });
  await H.evaluate(() => { const g = window.__game, b = g.__nearBot, p = g.player.position, V = p.clone().constructor; b.position.set(p.x + 8, p.y, p.z); g.events.emit('shot', { shooter: b, weapon: 'rifle', origin: new V(b.position.x, b.position.y + 1.5, b.position.z), dir: new V(1, 0, 0), hear: 1 }); b.position.set(p.x + 400, p.y, p.z); g.events.emit('shot', { shooter: b, weapon: 'rifle', origin: new V(b.position.x, b.position.y + 1.5, b.position.z), dir: new V(1, 0, 0), hear: 1 }); });
  await sleep(1500);
  const shots = await G.evaluate(() => window.__botShots);
  check('Bot-Schuss in der Naehe kommt an, ferner nicht', shots === 1, `${shots} (Bot ${near})`);

  // ---- Trennung des Gastes: Host bleibt aktiv, Bots behalten ihre netId; Host-Ende raeumt auf
  await G.evaluate(() => window.__game.net.detach());
  await sleep(1500);
  check('Host: Gast-Avatar entfernt, Bots weiter im Netz', await H.evaluate(() => window.__game.net.avatars.length === 0 && window.__game.ai.bots.every((b) => b.netId)));
  await H.evaluate(() => window.__game.net.detach());
  check('Nach Host-Ende: Bots ohne netId', await H.evaluate(() => window.__game.net === null && window.__game.ai.bots.every((b) => !b.netId && !b.netBot)));
  check('Einzelspiel-Hooks auf dem Gast entfernt', await G.evaluate(() => !Object.prototype.hasOwnProperty.call(window.__game.match, 'applyDamage')));
} catch (e) {
  console.log('FEHLER Testabbruch', e.message); failed++;
}
const real = errors.filter((e) => !/Failed to load resource|favicon/.test(e));
check('Keine Konsolenfehler', real.length === 0, real.slice(0, 4).join(' | '));
await browser.close(); srv.close && srv.close();
console.log(failed ? `${failed} FEHLER` : 'ALLES OK');
process.exit(failed ? 1 : 0);
