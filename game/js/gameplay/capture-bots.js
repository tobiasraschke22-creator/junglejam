// Gefangennahme (m=capture), Bot-Seite der Regeln: Bots beider Teams nehmen gefallene Gegner auf, tragen sie zur eigenen Basis
// und liefern sie dort ab (+1 Punkt fuer ihr Team). Faellt der Traeger, liegt der Gefangene wieder am Boden (befreit: erneut aufnehmbar
// oder von einem Sanitaeter wiederbelebbar). Die Entscheidungen (wer holt wen, wer jagt / begleitet) stehen in ai/capture-bot.js.
// Spieler-Regeln und Netz-Anzeige bleiben in capture.js / net/sync/capture-sync.js; der Spieler wird nie von Bots getragen.
import * as THREE from 'three';
import { BASES } from '../world/layout.js';

const FREE_HOLD = 8;                 // Sekunden, die ein befreiter Gefangener wieder aufnehmbar am Boden liegt
const _f = new THREE.Vector3();

/** Koerper eines (toten) Bots an eine Stelle setzen (Position + sichtbare Hierarchie). */
export function placeBody(b, x, y, z, yaw) {
  b.position.set(x, y, z);
  const r = b.body && b.body.root;
  if (r) { r.position.set(x, y, z); r.rotation.y = yaw; }
}

export function createCaptureBots(ctx, ui, cfg) {
  const m = ctx.match;
  const rev = () => ctx.classes && ctx.classes.revive;
  const carriers = new Map();                        // Traeger (Bot) -> Gefangener (Bot)
  const B = { carriers, delivered: { A: 0, B: 0 } };
  const mine = (bot) => bot.team === ctx.player.team;

  /** Bot `bot` nimmt den gefallenen Gegner-Bot `v` auf. */
  B.pickUp = (bot, v) => {
    const r = rev();
    if (m.over || !r || !bot || !v || !bot.alive || bot.vehicle || bot.vehTask || carriers.has(bot)) return false;
    if (v.alive || v.isPlayer || v.team === bot.team || !r.downed.has(v)) return false;
    r.downed.delete(v);                              // Gegner-Sanitaeter koennen ihn nicht mehr wiederbeleben
    if (ctx.ai.S.ragdolls) ctx.ai.S.ragdolls.stop(v);
    carriers.set(bot, v); bot.carrying = v;
    v.respawnTimer = Math.max(v.respawnTimer, 2);
    return true;
  };

  /** Traeger faellt aus (tot, im Fahrzeug): Gefangener liegt wieder da und ist befreit. */
  B.release = (bot) => {
    const v = carriers.get(bot);
    if (!v) return;
    carriers.delete(bot); bot.carrying = null;
    if (m.over || v.alive) return;
    const { x, z } = bot.position, y = ctx.physics.heightAt(x, z) + 0.05;
    placeBody(v, x, y, z, v.yaw);
    v.respawnTimer = Math.max(v.respawnTimer, FREE_HOLD);
    const r = rev();
    if (r) r.downed.set(v, { t: FREE_HOLD, x, y, z });
  };

  B.deliver = (bot) => {
    const v = carriers.get(bot);
    if (!v) return;
    carriers.delete(bot); bot.carrying = null;
    v.respawnTimer = 0.2;                            // er steht in seiner eigenen Basis wieder auf
    B.delivered[bot.team]++;
    m.score[bot.team]++;
    ctx.events.emit('captureDelivered', { carrier: bot, prisoner: v, team: bot.team });
    ui.toast(mine(bot) ? `KAMERAD LIEFERT EINEN GEFANGENEN AB – ${m.score[bot.team]} von ${m.scoreLimit}` : `GEGNER LIEFERT EINEN GEFANGENEN AB – ${m.score[bot.team]} von ${m.scoreLimit}`, mine(bot) ? '#7ee07e' : '#ff6a5a');
    if (m.score[bot.team] >= m.scoreLimit) m.end();
  };

  /** Pro Bild: Gefangene an ihren Traegern halten, Abgabe pruefen, ausgefallene Traeger loesen. */
  B.update = () => {
    for (const [bot, v] of carriers) {
      if (m.over || v.alive) { carriers.delete(bot); bot.carrying = null; continue; }
      if (!bot.alive || bot.vehicle || bot.vehTask) { B.release(bot); continue; }
      v.respawnTimer = Math.max(v.respawnTimer, 2);
      bot.flatForward(_f);
      placeBody(v, bot.position.x - _f.x * 0.55, bot.position.y + 0.7, bot.position.z - _f.z * 0.55, bot.yaw);
      const base = BASES[bot.team];
      if (Math.hypot(base.x - bot.position.x, base.z - bot.position.z) < cfg.deliverR) B.deliver(bot);
    }
  };
  return B;
}
