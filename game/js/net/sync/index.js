// Synchronisation ueber die Verbindungsschicht (Multiplayer E2). Einstieg: attachSync(ctx, room) -> ctx.net.
// Einzelspiel bleibt unveraendert: ohne attachSync ist ctx.net nicht gesetzt (Schalter "Netz aktiv" = ctx.net?.active).
//   Host = Autoritaet (Schaden, Tod, Respawn, Punkte). Gaeste senden Pose, Schuesse und Treffer-Meldungen; entfernte Spieler
//   erscheinen als RemoteAvatar (avatar.js) mit Interpolation (interp.js). Nachrichten: protocol.js.
// Bedingung: Spiel laeuft (ctx.match, ctx.player, ctx.ai existieren). Aufrufer ruft ctx.net?.update(dt) einmal pro Bild (main.js).
import { isSync, MSG } from './protocol.js';
import { createRegistry } from './registry.js';
import { createHost } from './host.js';
import { createGuest } from './guest.js';

export function attachSync(ctx, room) {
  if (ctx.net) ctx.net.detach();
  const t0 = performance.now();
  const offs = [];
  const S = {
    ctx, room, role: room.role, active: true, me: null, allowEnd: false,
    reg: createRegistry(ctx),
    now: () => (performance.now() - t0) / 1000,
    send: (peerId, msg, reliable = true) => room.send(peerId, msg, { reliable }),
    sendHost: (msg, reliable = true) => room.send('host', msg, { reliable }),
    bcast: (msg, reliable = true, except) => room.broadcast(msg, { reliable }, except),
    detach: () => api.detach(),
    listen(name, fn) { offs.push(ctx.events.on(name, (e) => { if (S.active) fn(e); })); },
  };
  const side = room.role === 'host' ? createHost(S) : createGuest(S);

  const onMsg = (msg, peerId) => { if (S.active && isSync(msg)) side.onMessage(msg, peerId); };
  const onPeer = (peerId) => { if (S.active) side.onPeer(peerId); };
  const onClose = () => api.detach();
  room.on('message', onMsg);
  room.on('peer', onPeer);
  room.on('close', onClose);

  const api = {
    S,
    role: room.role,
    get active() { return S.active; },
    get me() { return S.me; },
    get avatars() { return S.reg.avatars; },
    update(dt) {
      if (!S.active) return;
      side.update(dt);
      S.reg.update(dt, S.now());
    },
    detach() {
      if (!S.active) return;
      try { room.broadcast({ t: MSG.bye }, { reliable: true }); } catch (e) { /* Verbindung schon zu */ }
      S.active = false;
      for (const off of offs) off();
      room.off('message', onMsg); room.off('peer', onPeer); room.off('close', onClose);
      side.dispose();
      S.reg.dispose();
      if (ctx.net === api) ctx.net = null;
    },
  };
  ctx.net = api;
  return api;
}
