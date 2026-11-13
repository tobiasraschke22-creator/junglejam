// Zwei-Browser-Test Multiplayer E5: Eroberung ueber das Netz + Interessenbereich der Posen + Panzer-Schuss-Anzeige.
// Aufruf: NODE_PATH=$(npm root -g) node game/tools/conqsync-test.mjs
// Prueft: Gast hat Flaggen/Tickets vom Host (eigene Rechnung abgeschaltet), Einnahme beim Host erscheint beim Gast (Besitzer, Ereignis,
// Fortschritt), Tickets, Panzer-Schuss ('tank') kommt als Effekt an, Posen-Filter (nah 15 Hz, fern 3 Hz, tot = alles), saubere Trennung.
import { loadChromium, startServer } from './lib.mjs';
import { broadcastPoses } from '../js/net/sync/poses.js';

let failed = 0;
const check = (name, ok, info = '') => { console.log((ok ? 'OK    ' : 'FEHLER ') + name + (info ? ' ' + info : '')); if (!ok) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- Posen-Filter (reine Logik, ohne Browser)
{
  const sent = new Map();
  const mk = (id, x, z) => [id, x, 0, z, 0, 0, 0, 0, 0, 1.8, 0, 'rifle'];
  const S = {
    ctx: { player: null }, botSync: { poses: () => [mk('b0', 10, 0), mk('b1', 400, 0), mk('b2', 0, 500)] },
    reg: { avatars: [], get: (id) => (id === 'p1' ? { alive: S.alive, position: { x: 0, z: 0 } } : null) },
    room: { peers: new Map([['p1', 1]]), send: (peer, m) => { sent.set('n', (sent.get('n') || []).concat([m.l.map((e) => e[0])])); } },
    alive: true, t: 0, now: () => (S.t += 1 / 15),
  };
  for (let i = 0; i < 30; i++) broadcastPoses(S);
  const count = (id) => sent.get('n').filter((l) => l.includes(id)).length;
  check('Posen-Filter: naher Bot jede Runde (30 von 30)', count('b0') === 30, String(count('b0')));
  check('Posen-Filter: ferne Bots ca. alle 0,25 s (8 von 30)', count('b1') === 8 && count('b2') === 8, count('b1') + '/' + count('b2'));
  S.alive = false; sent.set('n', []);
  for (let i = 0; i < 10; i++) broadcastPoses(S);
  check('Posen-Filter: toter Gast (Zuschauer) bekommt alles', count('b1') === 10 && count('b2') === 10);
}

const chromium = await loadChromium();
const srv = await startServer();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-features=WebRtcHideLocalIpsWithMdns'] });
const errors = [];

async function open(label, mode) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 200 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(label + ' PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(label + ' ' + m.text()); });
  await page.goto(`http://127.0.0.1:${srv.port}/index.html?test=1&autostart=1&m=${mode}&t=1&d=easy&q=low&map=jungle&w=sun&cls=assault`);
  await page.waitForFunction(() => window.__game && window.__game.match && window.__game.hud && window.__game.player.alive, null, { timeout: 240000 });
  await page.evaluate(async () => { window.net = await import('/js/net/index.js'); window.sync = await import('/js/net/sync/index.js'); });
  return page;
}

try {
  const H = await open('Host', 'conquest');
  const G = await open('Gast', 'conquest');
  await G.evaluate(() => window.__game.ai.createBots({ A: 0, B: 0 }, []));      // Gast ohne lokale Bots (wie im Mehrspieler)
  check('Beide haben Eroberung mit Flaggen', await H.evaluate(() => !!window.__game.match.conquest && window.__game.match.conquest.flags.length >= 3) && await G.evaluate(() => !!window.__game.match.conquest));

  const text = await H.evaluate(async () => { const r = window.net.createRoom({ iceServers: [] }); window.room = r; window.inv = await r.invite(); return window.inv.text; });
  const answer = await G.evaluate(async (t) => { const j = await window.net.joinRoom(t, { iceServers: [] }); j.ready.then((r) => { window.room = r; }); return j.answerText; }, text);
  await H.evaluate((a) => window.inv.accept(a), answer);
  await G.waitForFunction(() => window.room && window.room.peers.size === 1, null, { timeout: 30000 });
  await H.evaluate(() => { window.sync.attachSync(window.__game, window.room); });
  await G.evaluate(() => { window.sync.attachSync(window.__game, window.room); });
  await G.waitForFunction(() => window.__game.net.me === 'p1', null, { timeout: 30000 });
  check('Gast: eigene Eroberungs-Rechnung abgeschaltet', await G.evaluate(() => Object.prototype.hasOwnProperty.call(window.__game.match.conquest, 'update')));

  // ---- Tickets laufen vom Host zum Gast
  await H.evaluate(() => { const c = window.__game.match.conquest; c.tickets.A = 150; c.tickets.B = 177; });
  await G.waitForFunction(() => { const t = window.__game.match.conquest.tickets; return t.A === 150 && t.B === 177; }, null, { timeout: 15000 }).catch(() => {});
  const tk = await G.evaluate(() => ({ ...window.__game.match.conquest.tickets }));
  check('Tickets beim Gast gleich wie beim Host', tk.A === 150 && tk.B === 177, JSON.stringify(tk));

  // ---- Flagge beim Host einnehmen -> beim Gast gleich
  const hteam = await H.evaluate(() => window.__game.player.team);
  await G.evaluate(() => { window.__flagEv = []; window.__game.events.on('flagCaptured', (e) => window.__flagEv.push([e.flag.id, e.team])); });
  await H.evaluate(() => {
    const g = window.__game, c = g.match.conquest, f = c.flags[0], p = g.player;
    for (const b of g.ai.bots) b.alive && g.match.kill(b, null, {});
    f.progress = f.owner ? f.progress : 0.9;
    p.position.set(f.x, f.y + 0.3, f.z); p.velocity.set(0, 0, 0);
  });
  await H.waitForFunction(() => window.__game.match.conquest.flags[0].owner, null, { timeout: 60000 });
  const owner = await H.evaluate(() => window.__game.match.conquest.flags[0].owner);
  check('Host hat die Flagge eingenommen', owner === hteam, owner);
  await G.waitForFunction((o) => window.__game.match.conquest.flags[0].owner === o, owner, { timeout: 10000 });
  check('Gast sieht Besitzer der Flagge', true);
  await sleep(800);
  const gf = await G.evaluate(() => { const f = window.__game.match.conquest.flags[0]; return { p: f.progress, a: f.count.A, b: f.count.B, ev: window.__flagEv }; });
  check('Gast: Fortschritt nahe voll', Math.abs(Math.abs(gf.p) - 1) < 0.15, JSON.stringify(gf));
  check('Gast: Ereignis flagCaptured mit richtigem Team', gf.ev.some((e) => e[1] === owner), JSON.stringify(gf.ev));
  check('Gast: Anzahl in der Zone stimmt (Host-Spieler)', (hteam === 'A' ? gf.a : gf.b) >= 1, JSON.stringify(gf));

  // ---- Panzer-Schuss: Anzeige beim Gast
  await G.evaluate(() => { window.__tank = 0; window.__game.events.on('shot', (e) => { if (e.weapon === 'tank') window.__tank++; }); });
  await H.evaluate(() => { const g = window.__game, p = g.player.position, V = p.clone().constructor; g.events.emit('shot', { shooter: g.player, weapon: 'tank', origin: new V(p.x, p.y + 2, p.z), dir: new V(1, 0, 0) }); });
  await sleep(1200);
  check('Panzer-Schuss kommt als Effekt beim Gast an', (await G.evaluate(() => window.__tank)) === 1);

  // ---- Rundenende mit Tickets
  await H.evaluate(() => { const c = window.__game.match.conquest; c.tickets.B = 0; c.tickets.A = 40; });
  await G.waitForFunction(() => window.__game.match.over, null, { timeout: 15000 });
  const win = await G.evaluate(() => ({ w: window.__game.match.winner, t: { ...window.__game.match.conquest.tickets } }));
  const hw = await H.evaluate(() => window.__game.match.winner);
  check('Gast: Rundenende, Sieger wie beim Host', win.w === hw && hw === 'A', JSON.stringify([win, hw]));

  // ---- Trennung: Eroberung des Gastes wieder normal
  await G.evaluate(() => window.__game.net.detach());
  check('Gast: Conquest-Haken entfernt', await G.evaluate(() => !Object.prototype.hasOwnProperty.call(window.__game.match.conquest, 'update')));
  await H.evaluate(() => window.__game.net.detach());
} catch (e) {
  console.log('FEHLER Testabbruch', e.message); failed++;
}
const real = errors.filter((e) => !/Failed to load resource|favicon/.test(e));
check('Keine Konsolenfehler', real.length === 0, real.slice(0, 4).join(' | '));
await browser.close(); srv.close && srv.close();
console.log(failed ? `${failed} FEHLER` : 'ALLES OK');
process.exit(failed ? 1 : 0);
