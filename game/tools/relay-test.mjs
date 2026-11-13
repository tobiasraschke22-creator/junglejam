// Test des Relay-Wegs (js/net/relay.js + relay-server/): Server lokal starten, drei Browser-Kontexte verbinden sich darüber.
// Aufruf: NODE_PATH=$(npm root -g) node game/tools/relay-test.mjs   (vorher einmal: cd game/relay-server && npm install)
// Prüft: Raum anlegen, falscher Code/Adresse, Beitritt, Nachrichten beide Richtungen (sicher + schnell), Rundruf mit Ausnahme,
// Ping (rtt), Gast geht, Host schließt den Raum, Server räumt auf, Müll-Rahmen schaden nicht.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { loadChromium, startServer, GAME_ROOT } from './lib.mjs';

const PORT = 18000 + Math.floor(Math.random() * 1000);
const relay = spawn(process.execPath, [path.join(GAME_ROOT, 'relay-server', 'server.js')], { env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((res, rej) => { relay.stdout.on('data', (d) => String(d).includes('[relay]') && res()); relay.on('exit', () => rej(new Error('Relay-Server startet nicht (npm install im Ordner relay-server?)'))); setTimeout(() => rej(new Error('Relay-Server Zeitüberschreitung')), 8000); });

const chromium = await loadChromium();
const srv = await startServer();
const browser = await chromium.launch();
const errors = [];
let failed = 0;
const check = (name, ok, info = '') => { console.log((ok ? 'OK    ' : 'FEHLER ') + name + (info ? ' ' + info : '')); if (!ok) failed++; };
const URL_WS = `ws://127.0.0.1:${PORT}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const health = async () => (await fetch(`http://127.0.0.1:${PORT}/health`)).json();

async function open(label) {
  const page = await (await browser.newContext()).newPage();
  page.on('pageerror', (e) => errors.push(label + ' PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(label + ' ' + m.text()); });
  await page.goto(`http://127.0.0.1:${srv.port}/css/style.css`);
  await page.evaluate(async () => { window.net = await import('/js/net/index.js'); window.got = []; window.ev = []; });
  return page;
}
const hookRoom = (page) => page.evaluate(() => {
  const r = window.room;
  r.on('message', (m, id) => window.got.push({ m, id }));
  r.on('peer', (id) => window.ev.push('peer:' + id));
  r.on('peerleave', (id) => window.ev.push('leave:' + id));
  r.on('close', (why) => window.ev.push('close:' + why));
});
const got = (page) => page.evaluate(() => window.got.map((g) => g.id + ':' + JSON.stringify(g.m)));

try {
  check('Server antwortet', (await health()).ok === true);
  const A = await open('A'), B = await open('B'), C = await open('C');

  const code = await A.evaluate(async (u) => { window.room = await window.net.createRelayRoom(u); return window.room.code; }, URL_WS);
  check('Host: Raum-Code 5 Zeichen', /^[A-HJKMNP-Z2-9]{5}$/.test(code), code);
  await hookRoom(A);
  check('Server: 1 Raum', (await health()).rooms === 1);

  const bad = await B.evaluate(async ([u, c]) => { try { await window.net.joinRelayRoom(u, c === 'x' ? 'ZZZZZ' : c); return ''; } catch (e) { return e.message; } }, [URL_WS, 'x']);
  check('Falscher Code abgelehnt', bad.includes('Raum'), bad);
  const bad2 = await B.evaluate(async (u) => { try { await window.net.joinRelayRoom(u, 'KKKKK2'); return ''; } catch (e) { return e.message; } }, URL_WS);
  check('Ungültiger Code abgelehnt', bad2.includes('Code'), bad2);
  const bad3 = await B.evaluate(async () => { try { await window.net.joinRelayRoom('ws://127.0.0.1:9', 'KKKKK'); return ''; } catch (e) { return e.message; } });
  check('Falsche Server-Adresse abgelehnt', bad3.includes('Verbindung'), bad3);
  const bad4 = await B.evaluate(async () => { try { await window.net.createRelayRoom('   '); return ''; } catch (e) { return e.message; } });
  check('Leere Adresse abgelehnt', bad4.includes('Adresse'), bad4);
  const norm = await B.evaluate(() => [window.net.normalizeRelayUrl('example.com:8787', 'https:'), window.net.normalizeRelayUrl('http://a.b:1/', 'http:'), window.net.normalizeRelayUrl('ws://x y'), window.net.normalizeRelayUrl('javascript:alert(1)')]);
  check('Adresse wird normalisiert', norm[0] === 'wss://example.com:8787' && norm[1] === 'ws://a.b:1' && norm[2] === '' && norm[3] === '', JSON.stringify(norm));

  await B.evaluate(async ([u, c]) => { window.room = await window.net.joinRelayRoom(u, c.toLowerCase()); }, [URL_WS, code]);
  await hookRoom(B);
  await wait(300);
  check('Host sieht Gast p1', (await A.evaluate(() => window.ev)).includes('peer:p1'));
  check('Gast: Raum offen, Rolle guest', await B.evaluate(() => window.room.role === 'guest' && window.room.peers.get('host').state === 'open' && window.room.code));

  await A.evaluate(() => window.room.send('p1', { t: 'x', n: 1 }));
  await B.evaluate(() => { window.room.send('host', { t: 'y', n: 2 }); window.room.send('host', { t: 'f', n: 3 }, { reliable: false }); });
  await A.evaluate(() => window.room.send('p1', { t: 'f', n: 4 }, { reliable: false }));
  await wait(300);
  check('Gast empfängt vom Host (sicher + schnell)', JSON.stringify(await got(B)) === JSON.stringify(['host:{"t":"x","n":1}', 'host:{"t":"f","n":4}']), JSON.stringify(await got(B)));
  check('Host empfängt vom Gast mit Absender p1', JSON.stringify(await got(A)) === JSON.stringify(['p1:{"t":"y","n":2}', 'p1:{"t":"f","n":3}']), JSON.stringify(await got(A)));

  await C.evaluate(async ([u, c]) => { window.room = await window.net.joinRelayRoom(u, c); }, [URL_WS, code]);
  await hookRoom(C);
  await wait(300);
  check('Zweiter Gast bekommt p2', (await A.evaluate(() => window.ev)).includes('peer:p2'));
  await B.evaluate(() => { window.got.length = 0; }); await C.evaluate(() => { window.got.length = 0; });
  await A.evaluate(() => { window.room.broadcast({ t: 'all' }); window.room.broadcast({ t: 'not-p1' }, {}, 'p1'); });
  await wait(300);
  check('Rundruf: p1 bekommt nur die erste, p2 beide', (await got(B)).length === 1 && (await got(C)).length === 2, JSON.stringify([await got(B), await got(C)]));
  await C.evaluate(() => window.room.send('host', { t: 'from-p2' }));
  await wait(200);
  check('Absender p2 erkannt', (await got(A)).includes('p2:{"t":"from-p2"}'));

  const rtt = await A.evaluate(() => window.room.peers.get('p1').rtt);
  check('rtt gemessen', typeof rtt === 'number' && rtt >= 0, String(rtt));

  const junk = await B.evaluate(async (u) => new Promise((res) => { const w = new WebSocket(u); w.onopen = () => { w.send('Dxx|nope'); w.send('{kaputt'); w.send('B|x'); w.send('\u0000'); w.send(JSON.stringify({ t: 'join', v: 1, code: 'AAAAA' })); setTimeout(() => { w.close(); res(true); }, 300); }; w.onerror = () => res(false); }), URL_WS);
  check('Müll-Rahmen ohne Absturz', junk === true && (await health()).ok === true);

  await B.evaluate(() => window.room.close('weg'));
  await wait(400);
  const evA = await A.evaluate(() => window.ev);
  check('Host: p1 hat den Raum verlassen', evA.includes('leave:p1') && !evA.includes('leave:p2'), JSON.stringify(evA));
  await A.evaluate(() => window.room.send('p2', { t: 'still' }));
  await wait(200);
  check('Verbliebener Gast bekommt weiter Nachrichten', (await got(C)).includes('host:{"t":"still"}'));

  await A.evaluate(() => window.room.close('ende'));
  await wait(500);
  const evC = await C.evaluate(() => window.ev);
  check('Gast: Raum schließt, wenn der Host geht', evC.some((e) => e.startsWith('close:')), JSON.stringify(evC));
  check('Server: Raum aufgeräumt', (await health()).rooms === 0);
  const again = await B.evaluate(async ([u, c]) => { try { await window.net.joinRelayRoom(u, c); return ''; } catch (e) { return e.message; } }, [URL_WS, code]);
  check('Beitritt zu geschlossenem Raum abgelehnt', again.includes('Raum'), again);
} catch (e) {
  console.log('FEHLER Testabbruch: ' + e.message);
  failed++;
}
const real = errors.filter((e) => !e.includes('127.0.0.1:9/')); // erwarteter Fehler: absichtlich falsche Adresse
check('Keine Konsolenfehler', real.length === 0, real.slice(0, 3).join(' | '));
await browser.close(); srv.close(); relay.kill();
console.log(failed ? `\n${failed} Test(s) fehlgeschlagen` : '\nAlles OK');
process.exit(failed ? 1 : 0);
