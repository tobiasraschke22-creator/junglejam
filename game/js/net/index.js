// Einstieg der Netz-Schicht. Spiellogik importiert nur von hier.
// Zweite Implementierung (Relay per WebSocket) spaeter hier einhaengen, gleiche Schnittstelle (transport.js).
export { Transport, Room, Emitter } from './transport.js';
export { createRoom, joinRoom, RtcTransport, DEFAULT_ICE } from './rtc.js';
export { makeRoomCode, normalizeCode } from './room-code.js';
