// WebRTC-Implementierung der Schnittstelle aus transport.js. Kein eigener Server.
// Signalisierung per Kopieren: Host erzeugt eine Einladung (Text), der Freund fuegt sie ein und
// bekommt eine Antwort (Text), die der Host einfuegt. Danach laeuft alles direkt zwischen den Geraeten.
//   const room = createRoom();                    // Host: room.code ist der Raum-Code
//   const inv = await room.invite();              // inv.text an einen Freund geben
//   await inv.accept(antwortText);                // Antwort des Freundes einfuegen -> room 'peer'
//   const join = await joinRoom(einladungsText);  // Gast: join.answerText zurueckgeben, join.ready = Promise<Room>
// Zwei Kanaele: 'rel' (zuverlaessig, geordnet) und 'fast' (darf Pakete verlieren, fuer Positionen).
import { Transport, Room, encodeMessage, decodeMessage } from './transport.js';
import { makeRoomCode, normalizeCode, packSignal, unpackSignal } from './room-code.js';

export const DEFAULT_ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
const GATHER_MS = 5000;
const CONNECT_MS = 60000;
const PING_MS = 3000;
const DISCONNECT_GRACE_MS = 8000;
const INVITE_TTL_MS = 10 * 60 * 1000;

function waitGathered(pc, ms) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((res) => {
    const done = () => { clearTimeout(t); pc.removeEventListener('icegatheringstatechange', ch); res(); };
    const ch = () => { if (pc.iceGatheringState === 'complete') done(); };
    const t = setTimeout(done, ms);
    pc.addEventListener('icegatheringstatechange', ch);
  });
}

export class RtcTransport extends Transport {
  /** opts: { iceServers } (Standard DEFAULT_ICE; [] = nur lokales Netz) */
  constructor(opts = {}) {
    super();
    this.kind = 'rtc';
    this.pc = new RTCPeerConnection({ iceServers: opts.iceServers || DEFAULT_ICE });
    this.ch = { rel: null, fast: null };
    this._timers = [];
    this.pc.addEventListener('connectionstatechange', () => this._onConn());
    this.pc.addEventListener('datachannel', (e) => this._bind(e.channel));
  }

  async createOffer() {
    this._bind(this.pc.createDataChannel('rel', { ordered: true }));
    this._bind(this.pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 }));
    await this.pc.setLocalDescription(await this.pc.createOffer());
    await waitGathered(this.pc, GATHER_MS);
    return this.pc.localDescription;
  }

  async acceptOffer(desc) {
    await this.pc.setRemoteDescription(desc);
    await this.pc.setLocalDescription(await this.pc.createAnswer());
    await waitGathered(this.pc, GATHER_MS);
    return this.pc.localDescription;
  }

  acceptAnswer(desc) { return this.pc.setRemoteDescription(desc); }

  _bind(ch) {
    if (ch.label !== 'rel' && ch.label !== 'fast') return;
    this.ch[ch.label] = ch;
    ch.addEventListener('open', () => this._checkOpen());
    ch.addEventListener('close', () => this.close('channel-closed'));
    ch.addEventListener('error', (e) => this._fail(e.error || 'Kanal-Fehler'));
    ch.addEventListener('message', (e) => this._onData(ch, e.data));
    if (ch.readyState === 'open') this._checkOpen();
  }

  _checkOpen() {
    const { rel, fast } = this.ch;
    if (this.state !== 'connecting' || !rel || !fast || rel.readyState !== 'open' || fast.readyState !== 'open') return;
    this._timers.push(setInterval(() => this._ping(), PING_MS));
    this._ping();
    this._open();
  }

  _onData(ch, data) {
    const msg = decodeMessage(data);
    if (msg === undefined) return;
    if (msg && msg.__p !== undefined) { // interner Ping/Pong
      if (msg.r) { const d = performance.now() - msg.__p; if (Number.isFinite(d)) this.rtt = Math.round(d); }
      else this._raw(this.ch.fast, { __p: msg.__p, r: 1 });
      return;
    }
    this._message(msg);
  }

  _ping() { this._raw(this.ch.fast, { __p: performance.now() }); }

  _raw(ch, obj) {
    if (ch && ch.readyState === 'open') { try { ch.send(JSON.stringify(obj)); } catch { /* Kanal schliesst gerade */ } }
  }

  _onConn() {
    const s = this.pc.connectionState;
    clearTimeout(this._grace);
    if (s === 'failed' || s === 'closed') this.close('connection-' + s);
    else if (s === 'disconnected') this._grace = setTimeout(() => this.close('connection-lost'), DISCONNECT_GRACE_MS);
  }

  send(msg, { reliable = true } = {}) {
    if (this.state !== 'open') return false;
    const ch = reliable ? this.ch.rel : this.ch.fast;
    if (!ch || ch.readyState !== 'open') return false;
    ch.send(encodeMessage(msg));
    return true;
  }

  _shutdown() {
    clearTimeout(this._grace);
    for (const t of this._timers) clearInterval(t);
    this._timers = [];
    for (const c of Object.values(this.ch)) { try { c && c.close(); } catch { /* egal */ } }
    this.pc.close();
  }
}

