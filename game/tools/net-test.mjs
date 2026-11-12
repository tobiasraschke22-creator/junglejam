// Zwei-Browser-Test der Netz-Schicht (js/net/): A erstellt Raum + Einladung, B tritt bei, Nachrichten in beide Richtungen.
// Aufruf: NODE_PATH=$(npm root -g) node game/tools/net-test.mjs
// Prueft: Raum-Code, Einladungs-/Antwort-Text, Verbindung, zuverlaessige + schnelle Nachricht, Ping, Schliessen, kaputter Text.
import { loadChromium, startServer } from './lib.mjs';

const chromium = await loadChromium();
const srv = await startServer();
const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
const errors = [];
let failed = 0;
const check = (name, ok, info = '') => { console.log((ok ? 'OK    ' : 'FEHLER ') + name + (info ? ' ' + info : '')); if (!ok) failed++; };

async function open(label) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(label + ' PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(label + ' ' + m.text()); });
  await page.goto(`http://127.0.0.1:${srv.port}/css/style.css`);
  await page.evaluate(async () => { window.net = await import('/js/net/index.js'); });
  return page;
}

try {
  const A = await open('A'), B = await open('B');
  const ice = []; // nur lokales Netz im Test

  const host = await A.evaluate(async (ice) => {
    const room = window.net.createRoom({ iceServers: ice });
    window.room = room; window.got = [];
    room.on('message', (m, id) => window.got.push({ m, id }));
    room.on('peer', (id) => { window.peerId = id; });
    const inv = await room.invite();
    window.inv = inv;
    return { code: room.code, text: inv.text, len: inv.text.length };
  }, ice);
  check('Raum-Code 5 Zeichen', /^[A-HJKMNP-Z2-9]{5}$/.test(host.code), host.code);
  check('Einladung vorhanden', host.text.startsWith('JS1.O.' + host.code), host.len + ' Zeichen');

  // Falscher Text wird abgelehnt
  const bad = await B.evaluate(async () => { try { await window.net.joinRoom('hallo'); return ''; } catch (e) { return e.message; } });
  check('Falscher Text abgelehnt', bad.length > 0, bad);
  const tampered = await B.evaluate(async (t) => { try { await window.net.joinRoom(t.slice(0, 40) + 'X' + t.slice(41)); return ''; } catch (e) { return e.message; } }, host.text);
  check('Beschaedigter Text abgelehnt', tampered.length > 0, tampered);

  // B tritt bei (Text mit Zeilenumbruechen, wie er beim Kopieren entstehen kann)
  const spaced = host.text.replace(/(.{60})/g, '$1\n');
  const guest = await B.evaluate(async ([t, ice]) => {
    const j = await window.net.joinRoom(t, { iceServers: ice });
    window.j = j; window.got = [];
    j.ready.then((room) => { window.room = room; room.on('message', (m, id) => window.got.push({ m, id })); });
    return { code: j.code, answer: j.answerText, len: j.answerText.length };
  }, [spaced, ice]);
  check('Gast sieht denselben Code', guest.code === host.code, guest.code);
  check('Antwort-Text vorhanden', guest.answer.startsWith('JS1.A.' + host.code), guest.len + ' Zeichen');

  const wrongKind = await A.evaluate(async (a) => { try { await window.inv.accept(a.replace('JS1.A.', 'JS1.O.')); return ''; } catch (e) { return e.message; } }, guest.answer);
  check('Antwort mit falscher Art abgelehnt', wrongKind.length > 0, wrongKind);

  const accepted = await A.evaluate(async (a) => { const t = await window.inv.accept(a); return { state: t.state, id: window.peerId }; }, guest.answer);
  check('Host: Verbindung offen', accepted.state === 'open' && accepted.id === 'p1', JSON.stringify(accepted));
  await B.waitForFunction(() => window.room && window.room.peers.size === 1, null, { timeout: 15000 });
  check('Gast: Raum bereit', true);

  // Nachrichten A -> B und B -> A (zuverlaessig + schnell)
  await A.evaluate(() => { window.room.send('p1', { hallo: 'von A', n: 1 }); window.room.broadcast({ pos: [1, 2, 3] }, { reliable: false }); });
  await B.evaluate(() => { window.room.send('host', 'text von B'); window.room.send('host', { pos: [4, 5, 6] }, { reliable: false }); });
  await B.waitForFunction(() => window.got.length >= 2, null, { timeout: 10000 });
  await A.waitForFunction(() => window.got.length >= 1, null, { timeout: 10000 });
  const gotB = await B.evaluate(() => window.got), gotA = await A.evaluate(() => window.got);
  check('B bekommt Nachricht von A', gotB.some((x) => x.m.hallo === 'von A' && x.id === 'host'), JSON.stringify(gotB));
  check('B bekommt schnelle Nachricht', gotB.some((x) => x.m.pos && x.m.pos[0] === 1));
  check('A bekommt Text von B', gotA.some((x) => x.m === 'text von B' && x.id === 'p1'), JSON.stringify(gotA));
  await A.waitForFunction(() => window.room.peers.get('p1').rtt !== null, null, { timeout: 10000 }).catch(() => {});
  const rtt = await A.evaluate(() => window.room.peers.get('p1').rtt);
  check('Ping gemessen', rtt !== null, rtt + ' ms');

  // Schliessen: Gast schliesst, Host sieht peerleave
  await A.evaluate(() => { window.left = null; window.room.on('peerleave', (id, why) => { window.left = id; }); });
  await B.evaluate(() => window.room.close('test'));
  await A.waitForFunction(() => window.left === 'p1', null, { timeout: 15000 }).then(
    () => check('Host bemerkt Abbruch', true), () => check('Host bemerkt Abbruch', false));
} catch (e) {
  check('Testlauf', false, e.message);
}
check('Keine Konsolenfehler', errors.length === 0, errors.join(' | '));
await browser.close();
srv.close();
process.exit(failed ? 1 : 0);
