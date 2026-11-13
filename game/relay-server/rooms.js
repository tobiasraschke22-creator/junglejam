// Raum-Verwaltung des Relay-Servers. Reiner Weiterleiter: kennt Raum-Codes, Teilnehmer und Rahmen, aber KEINE Spiel-Logik.
// Protokoll (Text-Rahmen über WebSocket, Version 1):
//   Steuerung = JSON, beginnt mit "{":
//     Client -> Server  {t:'host',v:1} | {t:'join',v:1,code} | {t:'kick',id} | {t:'ping',n}
//     Server -> Client  {t:'hosted',code,max} | {t:'joined',code} | {t:'peer',id} | {t:'leave',id} | {t:'closed',why} | {t:'pong',n} | {t:'err',c}
//   Daten = "<Art><Id>|<Nutzlast>" (Nutzlast wird nicht gelesen):
//     Art D = direkt zuverlässig, F = direkt schnell (darf bei vollem Puffer wegfallen), B / G = an alle Gäste (nur Host; Id = auszulassender Gast)
//     Client -> Server: Id = Ziel (Host -> Gast) bzw. leer (Gast -> Host). Server -> Client: Id = Absender ('host' oder 'p1', 'p2' ...).
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LEN = 5;
const ID_RE = /^[A-Za-z0-9_]{1,12}$/;
export const PROTOCOL = 1;

export const normalizeCode = (t) => {
  const s = String(t || '').toUpperCase().replace(/[\s-]/g, '');
  return s.length === CODE_LEN && [...s].every((c) => ALPHABET.includes(c)) ? s : '';
};

/** Zufälliger Code, den noch kein Raum benutzt. */
function freshCode(rooms, rnd) {
  for (let tries = 0; tries < 50; tries++) {
    let s = '';
    for (let i = 0; i < CODE_LEN; i++) s += ALPHABET[Math.floor(rnd() * ALPHABET.length)];
    if (!rooms.has(s)) return s;
  }
  return '';
}

/**
 * createHub(limits, rnd): verwaltet Räume. Verbindungen sind Objekte mit send(text), getBuffered() (Bytes), close().
 * limits: { maxRooms, maxGuests, maxRoomsPerIp, fastDropBytes, rateHost, rateGuest, maxFrame, idleMs,
 *            joinFailMax (Fehlversuche je Fenster), joinFailWindowMs, joinBanMs }
 */
