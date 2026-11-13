// Host: die lokalen Bots (ai/) als Netz-Teilnehmer fuehren (Multiplayer E4). Die KI laeuft nur auf dem Host; Gaeste sehen die Bots
// als RemoteAvatar (Roster + Posen wie bei Menschen). Treffer auf Bots laufen ueber claim.js -> ctx.match.applyDamage.
// Kein Eingriff in ai/: Bots bekommen nur netId (Kennung 'b0', 'b1' ...) und die Marke netBot.
import { MSG, packPose } from './protocol.js';
import { rosterEntry } from './roster.js';

const SHOT_NEAR = 180;      // m: Schuesse von Bots weiter weg von allen Menschen werden nicht uebertragen (spart Datenmenge)

export const isNetBot = (a) => !!a && a.netBot === true;

export function createBotSync(S) {
  const { ctx, reg } = S;
  const known = new Set();
  let no = 0;

  /** Neue Bots der KI anmelden (netId + Verzeichnis); gibt die neu entdeckten zurueck. */
  function scan() {
    const fresh = [];
    const list = ctx.ai && ctx.ai.bots ? ctx.ai.bots : [];
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (known.has(b)) continue;
      known.add(b);
      b.netBot = true;
      reg.setLocal('b' + (no++), b);
      fresh.push(b);
    }
    return fresh;
  }

  const entry = (b) => ({ ...rosterEntry(b), bot: 1 });
  scan();

  const humansNear = (x, z, r) => {
    const p = ctx.player;
    if (p && Math.hypot(p.position.x - x, p.position.z - z) < r) return true;
    for (const a of reg.avatars) if (Math.hypot(a.position.x - x, a.position.z - z) < r) return true;
    return false;
  };

  return {
    /** Roster-Eintraege aller Bots (Willkommensnachricht an neue Gaeste). */
    roster() { scan(); return [...known].map(entry); },
    /** Posen aller lebenden Bots fuer die Posen-Nachricht (Eintrag = [id, ...Pose]). Meldet neue Bots vorher per join. */
    poses() {
      for (const b of scan()) S.bcast({ t: MSG.join, p: entry(b) });
      const out = [];
      for (const b of known) {
        if (!b.alive) continue;
        const p = packPose(b, { aiming: (b.aimRaised || 0) > 0.6, reloading: (b.reloadFrac || 0) > 0 || (b.reloadT || 0) > 0 });
        out.push([b.netId, ...p]);
      }
      return out;
    },
    /** Schuss eines Bots (Ereignis 'shot'): als Meldung fuer die Gaeste, oder null (zu weit weg von allen Menschen). */
    shotFor(e, makeMsg) {
      const b = e.shooter;
      if (!isNetBot(b) || !b.netId || !e.origin || !e.dir) return null;
      if (!humansNear(b.position.x, b.position.z, SHOT_NEAR)) return null;
      return makeMsg(b.netId, e.weapon, e.origin, e.dir);
    },
    dispose() {
      for (const b of known) { b.netId = null; b.netBot = false; }
      known.clear();
    },
  };
}
