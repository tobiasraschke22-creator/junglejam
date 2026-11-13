// Eigene Pose regelmaessig senden (Gast -> Host) bzw. alle Posen verteilen (Host -> Gaeste).
import { MSG, RATE, packPose } from './protocol.js';

/** Pose des eigenen Spielers (nur wenn er lebt), mit aktueller Waffe aus dem Waffen-System. */
export function localPose(ctx) {
  const pl = ctx.player;
  if (!pl || !pl.alive) return null;
  let hud = null;
  try { hud = ctx.weapons && ctx.weapons.hudInfo ? ctx.weapons.hudInfo() : null; } catch (e) { hud = null; }
  const p = packPose(pl, hud);
  if (hud && hud.weaponId) p[10] = hud.weaponId;
  return p;
}

export function createPoseTimer(onTick) {
  let acc = 0;
  return (dt) => {
    acc += dt;
    if (acc < RATE.pose) return;
    acc = acc % RATE.pose;
    onTick();
  };
}

/** Host: je Gast eine Liste aller anderen Posen (Host-Spieler + andere Gaeste). */
export function broadcastPoses(S) {
  const { ctx, room, reg } = S;
  const entries = [];
  const hp = localPose(ctx);
  if (hp) entries.push(['host', ...hp]);
  for (const a of reg.avatars) if (a.alive && a.lastPose) entries.push([a.netId, ...a.lastPose]);
  if (S.botSync) entries.push(...S.botSync.poses());
  if (!entries.length) return;
  for (const [peerId] of room.peers) {
    const l = entries.filter((e) => e[0] !== peerId);
    if (l.length) room.send(peerId, { t: MSG.poses, l }, { reliable: false });
  }
}
