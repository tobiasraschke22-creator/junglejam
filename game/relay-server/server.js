// Relay-Server für Jungle Strike (Mehrspieler, Weg "eigener Server"). Nur ein Weiterleiter, keine Spiel-Logik.
// Start:  npm install  &&  PORT=8787 node server.js
// Einstellungen per Umgebungsvariablen (alle optional):
//   PORT (8787)  HOST (0.0.0.0)  MAX_ROOMS (200)  MAX_GUESTS (63)  MAX_ROOMS_PER_IP (3)  MAX_FRAME (65536)
//   RATE_HOST (4000)  RATE_GUEST (300)  IDLE_MIN (120)  ALLOWED_ORIGINS (kommagetrennt, leer = alle)
//   MAX_CONNS (500)  TRUST_PROXY (gesetzt = X-Forwarded-For zählt, nur hinter eigenem Proxy!)
//   JOIN_FAIL_MAX (20)  JOIN_FAIL_WINDOW_SEC (60)  JOIN_BAN_SEC (60)  (Fehlversuche beim Beitreten je IP)
//   TLS_CERT + TLS_KEY (Pfade; gesetzt = wss:// direkt, sonst ws:// hinter einem Proxy mit Zertifikat)
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import { WebSocketServer } from 'ws';
import { createHub } from './rooms.js';

const env = (k, d) => { const v = Number(process.env[k]); return Number.isFinite(v) && v > 0 ? v : d; };
const limits = {
  maxRooms: env('MAX_ROOMS', 200), maxGuests: env('MAX_GUESTS', 63), maxRoomsPerIp: env('MAX_ROOMS_PER_IP', 3),
  maxFrame: env('MAX_FRAME', 65536), fastDropBytes: 262144, rateHost: env('RATE_HOST', 4000), rateGuest: env('RATE_GUEST', 300),
  idleMs: env('IDLE_MIN', 120) * 60000,
  joinFailMax: env('JOIN_FAIL_MAX', 20), joinFailWindowMs: env('JOIN_FAIL_WINDOW_SEC', 60) * 1000, joinBanMs: env('JOIN_BAN_SEC', 60) * 1000,
};
const maxConns = env('MAX_CONNS', 500);
const trustProxy = !!process.env.TRUST_PROXY && process.env.TRUST_PROXY !== '0' && process.env.TRUST_PROXY !== 'false';
const origins = (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
const hub = createHub(limits);

const onHttp = (req, res) => {
  if (req.url === '/health' || req.url === '/') {
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ ok: true, name: 'junglejam-relay', rooms: hub.rooms.size, frames: hub.stats.frames, dropped: hub.stats.dropped, refused: hub.stats.refused }));
  } else { res.writeHead(404); res.end(); }
};
const useTls = process.env.TLS_CERT && process.env.TLS_KEY;
const server = useTls
  ? https.createServer({ cert: fs.readFileSync(process.env.TLS_CERT), key: fs.readFileSync(process.env.TLS_KEY) }, onHttp)
  : http.createServer(onHttp);

const wss = new WebSocketServer({
  server, maxPayload: limits.maxFrame, perMessageDeflate: false,
  verifyClient: ({ origin }, done) => {
    if (wss.clients.size >= maxConns) return done(false, 503, 'server-full');
    done(!origins.length || origins.includes(origin), 403, 'origin');
  },
});

wss.on('connection', (ws, req) => {
  // X-Forwarded-For ist frei fälschbar: nur mit TRUST_PROXY (Server hinter eigenem Proxy) beachten.
  const fwd = trustProxy ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '';
  const ip = fwd || req.socket.remoteAddress || '?';
  const c = hub.connect({
    send: (t) => { if (ws.readyState === 1) ws.send(t); },
    getBuffered: () => ws.bufferedAmount,
    close: () => { try { ws.close(1000); } catch { /* schon zu */ } },
  }, ip);
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  const hello = setTimeout(() => { if (!c.room) ws.close(1008, 'hello-timeout'); }, 10000);
  ws.on('message', (data, isBinary) => {
    if (isBinary) return;
    if (!hub.message(c, data.toString())) ws.close(1008, 'rate');
  });
  ws.on('close', () => { clearTimeout(hello); hub.close(c); });
  ws.on('error', () => { /* close folgt */ });
});

const beat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false;
    try { ws.ping(); } catch { /* egal */ }
  }
  hub.sweep();
}, 20000);

const port = env('PORT', 8787), host = process.env.HOST || '0.0.0.0';
server.listen(port, host, () => console.log(`[relay] ${useTls ? 'wss' : 'ws'}://${host}:${port}  (Räume max. ${limits.maxRooms}, Gäste je Raum max. ${limits.maxGuests})`));

const stop = () => { clearInterval(beat); hub.closeAll(); wss.close(); server.close(); setTimeout(() => process.exit(0), 500).unref(); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
