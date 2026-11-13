// Einstieg der Netz-Schicht. Spiellogik importiert nur von hier.
// Zwei Wege mit gleicher Schnittstelle (transport.js): rtc.js (direkt, WebRTC) und relay.js (eigener Server, WebSocket).
export { Transport, Room, Emitter } from './transport.js';
export { createRoom, joinRoom, RtcTransport, DEFAULT_ICE } from './rtc.js';
export { createRelayRoom, joinRelayRoom, normalizeRelayUrl, RELAY_PROTOCOL } from './relay.js';
export { makeRoomCode, normalizeCode } from './room-code.js';
// Spiel-Synchronisation (E2) bewusst NICHT hier: `net/sync/index.js` (attachSync) haengt am Spiel (three, config) und wird dort geladen,
// damit diese Schicht ohne Spielcode testbar bleibt (tools/net-test.mjs).
