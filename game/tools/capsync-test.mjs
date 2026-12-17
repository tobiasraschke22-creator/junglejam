// Zwei-Browser-Test Multiplayer E7: Gefangennahme + Sandkasten (Explosionen) ueber das Netz.
// Aufruf: NODE_PATH=$(npm root -g) node game/tools/capsync-test.mjs
// Gefangennahme: Gast hat eigene Modus-Logik abgeschaltet, Gefangener des Host-Spielers ist beim Gast sichtbar und folgt dem Traeger,
// Abgabe in der Basis = Punkt auch beim Gast, Ablegen = Gefangener bleibt liegen.
// Sandkasten: Explosion des Host erscheint beim Gast (Ereignis + Krater), Explosion des Gastes beim Host (Krater, Urheber bekommt sie nicht zurueck).
import { loadChromium, startServer } from './lib.mjs';

let failed = 0;
const check = (name, ok, info = '') => { console.log((ok ? 'OK    ' : 'FEHLER ') + name + (info ? ' ' + info : '')); if (!ok) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chromium = await loadChromium();
const srv = await startServer();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-features=WebRtcHideLocalIpsWithMdns'] });
const errors = [];
const opened = [];

async function open(label, mode) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 200 } });
  opened.push(ctx);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(label + ' PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(label + ' ' + m.text()); });
  // This scenario creates its own single opponent after both pages are ready.
  // Provide a test-only empty roster instead of relying on an invalid select value producing NaN.
  await page.route(/\/index\.html\?/,async route=>{
    const response=await route.fetch();
    const html=await response.text();
    await route.fulfill({response,body:html.replace('<select id="opt-teamsize">','<select id="opt-teamsize"><option value="0">Empty test roster</option>')});
  });
  await page.goto(`http://127.0.0.1:${srv.port}/index.html?test=1&autostart=1&m=${mode}&t=0&d=easy&q=low&map=jungle&w=sun&cls=assault`);
  await page.waitForFunction(() => window.__game && window.__game.match && window.__game.hud && window.__game.player.alive, null, { timeout: 240000 });
  const initial=await page.evaluate(()=>window.__game.ai.bots.length);
  if(initial!==0)throw Error(label+' unexpected initial bots: '+initial);
  await page.evaluate(async () => { window.net = await import('/js/net/index.js'); window.sync = await import('/js/net/sync/index.js'); });
  return page;
}

async function pair(mode) {
  const H = await open('Host-' + mode, mode), G = await open('Gast-' + mode, mode);

  await H.evaluate(() => { window.__game.ai.createBots({ A: 0, B: 1 }, ['Gegner']); });
  const text = await H.evaluate(async () => { const r = window.net.createRoom({ iceServers: [] }); window.room = r; window.inv = await r.invite(); return window.inv.text; });
  const answer = await G.evaluate(async (t) => { const j = await window.net.joinRoom(t, { iceServers: [] }); j.ready.then((r) => { window.room = r; }); return j.answerText; }, text);
  await H.evaluate((a) => window.inv.accept(a), answer);
  await G.waitForFunction(() => window.room && window.room.peers.size === 1, null, { timeout: 30000 });
  await H.evaluate(() => { window.sync.attachSync(window.__game, window.room); });
  await G.evaluate(() => { window.sync.attachSync(window.__game, window.room); });
  await G.waitForFunction(() => window.__game.net.me === 'p1', null, { timeout: 30000 });
  return [H, G];
}

