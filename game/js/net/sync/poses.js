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

// Interessenbereich: Posen innerhalb von NEAR Metern um den Gast gehen bei jeder Runde (15 Hz), weiter entfernte hoechstens alle
// FAR_GAP Sekunden (4 Hz, nach Zeit statt nach Zaehler, damit niedrige Bildraten nicht noch seltener senden).
// Ein toter Gast (Zuschauer-Kamera) bekommt alles.
const NEAR = 160;
const FAR_GAP = 0.25;

/** Host: je Gast eine Liste der anderen Posen (Host-Spieler, andere Gaeste, Bots), nach Entfernung gefiltert. */
export function broadcastPoses(S) {
  const { ctx, room, reg } = S;
  const entries = [];
  const hp = localPose(ctx);
  if (hp) entries.push(['host', ...hp]);
  for (const a of reg.avatars) if (a.alive && a.lastPose) entries.push([a.netId, ...a.lastPose]);
  if (S.botSync) entries.push(...S.botSync.poses());
  if (!entries.length) return;
  const now = S.now();
  const last = S.poseLast || (S.poseLast = new Map());          // Gast -> (Teilnehmer -> Zeit des letzten Sendens)
  for (const [peerId] of room.peers) {
    const me = reg.get(peerId);
    const filter = me && me.alive;
    let seen = last.get(peerId);
    if (!seen) last.set(peerId, (seen = new Map()));
    const l = [];
    for (const e of entries) {
      if (e[0] === peerId) continue;
      if (filter && Math.hypot(e[1] - me.position.x, e[3] - me.position.z) > NEAR) {
        const t = seen.get(e[0]);
        if (t !== undefined && now - t < FAR_GAP - 1e-6) continue;
        seen.set(e[0], now);
      }
      l.push(e);
    }
    if (l.length) room.send(peerId, { t: MSG.poses, l }, { reliable: false });
  }
  for (const peerId of last.keys()) if (!room.peers.has(peerId)) last.delete(peerId);
}
