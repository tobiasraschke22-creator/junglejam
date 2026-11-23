// Zwei-Browser-Test der Spiel-Synchronisation (js/net/sync/): Host und Gast im Sandkasten, Pose, Schuesse, Schaden, Tod, Respawn.
// Aufruf: NODE_PATH=$(npm root -g) node game/tools/sync-test.mjs
// Prueft: Gast sieht die Bewegung des Hosts (Interpolation), Host-Schuss trifft den Gast (gleicher Schaden auf beiden Seiten),
// Gast-Schuss laeuft ueber den Host, uebertriebene Treffer-Meldungen werden gekappt, Tod + Respawn, saubere Trennung.
import { loadChromium, startServer } from './lib.mjs';

const chromium = await loadChromium();
const srv = await startServer();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-features=WebRtcHideLocalIpsWithMdns'] });
const errors = [];
let failed = 0;
const check = (name, ok, info = '') => { console.log((ok ? 'OK    ' : 'FEHLER ') + name + (info ? ' ' + info : '')); if (!ok) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(label) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 200 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(label + ' PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(label + ' ' + m.text()); });
  await page.goto(`http://127.0.0.1:${srv.port}/index.html?test=1&autostart=1&m=sandbox&q=low&map=jungle&w=sun&cls=assault`);
  await page.waitForFunction(() => window.__game && window.__game.match && window.__game.hud && window.__game.player.alive, null, { timeout: 240000 });
  await page.evaluate(async () => { window.net = await import('/js/net/index.js'); window.sync = await import('/js/net/sync/index.js'); });
  return page;
}

try {
  const [H, G] = [await open('Host'), await open('Gast')];

  // ---- Verbindung (ohne Server: Einladung/Antwort kopieren), nur lokales Netz
  const text = await H.evaluate(async () => { const r = window.net.createRoom({ iceServers: [] }); window.room = r; window.inv = await r.invite(); return window.inv.text; });
  const answer = await G.evaluate(async (t) => { const j = await window.net.joinRoom(t, { iceServers: [] }); window.j = j; j.ready.then((r) => { window.room = r; }); return j.answerText; }, text);
  await H.evaluate((a) => window.inv.accept(a), answer);
  await G.waitForFunction(() => window.room && window.room.peers.size === 1, null, { timeout: 30000 });
  check('Verbindung steht', true);

  // ---- Netz aktiv
  const baseHp = await H.evaluate(() => window.__game.player.health);
  await H.evaluate(() => { window.sync.attachSync(window.__game, window.room); });
  await G.evaluate(() => { window.sync.attachSync(window.__game, window.room); });
  await G.waitForFunction(() => window.__game.net.me === 'p1' && window.__game.net.avatars.length === 1, null, { timeout: 20000 });
  await H.waitForFunction(() => window.__game.net.avatars.length === 1, null, { timeout: 20000 });
  check('Beide haben den anderen als Avatar', true);
  check('Netz aktiv nur nach attachSync', await H.evaluate(() => window.__game.net.active === true && window.__game.net.role === 'host'));
  const teams = [await H.evaluate(() => window.__game.player.team), await G.evaluate(() => window.__game.player.team)];
  check('Teams verschieden', teams[0] !== teams[1], teams.join('/'));

  // Gast wird vom Host an dessen Startplatz gesetzt, Avatar des Gastes auf dem Host steht dort
  await H.waitForFunction(() => window.__game.net.avatars[0].alive, null, { timeout: 20000 });
  await G.waitForFunction(() => window.__game.player.alive && window.__game.match.actors.some((a) => a.isRemote), null, { timeout: 20000 });
  // Schutzzeit (2 s Spielzeit; SwiftShader laeuft langsam) muss auf Host-Seite abgelaufen sein
  await H.waitForFunction(() => window.__game.net.avatars[0].protectTimer <= 0 && window.__game.player.protectTimer <= 0, null, { timeout: 180000 });
  const sp = await Promise.all([
    H.evaluate(() => { const a = window.__game.net.avatars[0], p = window.__game.player.position; return { ax: a.position.x, az: a.position.z, hx: p.x, hz: p.z, alive: a.alive }; }),
    G.evaluate(() => { const p = window.__game.player.position, a = window.__game.net.avatars[0]; return { gx: p.x, gz: p.z, ax: a.position.x, az: a.position.z, alive: a.alive }; }),
  ]);
  check('Avatar des Gastes auf dem Host an dessen Position', Math.hypot(sp[0].ax - sp[1].gx, sp[0].az - sp[1].gz) < 1.5, JSON.stringify([sp[0].ax, sp[0].az, sp[1].gx, sp[1].gz].map((v) => Math.round(v))));

  // ---- 1) Gast sieht den Host laufen
  await H.evaluate(() => { const p = window.__game.player; window.__walk = setInterval(() => { p.position.x += 0.12; p.velocity.x = 2.4; }, 50); p.yaw = 1.0; });
  const track = [];
  const gx = () => G.evaluate(() => { const a = window.__game.net.avatars.find((v) => v.netId === 'host'); return [a.position.x, a.yaw]; });
  track.push(await gx());
  for (let i = 0; i < 400 && track[track.length - 1][0] - track[0][0] <= 1.8; i++) { await sleep(150); track.push(await gx()); }   // bis der Gast >1,8 m Weg gesehen hat (lastunabhaengig)
  await H.evaluate(() => clearInterval(window.__walk));
  const xs = track.map((t) => t[0]);
  const rising = xs.every((x, i) => i === 0 || x >= xs[i - 1] - 0.01) && xs[xs.length - 1] - xs[0] > 1.5;
  check('Gast sieht Host-Bewegung (steigende Position)', rising, xs.filter((_, i) => i % Math.ceil(xs.length / 8) === 0).map((x) => x.toFixed(1)).join(' '));
  const hp0 = await H.evaluate(() => { const p = window.__game.player.position; return [p.x, p.z]; });
  await G.waitForFunction((h) => { const a = window.__game.net.avatars.find((v) => v.netId === 'host'); return Math.hypot(a.position.x - h[0], a.position.z - h[1]) < 0.3; }, hp0, { timeout: 30000 }).catch(() => {});
  const pos = [await H.evaluate(() => { const p = window.__game.player.position; return [p.x, p.z, window.__game.player.yaw]; }), await G.evaluate(() => { const a = window.__game.net.avatars.find((v) => v.netId === 'host'); return [a.position.x, a.position.z, a.yaw]; })];
  check('Nach Stillstand gleiche Position auf beiden Seiten', Math.hypot(pos[0][0] - pos[1][0], pos[0][1] - pos[1][1]) < 0.4, JSON.stringify(pos));
  check('Blickrichtung uebertragen', Math.abs(pos[0][2] - pos[1][2]) < 0.1, `${pos[0][2].toFixed(2)} / ${pos[1][2].toFixed(2)}`);

  // ---- Gast 10 m neben den Host stellen (freie Sichtlinie suchen)
  const spot = await H.evaluate(() => {
    const g = window.__game, p = g.player, THREE_V = p.position.clone().constructor;
    const eye = p.eyePosition(); const best = [];
    for (let a = 0; a < 6.28; a += 0.4) {
      const tx = p.position.x + Math.cos(a) * 10, tz = p.position.z + Math.sin(a) * 10;
      const ty = g.physics.heightAt(tx, tz);
      const to = new THREE_V(tx, ty + 1.0, tz).sub(eye); const len = to.length(); to.normalize();
      const hit = g.physics.raycast(eye, to, len, { actors: false });
      if (!hit && Math.abs(ty - p.position.y) < 1.5) return { x: tx, z: tz, y: ty };
    }
    return null;
  });
  check('Freie Schusslinie gefunden', !!spot);
  await G.evaluate((s) => { const p = window.__game.player; window.__hold = setInterval(() => { p.position.set(s.x, s.y + 0.05, s.z); p.velocity.set(0, 0, 0); }, 40); }, spot);
  await H.waitForFunction((s) => { const a = window.__game.net.avatars[0]; return Math.hypot(a.position.x - s.x, a.position.z - s.z) < 1.0; }, spot, { timeout: 30000 }).catch(() => {});

  const aim = (side) => side.evaluate(() => {
    const g = window.__game, me = g.player, other = g.net.avatars[0];
    const eye = me.eyePosition(), tgt = other.position.clone(); tgt.y += 1.0;
    const d = tgt.clone().sub(eye); const hd = Math.hypot(d.x, d.z);
    me.yaw = Math.atan2(-d.x, -d.z); me.pitch = Math.atan2(d.y, hd);
    return { dist: d.length(), seen: other.alive };
  });
  const fire = (side, n = 1) => side.evaluate((n) => {
    const g = window.__game, me = g.player; let hits = 0;
    for (let i = 0; i < n; i++) {
      const eye = me.eyePosition(), dir = me.forward();
      const h = g.weapons.fireBullet(me, eye, dir, 'rifle');
      if (h && h.type === 'actor') hits++;
    }
    return hits;
  }, n);
  const hpOf = (side) => side.evaluate(() => ({ me: Math.round(window.__game.player.health), other: Math.round(window.__game.net.avatars[0].health), meAlive: window.__game.player.alive, otherAlive: window.__game.net.avatars[0].alive }));

  // ---- 2) Host trifft den Gast
  const a1 = await aim(H);
  const hits1 = await fire(H, 2);
  await H.waitForFunction(() => window.__game.net.avatars[0].health < 100, null, { timeout: 20000 }).catch(() => {});
  await G.waitForFunction(() => window.__game.player.health < 100, null, { timeout: 20000 }).catch(() => {});
  const hh = await hpOf(H), gg = await hpOf(G);
  check('Host-Schuss trifft den Avatar', hits1 >= 1, `Treffer ${hits1}, Abstand ${a1.dist.toFixed(1)}`);
  check('Schaden erscheint bei beiden gleich (Gast-HP)', hh.other < 100 && hh.other === gg.me, `Host sieht ${hh.other}, Gast hat ${gg.me}`);

  // ---- 3) Uebertriebene Meldung wird gekappt (der Host rechnet, nicht der Gast)
  await G.evaluate(() => clearInterval(window.__hold));
  const before = (await hpOf(H)).me;
  await G.evaluate(() => window.__game.net.S.sendHost({ t: 's.hit', id: 'host', a: 9999, w: 'rifle', at: 1, hs: 1 }));
  await H.waitForFunction((b) => window.__game.player.health < b, before, { timeout: 20000 }).catch(() => {});
  const after = (await hpOf(H)).me;
  check('Uebertriebener Schaden gekappt (hoechstens Kopfschuss-Wert)', before - after > 0 && before - after <= 54, `${before} -> ${after}`);
  await G.evaluate(() => window.__game.net.S.sendHost({ t: 's.hit', id: 'host', a: 20, w: 'rifle', at: 0 }));   // Umgebungsschaden gegen Fremde: abgelehnt
  await sleep(800);
  check('Umgebungs-Meldung gegen Fremde abgelehnt', (await hpOf(H)).me === after);

  // ---- 4) Gast trifft den Host (Treffer-Meldung -> Host rechnet)
  await aim(G);
  const hits2 = await fire(G, 1);
  await H.waitForFunction((b) => window.__game.player.health < b, after, { timeout: 20000 }).catch(() => {});
  await G.waitForFunction(() => window.__game.net.avatars[0].health < 100, null, { timeout: 20000 }).catch(() => {});
  const hh2 = await hpOf(H), gg2 = await hpOf(G);
  check('Gast-Schuss trifft den Avatar', hits2 >= 1, `Treffer ${hits2}`);
  check('Host-Spieler hat Schaden, Gast sieht denselben Wert', hh2.me < after && hh2.me === gg2.other, `Host ${hh2.me}, Gast sieht ${gg2.other}`);
  check('Gast berechnet Schaden nicht selbst (Haken aktiv)', await G.evaluate(() => Object.prototype.hasOwnProperty.call(window.__game.match, 'applyDamage')));

  // ---- 5) Tod und Respawn: Host schiesst den Gast ab
  await G.evaluate((s) => { const p = window.__game.player; window.__hold = setInterval(() => { if (p.alive) { p.position.set(s.x, s.y + 0.05, s.z); p.velocity.set(0, 0, 0); } }, 40); }, spot);
  const kills = []; await G.evaluate(() => { window.__kills = []; window.__game.events.on('kill', (k) => window.__kills.push({ v: k.victim.name, k: k.killer.name })); });
  for (let i = 0; i < 12; i++) {
    await aim(H); await fire(H, 3); await sleep(250);
    if (!(await H.evaluate(() => window.__game.net.avatars[0].alive))) break;
  }
  await G.waitForFunction(() => !window.__game.player.alive && window.__kills.length >= 1, null, { timeout: 30000 }).catch(() => {});
  const dead = [await H.evaluate(() => ({ av: window.__game.net.avatars[0].alive, deaths: window.__game.net.avatars[0].deaths, kills: window.__game.player.kills, score: window.__game.match.score })),
    await G.evaluate(() => ({ me: window.__game.player.alive, deaths: window.__game.player.deaths, score: window.__game.match.score, ev: window.__kills }))];
  check('Gast ist tot (beide Seiten)', !dead[0].av && !dead[1].me, JSON.stringify([dead[0].av, dead[1].me]));
  check('Tod und Punktestand gleich', dead[0].deaths === 1 && dead[1].deaths === 1 && JSON.stringify(dead[0].score) === JSON.stringify(dead[1].score), JSON.stringify([dead[0].score, dead[1].score]));
  check('Gast bekommt Abschuss-Ereignis', dead[1].ev.length === 1, JSON.stringify(dead[1].ev));
  await G.evaluate(() => clearInterval(window.__hold));
  await G.waitForFunction(() => window.__game.player.alive, null, { timeout: 180000 }).then(() => check('Respawn vom Host (Gast lebt wieder)', true), () => check('Respawn vom Host (Gast lebt wieder)', false));
  await H.waitForFunction(() => window.__game.net.avatars[0].alive, null, { timeout: 10000 }).catch(() => {});
  const gp = await G.evaluate(() => { const p = window.__game.player.position; return [p.x, p.z]; });
  await H.waitForFunction((g) => { const a = window.__game.net.avatars[0]; return a.alive && a.health === 100 && Math.hypot(a.position.x - g[0], a.position.z - g[1]) < 1.5; }, gp, { timeout: 30000 }).catch(() => {});
  const rs = [await H.evaluate(() => { const a = window.__game.net.avatars[0]; return [a.position.x, a.position.z, a.health]; }), await G.evaluate(() => { const p = window.__game.player; return [p.position.x, p.position.z, p.health]; })];
  check('Respawn: gleiche Position + volle Gesundheit', Math.hypot(rs[0][0] - rs[1][0], rs[0][1] - rs[1][1]) < 1.5 && rs[0][2] === 100 && rs[1][2] === 100, JSON.stringify(rs.map((r) => r.map((v) => Math.round(v)))));

  // ---- 6) Trennen: alles zurueck
  await G.evaluate(() => window.__game.net.detach());
  const g2 = await G.evaluate(() => ({ net: window.__game.net, own: ['applyDamage', 'kill', 'respawn', 'end'].some((k) => Object.prototype.hasOwnProperty.call(window.__game.match, k)), av: window.__game.match.actors.some((a) => a.isRemote) }));
  check('Gast: Netz aus, Methoden zurueck, Avatare weg', g2.net === null && !g2.own && !g2.av, JSON.stringify(g2));
  await H.waitForFunction(() => window.__game.net === null || window.__game.net.avatars.length === 0, null, { timeout: 15000 }).catch(() => {});
  check('Host: Avatar nach Trennung entfernt', await H.evaluate(() => !window.__game.match.actors.some((a) => a.isRemote)));
} catch (e) {
  check('Testlauf', false, e.message);
}
check('Keine Konsolenfehler', errors.length === 0, errors.slice(0, 5).join(' | '));
await browser.close();
srv.close();
process.exit(failed ? 1 : 0);
