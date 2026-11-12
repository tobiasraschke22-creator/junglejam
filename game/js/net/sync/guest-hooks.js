// Gast: lokale Spielregeln abschalten, die der Host allein entscheidet. Ueberschreibt Methoden der Match-Instanz
// (nur solange das Netz aktiv ist; remove() stellt die urspruenglichen Methoden aus der Klasse wieder her).
import { MSG } from './protocol.js';

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;

export function installGuestHooks(S) {
  const { ctx } = S;
  const match = ctx.match;
  const proto = Object.getPrototypeOf(match);

  // Schaden: gegen Netz-Spieler nie lokal anwenden, sondern als Treffer-Meldung an den Host.
  match.applyDamage = function (target, amount, attacker, info = {}) {
    if (!S.active || !target || !target.netId) return proto.applyDamage.call(this, target, amount, attacker, info);
    if (!S.me || !target.alive || !(amount > 0)) return 0;
    const mine = ctx.player;
    const byMe = attacker === mine;
    const env = target === mine && !attacker;              // Sturz, Feuer, Einsturz am eigenen Spieler
    if (!byMe && !env) return 0;                           // Schaden lokaler Bots o. ae. gilt nicht (Host entscheidet)
    const d = info.dir;
    S.sendHost({
      t: MSG.hit, id: target.netId, a: r1(amount), w: info.weapon || null, hs: info.headshot ? 1 : 0, ex: info.explosive ? 1 : 0, at: byMe ? 1 : 0,
      d: d ? [r2(d.x), r2(d.y), r2(d.z)] : undefined,
    });
    return 0;
  };
  // Tod / Wiederbelebung / Rundenende kommen vom Host
  match.kill = function (victim, killer, info) {
    if (S.active && victim && victim.netId) return;
    return proto.kill.call(this, victim, killer, info);
  };
  match.respawn = function (actor) {
    if (S.active && actor && actor.netId) { actor.respawnTimer = 0; return; }
    return proto.respawn.call(this, actor);
  };
  match.end = function () {
    if (S.active && !S.allowEnd) return;
    return proto.end.call(this);
  };

  return () => { delete match.applyDamage; delete match.kill; delete match.respawn; delete match.end; };
}
