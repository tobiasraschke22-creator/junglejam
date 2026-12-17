// Gast-Seite der Synchronisation: eigene Pose und Schuesse an den Host, Ergebnisse des Hosts anwenden, Mitspieler per Interpolation zeigen.
import { MSG, unpackPose } from './protocol.js';
import { playRemoteShot, shotMessage } from './fx-remote.js';
import { createPoseTimer, localPose } from './poses.js';
import { installGuestHooks } from './guest-hooks.js';
import { createConquestGuest } from './conquest-sync.js';
import { createFrontlineGuest } from './frontline-sync.js';
import { createCaptureGuest } from './capture-sync.js';
import { createWorldGuest } from './world-sync.js';
import { applyDmg, applyKill, applySpawn, applyState, applyEnd, applyScore } from './guest-apply.js';

export function createGuest(S) {
  const { ctx, reg } = S;
  let removeHooks = null;
  const cq = createConquestGuest(S);   // Eroberung: Stand vom Host anzeigen (conquest-sync.js), sonst null
  const fl = createFrontlineGuest(S);  // Frontlinie: Stand, Trupps, Befehle vom Host, eigene Befehle an den Host (frontline-sync.js)

  const cp = createCaptureGuest(S);    // Gefangennahme: Stand vom Host anzeigen (capture-sync.js), sonst null
  const wx = createWorldGuest(S);      // Sandkasten: Explosionen nachspielen und melden (world-sync.js), sonst null

  const addRoster = (e) => {
    if (!e || e.id === S.me || !e.id) return;
    const a = reg.addAvatar({ id: e.id, name: e.name || e.id, team: e.team === 'B' ? 'B' : 'A' });
    a.health = +e.hp || a.maxHealth; a.kills = e.k | 0; a.deaths = e.d | 0;
    a.wantAlive = !!e.alive;
    if (e.bot) a.netBot = true;
  };

  const onMessage = (msg) => {
    switch (msg.t) {
      case MSG.ready: S.sendHost({ t: MSG.hello }); break;
      case 's.land': ctx.destruct?.landscape?.apply(msg.rows,msg.initial); break;
      case 's.breach': ctx.destruct?.panels?.apply(msg.walls); break;
      case MSG.welcome:
        ctx.destruct?.panels?.apply(msg.walls);
        S.me = msg.you;
        reg.setLocal(S.me, ctx.player);
        if (msg.team === 'A' || msg.team === 'B') ctx.player.team = msg.team;
        for (const e of msg.roster || []) addRoster(e);
        applyScore(S, msg.s);
        if (typeof msg.tl === 'number') ctx.match.timeLeft = msg.tl;
        if (!removeHooks) removeHooks = installGuestHooks(S);
        break;
      case MSG.join: addRoster(msg.p); break;
      case MSG.leave: reg.removeAvatar(msg.id); break;
      case MSG.poses:
        for (const e of msg.l || []) {
          if (!Array.isArray(e) || e[0] === S.me) continue;
          const a = reg.get(e[0]);
          const p = a && a.isRemote ? unpackPose(e.slice(1)) : null;
          if (p && (a.alive || a.wantAlive)) a.pushPose(S.now(), p);
        }
        break;
      case MSG.shot: {
        const a = reg.get(msg.id);
        if (a && a.isRemote && a.alive) playRemoteShot(ctx, a, msg);
        break;
      }
      case MSG.dmg: applyDmg(S, msg); break;
      case MSG.kill: applyKill(S, msg); break;
      case MSG.spawn: applySpawn(S, msg); break;
      case MSG.state: applyState(S, msg); break;
      case MSG.conq: if (cq) cq.apply(msg); break;
      case MSG.fl: case MSG.fle: case MSG.fls: case MSG.flo: case MSG.flr: if (fl) fl.onMessage(msg); break;
      case MSG.cap: if (cp) cp.apply(msg); break;
      case MSG.wx: if (wx) wx.apply(msg); break;
      case MSG.end: applyEnd(S, msg); break;
      case MSG.bye: S.detach(); break;
      default: break;
    }
  };

  S.listen('shot', (e) => {
    if (e.shooter === ctx.player && S.me && ctx.player.alive) S.sendHost({ t: MSG.shot, ...shotMessage(S.me, e.weapon, e.origin, e.dir) }, true);
  });

  S.sendHost({ t: MSG.hello });
  const poseTick = createPoseTimer(() => {
    const p = localPose(ctx);
    if (p && S.me) S.sendHost({ t: MSG.pose, p }, false);
  });
  return {
    onMessage,
    onPeer() {},
    update(dt) { poseTick(dt); if (cq) cq.update(dt); if (cp) cp.update(dt); },
    dispose() { if (removeHooks) { removeHooks(); removeHooks = null; } if (cq) cq.dispose(); if (fl) fl.dispose(); if (cp) cp.dispose(); if (wx) wx.dispose(); },
  };
}