try {
  // ---------------- Gefangennahme
  let [H, G] = await pair('capture');
  check('Gast: eigene Gefangennahme-Logik abgeschaltet', await G.evaluate(() => { const c = window.__game.gameplay.capture; return !!c && Object.prototype.hasOwnProperty.call(c, 'update'); }));
  await G.waitForFunction(() => { const r = window.__game.net.S.reg.get("b0"); return !!r && r.isRemote; }, null, { timeout: 30000 });
  const hteam = await H.evaluate(() => window.__game.player.team);
  await H.evaluate(() => { const g = window.__game, bot = g.ai.bots.find((b) => b.netId === 'b0'); if (!bot.alive) g.match.respawn(bot); });
  await G.waitForFunction(() => window.__game.net.S.reg.get('b0').alive, null, { timeout: 15000 });
  await H.evaluate(() => {
    const g = window.__game, bot = g.ai.bots.find((b) => b.netId === 'b0');
    g.match.kill(bot, g.player, { weapon: 'rifle' });
  });
  await G.waitForFunction(() => !window.__game.net.S.reg.get('b0').alive, null, { timeout: 10000 });
  // Move outside the delivery radius BEFORE picking up, in the same frame.
  const got = await H.evaluate(async () => {
    const { BASES } = await import('/js/world/layout.js');
    const g = window.__game, p = g.player, b = BASES[p.team];
    const x = b.x + (b.x > 0 ? -14 : 14);
    p.position.set(x, g.physics.heightAt(x, b.z) + 0.1, b.z);
    p.velocity.set(0, 0, 0);
    return g.gameplay.capture.pickUp(g.ai.bots.find(a => a.netId === 'b0'));
  });
  check('Host: Gefangener aufgenommen', got === true);
  await G.waitForFunction(() => { const g = window.__game, a = g.net.S.reg.get('b0'), h = g.net.S.reg.get('host'); return a && h && !a.alive && Math.hypot(a.position.x - h.position.x, a.position.z - h.position.z) < 3; }, null, { timeout: 15000 }).catch(() => {});
  const near = await G.evaluate(async () => {
    const g = window.__game, a = g.net.S.reg.get('b0'), h = g.net.S.reg.get('host');
    return { alive: a.alive, vis: a.mesh.visible, d: Math.hypot(a.position.x - h.position.x, a.position.z - h.position.z), host: [h.position.x, h.position.z] };
  });
  const hostPos = await H.evaluate(() => { const p = window.__game.player.position; return [p.x, p.z]; });
  check('Gast: Gefangener liegt (tot) und ist sichtbar', !near.alive && near.vis, JSON.stringify(near));
  const dHost = Math.hypot(near.host[0] - hostPos[0], near.host[1] - hostPos[1]);
  check('Gast: Gefangener folgt dem Traeger (< 3 m)', near.d < 3 && dHost < 3, JSON.stringify({ near, dHost }));
  // Abgabe in der Basis
  await H.evaluate(async () => {
    const { BASES } = await import('/js/world/layout.js');
    const g = window.__game, p = g.player, b = BASES[p.team];
    p.position.set(b.x, g.physics.heightAt(b.x, b.z) + 0.1, b.z); p.velocity.set(0, 0, 0);
  });
  await G.waitForFunction((t) => window.__game.match.score[t] === 1, hteam, { timeout: 10000 });
  check('Gast: Punkt fuer die Abgabe angezeigt', true);
  check('Host: Punkt und Gefangener weg', await H.evaluate(() => window.__game.gameplay.capture.prisoner === null && window.__game.match.score[window.__game.player.team] === 1));
  // zweiter Gefangener, ablegen
  await sleep(1500);
  await H.evaluate(() => {
    const g = window.__game, bot = g.ai.bots.find((b) => b.netId === 'b0');
    if (!bot.alive) g.match.respawn(bot);
  });
  await G.waitForFunction(() => window.__game.net.S.reg.get('b0').alive, null, { timeout: 15000 });
  await H.evaluate(() => { const g = window.__game, bot = g.ai.bots.find((b) => b.netId === 'b0'); g.match.kill(bot, g.player, { weapon: 'rifle' }); });
  await G.waitForFunction(() => !window.__game.net.S.reg.get('b0').alive, null, { timeout: 10000 });
  await H.evaluate(() => { const g = window.__game, p = g.player; p.position.z += 40 * (p.position.z < 0 ? 1 : -1); p.position.y = g.physics.heightAt(p.position.x, p.position.z) + 0.1; g.gameplay.capture.pickUp(g.ai.bots.find((x) => x.netId === 'b0')); });
  await G.waitForFunction(() => { const g = window.__game, a = g.net.S.reg.get('b0'), h = g.net.S.reg.get('host'); return Math.hypot(a.position.x - h.position.x, a.position.z - h.position.z) < 3; }, null, { timeout: 15000 });
  await H.evaluate(() => window.__game.gameplay.capture.drop('x'));
  const hb = await H.evaluate(() => { const b = window.__game.ai.bots.find((x) => x.netId === 'b0'); return { x: b.position.x, z: b.position.z }; });
  const ok = await G.waitForFunction(({ x, z }) => { const a = window.__game.net.S.reg.get('b0'); return !a.alive && Math.hypot(a.position.x - x, a.position.z - z) < 2; }, hb, { timeout: 15000 }).then(() => true, () => false);
  check('Ablegen: Gefangener bleibt beim Gast an der Host-Position liegen', ok, JSON.stringify(hb));
  await G.evaluate(() => window.__game.net.detach());
  const restored = await G.evaluate(() => {
    const g = window.__game, c = g.gameplay.capture;
    try { c.update(0.016); return typeof c.update === 'function' && typeof c.pickUp === 'function' && typeof g.gameplay.update === 'function' ? (g.gameplay.update(0.016), true) : false; } catch (e) { return String(e); }
  });
  check('Gast: Capture-Haken wiederhergestellt (update/pickUp Funktionen, Aufruf ohne Fehler)', restored === true, String(restored));
  await H.evaluate(() => window.__game.net.detach());
  for (const c of opened.splice(0)) await c.close();

  // ---------------- Sandkasten
  [H, G] = await pair('sandbox');
  const spot = await H.evaluate(() => { const p = window.__game.player.position; return { x: p.x + 20, z: p.z + 10 }; });
  const probe = (P) => P.evaluate(({ x, z }) => window.__game.physics.heightAt(x, z), spot);
  await G.evaluate(() => { window.__ex = 0; window.__game.events.on('explosion', () => window.__ex++); });
  await H.evaluate(() => { window.__ex = 0; window.__game.events.on('explosion', () => window.__ex++); });
  const h0 = await probe(H), g0 = await probe(G);
  await H.evaluate(async ({ x, z }) => {
    const g = window.__game, V = g.player.position.clone().constructor;
    g.weapons.explode(new V(x, g.physics.heightAt(x, z) + 0.2, z), 6, 0, null, { structure: 100 });
  }, spot);
  await G.waitForFunction(() => window.__ex >= 1, null, { timeout: 10000 });
  for (const P of [H, G]) await P.waitForFunction(({ x, z, h }) => window.__game.physics.heightAt(x, z) < h - 0.05, { ...spot, h: h0 }, { timeout: 20000 }).catch(() => {});
  const h1 = await probe(H), g1 = await probe(G);
  check('Host-Explosion: Gast spielt sie nach (1 Ereignis, kein Echo)', (await G.evaluate(() => window.__ex)) === 1 && (await H.evaluate(() => window.__ex)) === 1);
  check('Host-Explosion: Krater bei Host und Gast', h1 < h0 - 0.05 && g1 < g0 - 0.05, JSON.stringify({ h0, h1, g0, g1 }));
  // Explosion des Gastes
  const spot2 = await H.evaluate(() => { const p = window.__game.player.position; return { x: p.x - 20, z: p.z - 10 }; });
  const hh0 = await H.evaluate(({ x, z }) => window.__game.physics.heightAt(x, z), spot2);
  await G.evaluate(async ({ x, z }) => {
    const g = window.__game, V = g.player.position.clone().constructor;
    g.weapons.explode(new V(x, g.physics.heightAt(x, z) + 0.2, z), 6, 0, g.player, { structure: 100 });
  }, spot2);
  await H.waitForFunction(() => window.__ex >= 2, null, { timeout: 10000 });
  await H.waitForFunction(({ x, z, h }) => window.__game.physics.heightAt(x, z) < h - 0.05, { ...spot2, h: hh0 }, { timeout: 20000 }).catch(() => {});
  const hh1 = await H.evaluate(({ x, z }) => window.__game.physics.heightAt(x, z), spot2);
  check('Gast-Explosion: Host spielt sie nach, Krater beim Host', hh1 < hh0 - 0.05, JSON.stringify({ hh0, hh1 }));
  check('Gast-Explosion: kommt nicht an den Gast zurueck (2 Ereignisse)', (await G.evaluate(() => window.__ex)) === 2);
  await G.evaluate(() => window.__game.net.detach());
  await H.evaluate(() => window.__game.net.detach());
} catch (e) {
  console.log('FEHLER Testabbruch', e.stack); failed++;
}
const real = errors.filter((e) => !/Failed to load resource|favicon/.test(e));
check('Keine Konsolenfehler', real.length === 0, real.slice(0, 4).join(' | '));
await browser.close(); srv.close && srv.close();
console.log(failed ? `${failed} FEHLER` : 'ALLES OK');
process.exit(failed ? 1 : 0);