/** Host-Raum. room.invite() erzeugt je Freund eine Einladung. */
export class RtcHostRoom extends Room {
  constructor(opts = {}) {
    super(normalizeCode(opts.code) || makeRoomCode(), 'host');
    this.opts = opts;
    this.pending = new Set();
  }

  async invite() {
    if (this.closed) throw new Error('Raum ist geschlossen.');
    const t = new RtcTransport(this.opts);
    this.pending.add(t);
    try {
      const text = await packSignal('O', this.code, await t.createOffer());
      let used = false;
      const stale = setTimeout(() => { if (!used) t.close('invite-expired'); }, INVITE_TTL_MS);
      const drop = () => { clearTimeout(stale); this.pending.delete(t); };
      t.on('close', drop);
      const accept = async (answerText) => {
        if (used) throw new Error('Diese Einladung wurde bereits angenommen.');
        const s = await unpackSignal(answerText);
        if (s.kind !== 'A') throw new Error('Das ist eine Einladung, keine Antwort.');
        if (s.code !== this.code) throw new Error('Die Antwort gehoert zu einem anderen Raum.');
        if (used) throw new Error('Diese Einladung wurde bereits angenommen.');
        used = true;
        clearTimeout(stale);
        await t.acceptAnswer(s.desc);
        await this._whenOpen(t, this.opts.timeoutMs || CONNECT_MS);
        drop();
        this.add(t);
        return t;
      };
      return { text, transport: t, accept, cancel: () => t.close('invite-cancelled') };
    } catch (e) { this.pending.delete(t); t.close('invite-failed'); throw e; }
  }

  _whenOpen(t, ms) {
    return new Promise((res, rej) => {
      if (t.state === 'open') return res();
      const timer = setTimeout(() => { t.close('timeout'); rej(new Error('Verbindung kam nicht zustande.')); }, ms);
      t.on('open', () => { clearTimeout(timer); res(); });
      t.on('close', () => { clearTimeout(timer); rej(new Error('Verbindung abgebrochen.')); });
    });
  }

  _onClose() { for (const t of [...this.pending]) t.close('room-closed'); this.pending.clear(); }
}

export function createRoom(opts = {}) { return new RtcHostRoom(opts); }

/** Gast. Gibt { code, answerText, ready } zurueck; ready loest mit dem Raum auf, sobald die Verbindung steht. */
export async function joinRoom(inviteText, opts = {}) {
  const s = await unpackSignal(inviteText);
  if (s.kind !== 'O') throw new Error('Das ist eine Antwort, keine Einladung.');
  const t = new RtcTransport(opts);
  let answerText;
  try { answerText = await packSignal('A', s.code, await t.acceptOffer(s.desc)); } catch (e) { t.close('join-failed'); throw e; }
  const room = new Room(s.code, 'guest');
  const ready = new Promise((res, rej) => {
    const timer = setTimeout(() => { t.close('timeout'); rej(new Error('Verbindung kam nicht zustande.')); }, opts.timeoutMs || CONNECT_MS);
    t.on('open', () => { clearTimeout(timer); room.add(t, 'host'); res(room); });
    t.on('close', () => { clearTimeout(timer); rej(new Error('Verbindung abgebrochen.')); });
  });
  ready.catch(() => {});
  return { code: s.code, answerText, ready, room, cancel: () => t.close('join-cancelled') };
}
