// Relay-Implementierung der Schnittstelle aus transport.js: Verbindung über WebSocket zu einem eigenen kleinen Server
// (game/relay-server/). Der Server leitet nur weiter. Im Browser reines WebSocket, keine Bibliothek.
//   const room = await createRelayRoom('wss://mein.server:8787');   // Host: room.code ist der Raum-Code
//   const room = await joinRelayRoom('wss://mein.server:8787', 'K7QMX');   // Gast
// Beide Räume sind normale Room-Objekte (gleiche Events und Methoden wie bei rtc.js). Protokoll: relay-server/rooms.js.
// Unterschied zu WebRTC: alles läuft zuverlässig über eine Verbindung; "schnelle" Nachrichten (reliable:false) werden nur
// verworfen, wenn die Leitung gerade verstopft ist. `rtt` = Laufzeit bis zum Server.
import { Transport, Room, Emitter, encodeMessage, decodeMessage } from './transport.js';
import { normalizeCode } from './room-code.js';

export const RELAY_PROTOCOL = 1;
const PING_MS = 3000;
const CONNECT_MS = 15000;
const FAST_DROP_BYTES = 262144;
const ERRORS = {
  'no-room': 'Diesen Raum gibt es auf dem Server nicht. Prüfe den Code.',
  'room-full': 'Der Raum ist voll.',
  'server-full': 'Der Server hat gerade zu viele Räume. Versuche es später noch einmal.',
  version: 'Server und Spiel passen nicht zusammen (Version).',
  busy: 'Diese Verbindung gehört schon zu einem Raum.',
};

/** Eingabe tolerant zu ws://- oder wss://-Adresse. Gibt '' zurück, wenn sie nicht brauchbar ist. */
export function normalizeRelayUrl(text, pageProtocol = (globalThis.location && location.protocol) || 'http:') {
  let s = String(text || '').trim();
  if (!s || s.length > 200 || /\s/.test(s)) return '';
  if (/^https?:\/\//i.test(s)) s = s.replace(/^http/i, 'ws');
  else if (!/^wss?:\/\//i.test(s)) s = (pageProtocol === 'https:' ? 'wss://' : 'ws://') + s;
  try {
    const u = new URL(s);
    if ((u.protocol !== 'ws:' && u.protocol !== 'wss:') || !u.hostname) return '';
    return u.protocol + '//' + u.host + (u.pathname === '/' ? '' : u.pathname);
  } catch { return ''; }
}

/** Eine WebSocket-Verbindung zum Server (Host: ein Raum mit vielen Gästen, Gast: ein Raum mit dem Host). */
class RelayLink extends Emitter {
  constructor(url, opts) {
    super();
    const WS = opts.WebSocket || globalThis.WebSocket;
    if (!WS) throw new Error('Dieser Browser kann keine Server-Verbindung aufbauen.');
    this.rtt = null;
    this.closed = false;
    this._timer = 0;
    try { this.ws = new WS(url); } catch { throw new Error('Die Server-Adresse ist ungültig (oder die Seite darf sie nicht öffnen).'); }
    this.ws.addEventListener('open', () => { this._timer = setInterval(() => this._ping(), PING_MS); this._ping(); this.emit('open'); });
    this.ws.addEventListener('message', (e) => this._onData(e.data));
    this.ws.addEventListener('close', () => this.close('server-lost'));
    this.ws.addEventListener('error', () => this.emit('wserror'));
  }

  _onData(data) {
    if (typeof data !== 'string' || !data) return;
    const c = data[0];
    if (c === 'D' || c === 'F') {
      const bar = data.indexOf('|');
      if (bar > 0) this.emit('data', data.slice(1, bar), data.slice(bar + 1));
      return;
    }
    if (c !== '{') return;
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (m.t === 'pong') { const d = performance.now() - m.n; if (Number.isFinite(d)) this.rtt = Math.round(d); }
    else if (m.t === 'closed') this.close('relay-' + (m.why || 'closed'));
    else this.emit('ctl', m);
  }

  _ping() { this.sendCtl({ t: 'ping', n: performance.now() }); }
  _raw(text) { if (this.closed || this.ws.readyState !== 1) return false; this.ws.send(text); return true; }
  sendCtl(obj) { return this._raw(JSON.stringify(obj)); }
  /** kind: 'D' direkt, 'B' an alle Gäste; fast = darf bei verstopfter Leitung wegfallen. */
  sendData(kind, id, text, fast) {
    if (fast && this.ws.bufferedAmount > FAST_DROP_BYTES) return true;
    return this._raw((fast ? (kind === 'D' ? 'F' : 'G') : kind) + id + '|' + text);
  }

  close(why = 'closed') {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this._timer);
    try { this.ws.close(1000); } catch { /* schon zu */ }
    this.emit('close', why);
  }
}

/** Anmelden beim Server: schickt `hello`, wartet auf Antwort `okType` (oder Fehler/Zeitüberschreitung). */
function handshake(link, hello, okType, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => fail('Der Server antwortet nicht.'), ms);
    const done = () => { clearTimeout(timer); link.off('ctl', onCtl); link.off('close', onClose); };
    const fail = (text) => { done(); link.close('handshake-failed'); reject(new Error(text)); };
    const onCtl = (m) => {
      if (m.t === okType) { done(); resolve(m); }
      else if (m.t === 'err') fail(ERRORS[m.c] || 'Der Server hat die Anfrage abgelehnt.');
    };
    const onClose = () => fail('Keine Verbindung zum Server. Prüfe die Adresse.');
    link.on('ctl', onCtl);
    link.on('close', onClose);
    link.on('open', () => link.sendCtl(hello));
  });
}

