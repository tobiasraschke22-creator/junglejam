// Netz-Schnittstelle "Transport" und "Room" (unabhaengig von der Technik dahinter).
// Implementierungen: rtc.js (WebRTC, direkt zwischen Geraeten). Spaeter: Relay ueber WebSocket
// (zweite Implementierung, gleiche Schnittstelle). Spiellogik kennt nur Transport/Room.
//
// Transport (eine Verbindung zu genau einem Gegenueber):
//   state                      'connecting' | 'open' | 'closed'
//   send(msg, { reliable })    msg = Text oder JSON-faehiges Objekt; reliable=false darf verloren gehen (Positionen)
//   close(reason)              Verbindung beenden, Event 'close' (einmalig)
//   on(event, fn) / off(...)   Events: 'open', 'message'(msg), 'close'(reason), 'error'(err)
//   rtt                        letzte Laufzeit in ms (oder null)
// Room (eine Gruppe von Transports, Host sieht alle Gaeste, Gast sieht nur den Host):
//   code, role ('host'|'guest'), peers (Map id -> Transport)
//   send(peerId, msg, opts), broadcast(msg, opts, exceptId), close()
//   Events: 'peer'(id, transport), 'peerleave'(id, reason), 'message'(msg, peerId), 'close'

export const MAX_MESSAGE_CHARS = 60000;

export class Emitter {
  constructor() { this._h = new Map(); }
  on(ev, fn) {
    if (!this._h.has(ev)) this._h.set(ev, new Set());
    this._h.get(ev).add(fn);
    return this;
  }
  off(ev, fn) { const s = this._h.get(ev); if (s) s.delete(fn); return this; }
  emit(ev, ...args) {
    const s = this._h.get(ev);
    if (!s) return;
    for (const fn of [...s]) {
      try { fn(...args); } catch (e) { console.warn('[net] Handler-Fehler bei ' + ev + ': ' + e.message); }
    }
  }
}

/** Nachricht -> Text (Objekte als JSON). Wirft bei zu grossen Nachrichten. */
export function encodeMessage(msg) {
  const s = JSON.stringify(msg);
  if (s === undefined) throw new Error('Nachricht nicht serialisierbar');
  if (s.length > MAX_MESSAGE_CHARS) throw new Error('Nachricht zu gross (' + s.length + ')');
  return s;
}

/** Text -> Nachricht. Gibt undefined zurueck, wenn der Text kein gueltiges JSON ist. */
export function decodeMessage(text) {
  try { return JSON.parse(text); } catch { return undefined; }
}

/** Basisklasse: Zustand, einmaliges close, Events. Unterklassen setzen _open() und _shutdown(). */
export class Transport extends Emitter {
  constructor() {
    super();
    this.state = 'connecting';
    this.id = null;
    this.rtt = null;
  }
  send(/* msg, opts */) { throw new Error('Transport.send nicht implementiert'); }
  _open() {
    if (this.state !== 'connecting') return;
    this.state = 'open';
    this.emit('open');
  }
  _message(msg) { if (this.state === 'open') this.emit('message', msg); }
  _fail(err) { this.emit('error', err instanceof Error ? err : new Error(String(err))); }
  close(reason = 'closed') {
    if (this.state === 'closed') return;
    this.state = 'closed';
    try { this._shutdown(); } catch { /* schon zu */ }
    this.emit('close', reason);
  }
  _shutdown() {}
}

/** Gruppe von Transports mit einheitlichen Raum-Events. Technik-unabhaengig. */
export class Room extends Emitter {
  constructor(code, role) {
    super();
    this.code = code;
    this.role = role;
    this.peers = new Map();
    this.closed = false;
    this._next = 1;
  }
  /** Transport aufnehmen (sobald offen). id: Host-Sicht 'p1','p2'..., Gast-Sicht 'host'. */
  add(transport, id) {
    if (this.closed) { transport.close('room-closed'); return null; }
    id = id || (this.role === 'host' ? 'p' + this._next++ : 'host');
    transport.id = id;
    this.peers.set(id, transport);
    transport.on('message', (m) => this.emit('message', m, id));
    transport.on('close', (why) => {
      if (this.peers.get(id) !== transport) return;
      this.peers.delete(id);
      this.emit('peerleave', id, why);
      if (this.role === 'guest') this.close(why);
    });
    this.emit('peer', id, transport);
    return id;
  }
  send(peerId, msg, opts) {
    const t = this.peers.get(peerId);
    return !!t && t.state === 'open' && t.send(msg, opts || {});
  }
  broadcast(msg, opts, exceptId) {
    for (const [id, t] of this.peers) {
      if (id === exceptId || t.state !== 'open') continue;
      try { t.send(msg, opts || {}); } catch { /* ein Peer darf die anderen nicht stoppen */ }
    }
  }
  close(reason = 'room-closed') {
    if (this.closed) return;
    this.closed = true;
    for (const t of [...this.peers.values()]) t.close(reason);
    this.peers.clear();
    this._onClose();
    this.emit('close', reason);
  }
  _onClose() {}
}
