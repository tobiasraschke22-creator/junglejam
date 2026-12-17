// Host-Seite der Synchronisation: Gaeste aufnehmen (Avatar + Roster), Posen verteilen, Treffer-Meldungen pruefen,
// Ergebnisse (Schaden, Tod, Respawn, Punkte) an alle senden. Der Host rechnet allein; Schaden laeuft nur ueber ctx.match.applyDamage.
import { WEAPONS } from '../../config.js';
import { MSG, RATE, unpackPose, isShotId } from './protocol.js';
import { applyClaim } from './claim.js';
import { playRemoteShot, shotMessage } from './fx-remote.js';
import { createPoseTimer, broadcastPoses } from './poses.js';
import { rosterEntry } from './roster.js';
import { createBotSync, isNetBot } from './bots-host.js';
import { createConquestHost } from './conquest-sync.js';
import { createFrontlineHost } from './frontline-sync.js';
import { createCaptureHost } from './capture-sync.js';
import { createWorldHost } from './world-sync.js';

const MAX_SHOTS_PER_S = 20;   // Schuss-Meldungen pro Gast und Sekunde

export function createHost(S) {
  const { ctx, room, reg } = S;
  const match = ctx.match;
  S.me = 'host';
  reg.setLocal('host', ctx.player);
  ctx.player.netId = 'host';
  const bots = createBotSync(S);  // lokale Bots als Netz-Teilnehmer (bots-host.js)
  S.botSync = bots;
  const cq = createConquestHost(S);   // Eroberung: Flaggen + Tickets verteilen (conquest-sync.js), sonst null
  S.cqHost = cq;
  const fl = createFrontlineHost(S);   // Frontlinie: Stand, Ereignisse, Trupps, Befehle der Gaeste (frontline-sync.js), sonst null
  const cp = createCaptureHost(S);     // Gefangennahme: Stand verteilen (capture-sync.js), sonst null
  const wx = createWorldHost(S);       // Sandkasten: Explosionen verteilen (world-sync.js), sonst null
  const guests = new Map();      // peerId -> { avatar, rateT, rateN, shotT, shotN }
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
    g = { avatar, rateT: 0, rateN: 0, shotT: 0, shotN: 0 };
    guests.set(peerId, g);
    S.bcast({ t: MSG.join, p: rosterEntry(avatar) }, undefined, peerId);
    return g;
  }

  // The host traces remote small-arms fire against its own intact cover.
  // Explosions in sandbox arrive separately through world-sync.
  if (ctx.destruct?.panels) S.listen('shot', ({shooter,weapon,origin,dir}) => {
    const w=WEAPONS[weapon];
    if (!shooter?.isRemote || !w || w.projectile || !origin || !dir ||
        origin.distanceToSquared(shooter.position)>16) return;
    const hit=ctx.physics.raycast(origin,dir,w.range,{ignore:shooter});
    if (!hit?.collider?.data?.structure && hit?.collider?.data?.obj?.type!=='masonry') return;
    const falloff=Math.max(0,hit.distance-w.falloffStart)/Math.max(1,w.range-w.falloffStart);
    const damage=w.damage*(w.structureMul||1)*(w.beam?60/w.rpm:1)*(1-.45*Math.min(1,falloff));
    ctx.destruct.damage(hit.collider,damage,hit.point,dir,shooter);
  });
  function sendLandscape(rows,peerId){
    for(let i=0;i<rows.length;i+=160){
      const msg={t:'s.land',rows:rows.slice(i,i+160),initial:!!peerId};
      if(peerId)S.send(peerId,msg);else S.bcast(msg);
    }
  }
  S.listen('landscapeDamage',rows=>sendLandscape(rows));
  S.listen('wallBreached', () => S.bcast({t:'s.breach', walls:ctx.destruct.panels.snapshot()}));
  function welcome(peerId) {
    const g = addGuest(peerId);
    const roster = [rosterEntry(ctx.player, 'Host'), ...reg.avatars.filter((a) => a !== g.avatar).map((a) => rosterEntry(a)), ...bots.roster()];
    S.send(peerId, { t: MSG.welcome, walls:ctx.destruct?.panels?.snapshot(), you: peerId, team: g.avatar.team, name: g.avatar.name, roster, s: { ...match.score }, tl: match.timeLeft });
    if(ctx.destruct?.landscape)sendLandscape(ctx.destruct.landscape.snapshot(),peerId);
    if (cq) cq.snapshotTo(peerId);
    if (fl) fl.snapshotTo(peerId);
    if (cp) cp.snapshotTo(peerId);
    if (!g.avatar.alive) match.respawn(g.avatar);      // 'spawn'-Ereignis verteilt die Startposition
  }

  const onMessage = (msg, peerId) => {
    const g = guests.get(peerId);
    switch (msg.t) {
      case MSG.hello: welcome(peerId); break;
      case MSG.pose: {
        if (!g) break;
        const p = unpackPose(msg.p);
        const av = g.avatar;
        if (!p || !(av.alive || av.wantAlive)) break;
        // kurz nach dem Respawn: noch unterwegs befindliche Posen vom Todesort verwerfen (kein Aufblitzen)
        if (performance.now() - av.spawnMs < 1500 && Math.hypot(p.x - av.position.x, p.z - av.position.z) > 25) break;
        av.lastPose = msg.p; av.pushPose(S.now(), p);
        break;
      }
      case MSG.shot:
        if (!g || !g.avatar.alive || !isShotId(msg.w)) break;
        if (S.now() - g.shotT > 1) { g.shotT = S.now(); g.shotN = 0; }
        if (++g.shotN > MAX_SHOTS_PER_S) break;        // Schuss-Meldungen begrenzen (wie Treffer-Meldungen)
        msg.id = peerId;
        if (playRemoteShot(ctx, g.avatar, msg)) S.bcast({ t: MSG.shot, ...msg }, undefined, peerId);
        break;
      case MSG.hit: if (g) applyClaim(S, peerId, msg, g); break;
      case MSG.flc: case MSG.flu: if (g && fl) fl.onGuest(msg, g.avatar, peerId); break;
      case MSG.wx: if (g && wx) wx.onGuest(msg, g, peerId); break;
      case MSG.bye: removeGuest(peerId); break;
      default: break;
    }
  };

  // ---- Ergebnisse an alle verteilen
  S.listen('damage', (e) => {
    const t = e.target;
    if (!t || !t.netId) return;
    if (isNetBot(t) && !(e.attacker && e.attacker.isRemote)) return;   // Bot-Schaden nur melden, wenn ein Gast getroffen hat (Treffer-Rueckmeldung)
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
  S.listen('matchEnd', (e) => S.bcast({ t: MSG.end, winner: e.winner, s: { ...match.score }, tk: e.tickets ? [Math.round(e.tickets.A), Math.round(e.tickets.B)] : undefined }));
  S.listen('shot', (e) => {
    if (e.shooter === ctx.player) S.bcast({ t: MSG.shot, ...shotMessage('host', e.weapon, e.origin, e.dir) });
    else if (isNetBot(e.shooter)) { const m = bots.shotFor(e, shotMessage); if (m) S.bcast({ t: MSG.shot, ...m }); }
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
      if (cq) cq.update(dt);
      if (fl) fl.update(dt);
      if (cp) cp.update(dt);
      stateT += dt;
      if (stateT >= RATE.state) { stateT = 0; S.bcast({ t: MSG.state, s: { ...match.score }, tl: Math.round(match.timeLeft * 10) / 10 }); }
    },
    dispose() { if (fl) fl.dispose(); room.off('peerleave', onLeave); guests.clear(); bots.dispose(); S.botSync = null; S.cqHost = null; },
  };
}