/** Eine Verbindung zu genau einem Gegenüber über den Server. peerId: Ziel-Kennung (Host-Sicht 'p1'.., Gast-Sicht ''). */
class RelayTransport extends Transport {
  constructor(link, peerId) {
    super();
    this.kind = 'relay';
    this.link = link;
    this.peerId = peerId;
    Object.defineProperty(this, 'rtt', { get: () => link.rtt, set() {}, configurable: true });
  }
  send(msg, { reliable = true } = {}) {
    if (this.state !== 'open') return false;
    return this.link.sendData('D', this.peerId, encodeMessage(msg), !reliable);
  }
  _shutdown() {
    if (this.peerId) this.link.sendCtl({ t: 'kick', id: this.peerId }); // Host: Gast trennen
    else this.link.close('left');                                      // Gast: Verbindung beenden
  }
}

export class RelayHostRoom extends Room {
  constructor(code, link) {
    super(code, 'host');
    this.kind = 'relay';
    this.link = link;
    link.on('ctl', (m) => this._ctl(m));
    link.on('data', (id, text) => {
      const t = this.peers.get(id), msg = t && decodeMessage(text);
      if (t && msg !== undefined) t._message(msg);
    });
    link.on('close', (why) => this.close(why));
  }
  _ctl(m) {
    if (m.t === 'peer' && typeof m.id === 'string' && /^[A-Za-z0-9_]{1,12}$/.test(m.id)) {
      const t = new RelayTransport(this.link, m.id);
      t._open();
      this.add(t, m.id);
    } else if (m.t === 'leave') {
      const t = this.peers.get(m.id);
      if (t) t.close('peer-left');
    }
  }
  /** Eine Nachricht an den Server; er verteilt an alle Gäste (spart Hochladen beim Host). */
  broadcast(msg, opts, exceptId) {
    if (!this.peers.size || this.closed) return;
    this.link.sendData('B', exceptId || '', encodeMessage(msg), !!opts && opts.reliable === false);
  }
  _onClose() { this.link.close('room-closed'); }
}

/** Host: verbindet, legt den Raum an. opts: { timeoutMs, WebSocket }. Wirft Error mit deutschem Text. */
export async function createRelayRoom(url, opts = {}) {
  const u = normalizeRelayUrl(url);
  if (!u) throw new Error('Die Server-Adresse ist ungültig.');
  const link = new RelayLink(u, opts);
  const hosted = await handshake(link, { t: 'host', v: RELAY_PROTOCOL }, 'hosted', opts.timeoutMs || CONNECT_MS);
  return new RelayHostRoom(hosted.code, link);
}

/** Gast: verbindet, tritt dem Raum mit dem Code bei. Gibt den Gast-Raum zurück (Gegenüber 'host'). */
export async function joinRelayRoom(url, code, opts = {}) {
  const u = normalizeRelayUrl(url), c = normalizeCode(code);
  if (!u) throw new Error('Die Server-Adresse ist ungültig.');
  if (!c) throw new Error('Der Raum-Code ist ungültig (5 Zeichen).');
  const link = new RelayLink(u, opts);
  await handshake(link, { t: 'join', v: RELAY_PROTOCOL, code: c }, 'joined', opts.timeoutMs || CONNECT_MS);
  const room = new Room(c, 'guest');
  room.kind = 'relay';
  const t = new RelayTransport(link, '');
  link.on('data', (id, text) => { const msg = decodeMessage(text); if (msg !== undefined) t._message(msg); });
  link.on('close', (why) => t.close(why));
  t._open();
  room.add(t, 'host');
  return room;
}
