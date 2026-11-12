// Host-Seite der Synchronisation: Gaeste aufnehmen (Avatar + Roster), Posen verteilen, Treffer-Meldungen pruefen,
// Ergebnisse (Schaden, Tod, Respawn, Punkte) an alle senden. Der Host rechnet allein; Schaden laeuft nur ueber ctx.match.applyDamage.
import { MSG, RATE, unpackPose } from './protocol.js';
import { applyClaim } from './claim.js';
import { playRemoteShot, shotMessage } from './fx-remote.js';
import { createPoseTimer, broadcastPoses } from './poses.js';
import { rosterEntry } from './roster.js';

export function createHost(S) {
  const { ctx, room, reg } = S;
  const match = ctx.match;
  S.me = 'host';
  reg.setLocal('host', ctx.player);
  ctx.player.netId = 'host';
  const guests = new Map();      // peerId -> { avatar, rateT, rateN }
  let guestNo = 0, stateT = 0;

  const teamForNew = () => {
    const n = { A: 0, B: 0 };
    n[ctx.player.team]++;
    for (const g of guests.values()) n[g.avatar.team]++;
    return n.B <= n.A ? 'B' : 'A';
  };

  function addGuest(peerId) {
    let g = guests.get(peerId);
    if (g) return g;
    const team = teamForNew();
    const avatar = reg.addAvatar({ id: peerId, name: 'Gast ' + (++guestNo), team });
    g = { avatar, rateT: 0, rateN: 0 };
    guests.set(peerId, g);
    S.bcast({ t: MSG.join, p: rosterEntry(avatar) }, undefined, peerId);
    return g;
  }

  function welcome(peerId) {
    const g = addGuest(peerId);
    const roster = [rosterEntry(ctx.player, 'Host'), ...reg.avatars.filter((a) => a !== g.avatar).map((a) => rosterEntry(a))];
    S.send(peerId, { t: MSG.welcome, you: peerId, team: g.avatar.team, name: g.avatar.name, roster, s: { ...match.score }, tl: match.timeLeft });
    if (!g.avatar.alive) match.respawn(g.avatar);      // 'spawn'-Ereignis verteilt die Startposition
  }

  const onMessage = (msg, peerId) => {
    const g = guests.get(peerId);
    switch (msg.t) {
      case MSG.hello: welcome(peerId); break;
      case MSG.pose: {
        if (!g) break;
        const p = unpackPose(msg.p);
        if (p && (g.avatar.alive || g.avatar.wantAlive)) { g.avatar.lastPose = msg.p; g.avatar.pushPose(S.now(), p); }
        break;
      }
      case MSG.shot:
        if (!g || !g.avatar.alive) break;
        msg.id = peerId;
        if (playRemoteShot(ctx, g.avatar, msg)) S.bcast({ t: MSG.shot, ...msg }, undefined, peerId);
        break;
      case MSG.hit: if (g) applyClaim(S, peerId, msg, g); break;
      case MSG.bye: removeGuest(peerId); break;
      default: break;
    }
  };

  // ---- Ergebnisse an alle verteilen
  S.listen('damage', (e) => {
    const t = e.target;
    if (!t || !t.netId) return;
    S.bcast({ t: MSG.dmg, id: t.netId, hp: Math.max(0, Math.round(t.health)), atk: e.attacker && e.attacker.netId ? e.attacker.netId : null, a: Math.round(e.amount), hs: e.headshot ? 1 : 0, w: e.weapon });
  });
  S.listen('kill', (e) => {
    const v = e.victim;
    if (!v || !v.netId) return;
    S.bcast({ t: MSG.kill, v: v.netId, k: e.killer && e.killer !== v && e.killer.netId ? e.killer.netId : null, w: e.weapon, hs: e.headshot ? 1 : 0, rt: Math.round(v.respawnTimer * 10) / 10, s: { ...match.score } });
  });
  S.listen('spawn', (e) => {
    const a = e.actor;
    if (!a || !a.netId) return;
    const r = (v) => Math.round(v * 100) / 100;
    S.bcast({ t: MSG.spawn, id: a.netId, x: r(a.position.x), y: r(a.position.y), z: r(a.position.z), yaw: r(a.yaw), pr: a.protectTimer || 0 });
  });
  S.listen('matchEnd', (e) => S.bcast({ t: MSG.end, winner: e.winner, s: { ...match.score } }));
  S.listen('shot', (e) => {
    if (e.shooter === ctx.player) S.bcast({ t: MSG.shot, ...shotMessage('host', e.weapon, e.origin, e.dir) });
  });

  function removeGuest(peerId) {
    if (!guests.delete(peerId)) return;
    reg.removeAvatar(peerId);
    S.bcast({ t: MSG.leave, id: peerId });
  }
  const onLeave = (peerId) => removeGuest(peerId);
  room.on('peerleave', onLeave);
  S.bcast({ t: MSG.ready });                                   // Gaeste, die schon verbunden sind, melden sich mit hello

  const poseTick = createPoseTimer(() => broadcastPoses(S));
  return {
    guests,
    onMessage,
    onPeer(peerId) { S.send(peerId, { t: MSG.ready }); },
    update(dt) {
      poseTick(dt);
      stateT += dt;
      if (stateT >= RATE.state) { stateT = 0; S.bcast({ t: MSG.state, s: { ...match.score }, tl: Math.round(match.timeLeft * 10) / 10 }); }
    },
    dispose() { room.off('peerleave', onLeave); guests.clear(); },
  };
}