export function createHub(limits, rnd = Math.random) {
  const rooms = new Map();   // Code -> { code, host, guests: Map id -> client, next, last, ip }
  const stats = { frames: 0, dropped: 0, refused: 0 };
  const fails = new Map();   // IP -> { n, start, until }: Fehlversuche beim Beitreten je Adresse (nicht je Verbindung)
  const FAILS_MAX_IPS = 5000;
  const failMax = limits.joinFailMax || 20, failWin = limits.joinFailWindowMs || 60000, failBan = limits.joinBanMs || 60000;

  const banned = (ip, now = Date.now()) => (fails.get(ip)?.until || 0) > now;
  function noteFail(ip, now = Date.now()) {
    let f = fails.get(ip);
    if (!f || (!(f.until > now) && (f.until || now - f.start > failWin))) {
      if (!f && fails.size >= FAILS_MAX_IPS) return;   // Speicherschutz: bei Überlauf nicht weiter mitzählen
      f = { n: 0, start: now, until: 0 }; fails.set(ip, f);
    }
    if (++f.n >= failMax) f.until = now + failBan;
  }

  const ctl = (c, obj) => c.conn.send(JSON.stringify(obj));
  const touch = (r) => { r.last = Date.now(); };

  function closeRoom(r, why) {
    if (!rooms.delete(r.code)) return;
    for (const g of r.guests.values()) { g.room = null; ctl(g, { t: 'closed', why }); g.conn.close(); }
    r.guests.clear();
    if (r.host.room) { r.host.room = null; ctl(r.host, { t: 'closed', why }); r.host.conn.close(); }
  }

  function onHost(c) {
    if (c.room) return ctl(c, { t: 'err', c: 'busy' });
    if (rooms.size >= limits.maxRooms) { stats.refused++; return ctl(c, { t: 'err', c: 'server-full' }); }
    let own = 0;
    for (const r of rooms.values()) if (r.ip === c.ip) own++;
    if (own >= limits.maxRoomsPerIp) { stats.refused++; return ctl(c, { t: 'err', c: 'server-full' }); }
    const code = freshCode(rooms, rnd);
    if (!code) return ctl(c, { t: 'err', c: 'server-full' });
    const r = { code, host: c, guests: new Map(), next: 1, last: Date.now(), ip: c.ip };
    rooms.set(code, r);
    c.room = r; c.role = 'host'; c.id = 'host';
    ctl(c, { t: 'hosted', code, max: limits.maxGuests });
  }

  function onJoin(c, m) {
    if (c.room) return ctl(c, { t: 'err', c: 'busy' });
    // Gleiche Antwort für gesperrt / unbekannter Code / voller Raum: aus der Antwort ist kein Code ablesbar.
    const refuse = () => { stats.refused++; noteFail(c.ip); return ctl(c, { t: 'err', c: 'no-room' }); };
    if (banned(c.ip)) { stats.refused++; return ctl(c, { t: 'err', c: 'no-room' }); }
    const r = rooms.get(normalizeCode(m.code));
    if (!r || r.guests.size >= limits.maxGuests) return refuse();
    c.id = 'p' + r.next++; c.room = r; c.role = 'guest';
    r.guests.set(c.id, c);
    touch(r);
    ctl(c, { t: 'joined', code: r.code });
    ctl(r.host, { t: 'peer', id: c.id });
  }

  /** Steuer-Nachricht (JSON-Text) einer Verbindung. */
  function control(c, text) {
    let m;
    try { m = JSON.parse(text); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'ping') return ctl(c, { t: 'pong', n: typeof m.n === 'number' ? m.n : 0 });
    if (m.t === 'host' || m.t === 'join') {
      if (m.v !== PROTOCOL) return ctl(c, { t: 'err', c: 'version' });
      return m.t === 'host' ? onHost(c) : onJoin(c, m);
    }
    if (m.t === 'kick' && c.role === 'host' && c.room) {
      const g = c.room.guests.get(String(m.id));
      if (g) { ctl(g, { t: 'closed', why: 'kicked' }); g.conn.close(); }
    }
  }

  const forward = (to, fast, from, payload) => {
    if (fast && to.conn.getBuffered() > limits.fastDropBytes) { stats.dropped++; return; }
    to.conn.send((fast ? 'F' : 'D') + from + payload);
  };

  /** Daten-Rahmen: nur Absender-Rolle und Id prüfen, Nutzlast unverändert weitergeben. */
  function data(c, text) {
    const r = c.room;
    if (!r || text.length > limits.maxFrame) return;
    const bar = text.indexOf('|');
    if (bar < 1 || bar > 14) return;
    const kind = text[0], id = text.slice(1, bar), payload = text.slice(bar);
    stats.frames++;
    touch(r);
    if (c.role === 'guest') {
      if (kind === 'D' || kind === 'F') forward(r.host, kind === 'F', c.id, payload);
    } else if (kind === 'D' || kind === 'F') {
      const g = ID_RE.test(id) && r.guests.get(id);
      if (g) forward(g, kind === 'F', 'host', payload);
    } else if (kind === 'B' || kind === 'G') {
      for (const [gid, g] of r.guests) if (gid !== id) forward(g, kind === 'G', 'host', payload);
    }
  }

  return {
    rooms, stats, fails,
    /** Neue Verbindung anmelden. Gibt das Verbindungsobjekt zurück, das message/close braucht. */
    connect(conn, ip = '?') {
      return { conn, ip, room: null, role: null, id: null, tokens: limits.rateGuest, stamp: Date.now() };
    },
    /** Ein Text-Rahmen vom Client. Gibt false zurück, wenn die Verbindung wegen Überlast getrennt werden soll. */
    message(c, text) {
      const now = Date.now();
      const rate = c.role === 'host' ? limits.rateHost : limits.rateGuest;
      c.tokens = Math.min(rate, c.tokens + ((now - c.stamp) / 1000) * rate);
      c.stamp = now;
      if (--c.tokens < -rate) return false;           // dauerhaft über der Grenze
      if (c.tokens < 0) { stats.dropped++; return true; } // kurz über der Grenze: Rahmen verwerfen
      if (typeof text !== 'string' || !text) return true;
      if (text[0] === '{') { if (text.length < 2000) control(c, text); } else data(c, text);
      return true;
    },
    close(c) {
      const r = c.room;
      if (!r) return;
      c.room = null;
      if (c.role === 'host') closeRoom(r, 'host-left');
      else if (r.guests.get(c.id) === c) { r.guests.delete(c.id); if (r.host.room) ctl(r.host, { t: 'leave', id: c.id }); }
    },
    /** Räume ohne Verkehr schließen (Aufräumen). */
    sweep(now = Date.now()) {
      for (const r of [...rooms.values()]) if (now - r.last > limits.idleMs) closeRoom(r, 'idle');
      for (const [ip, f] of fails) if (f.until <= now && now - f.start > failWin) fails.delete(ip);
    },
    closeAll(why = 'server-stop') { for (const r of [...rooms.values()]) closeRoom(r, why); },
  };
}
