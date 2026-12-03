// Gefangennahme (m=capture), Bot-Verhalten. S.capBots.carry(bot, dt): Traeger bringt den Gefangenen zur eigenen Basis (Regeln, Abgabe,
// Punkte: gameplay/capture-bots.js). S.capBots.step(bot, dt): freie Gewehr-Bots holen gefallene Gegner (Rolle 'pick'), begleiten eigene
// Traeger (Rolle 'escort') oder jagen gegnerische Traeger (Rolle 'hunt'). Aufgerufen aus brain.js, Kampf geht immer vor (step nur ohne
// sichtbaren Gegner). Ohne Aufgabe: normales Verhalten.
import { navTo, lookYaw, WALK, SPRINT } from './move.js';
import { elevatedY } from './goals.js';
import { BASES, SPAWN_YAW } from '../world/layout.js';

const EVAL = 0.7;            // Sekunden zwischen zwei Aufgaben-Wahlen je Bot
const SEARCH = 55;           // Umkreis, in dem Gefallene gesucht werden
const PICK_R = 3.4;          // Aufnahme-Abstand (Wegsuche endet bis 3,5 m vor dem Ziel)
const ESCORT_MAX = 2, HUNT_MAX = 3, ESCORT_R = 50, HUNT_R = 75, TASK_TIME = 14, PICK_TTL = 22;

export function createCaptureBots(S) {
  const ctx = S.ctx;
  const gp = () => ctx.gameplay && ctx.gameplay.capture && ctx.gameplay.capture.bots;
  const rev = () => ctx.classes && ctx.classes.revive;
  const dist2 = (a, x, z) => Math.hypot(a.position.x - x, a.position.z - z);

  const claimed = (v, except) => S.bots.some((b) => b !== except && b.alive && b.capRole === 'pick' && b.capRef === v);
  const crowd = (c, role, except) => { let n = 0; for (const b of S.bots) if (b !== except && b.alive && b.capRole === role && b.capRef === c) n++; return n; };
  const end = (bot, wait = 0) => { bot.capRole = null; bot.capRef = null; bot.capEval = S.time + wait; bot.goalActive = false; bot.holdT = 0; };

  function assign(bot, B, now) {
    const r = rev();
    let busy = 0, mates = 0;
    for (const b of S.bots) {
      if (b.team !== bot.team || !b.alive) continue;
      mates++;
      if (B.carriers.has(b) || b.capRole === 'pick') busy++;
    }
    if (r && busy < Math.max(1, Math.round(mates * 0.3))) {          // hoechstens knapp ein Drittel des Teams holt Gefangene
      let best = null, bd = SEARCH, bt = 0;
      for (const [a, d] of r.downed) {
        if (a.alive || a.isPlayer || a.team === bot.team || claimed(a, bot)) continue;
        const dist = Math.hypot(d.x - bot.position.x, d.z - bot.position.z);
        if (dist < bd && d.t > dist / 5 + 2.5 && Math.abs(d.y - bot.position.y) < 8) { bd = dist; best = a; bt = d.t; }
      }
      if (best) { bot.capRole = 'pick'; bot.capRef = best; bot.capUntil = now + Math.min(PICK_TTL, bt - 1); return; }
    }
    for (const [c] of B.carriers) {
      if (!c.alive) continue;
      const d = dist2(bot, c.position.x, c.position.z);
      if (c.team === bot.team) {
        if (d < ESCORT_R && crowd(c, 'escort', bot) < ESCORT_MAX) { bot.capRole = 'escort'; bot.capRef = c; bot.capUntil = now + TASK_TIME; return; }
      } else if (d < HUNT_R && crowd(c, 'hunt', bot) < HUNT_MAX) { bot.capRole = 'hunt'; bot.capRef = c; bot.capUntil = now + TASK_TIME; return; }
    }
  }

  function run(bot, B) {
    const ref = bot.capRef;
    if (bot.pathFail) { bot.pathFail = false; bot.hasGoal = false; end(bot, 2.5); return false; }
    bot.aimRaised = 0.35;
    if (bot.capRole === 'pick') {
      const r = rev(), d = r && r.downed.get(ref);
      if (!d || ref.alive || d.t < 1.2) { end(bot); return false; }
      if (Math.hypot(d.x - bot.position.x, d.z - bot.position.z) < PICK_R && Math.abs(d.y - bot.position.y) < 2.6) {
        const ok = B.pickUp(bot, ref);
        end(bot, ok ? 0 : 2);
        return ok;
      }
      navTo(bot, d.x, d.z, SPRINT * 0.85, S, 1.5, false, elevatedY(S, d.x, d.y, d.z));
      return true;
    }
    if (!ref.alive || !B.carriers.has(ref)) { end(bot); return false; }
    const hunt = bot.capRole === 'hunt';
    const arrived = navTo(bot, ref.position.x, ref.position.z, hunt ? SPRINT * 0.85 : WALK * 1.2, S, hunt ? 6 : 7, true, elevatedY(S, ref.position.x, ref.position.y, ref.position.z));
    if (arrived) lookYaw(bot, SPAWN_YAW[bot.team]);                 // Begleiter sichern nach vorn, Jaeger warten auf Sicht
    return true;
  }

  return {
    /** Traeger: zur eigenen Basis laufen (langsam wie der Spieler, kein Sprint). */
    carry(bot) {
      const B = gp();
      if (!B || !B.carriers.has(bot)) { bot.carrying = null; return false; }
      if (bot.pathFail) { bot.pathFail = false; bot.hasGoal = false; }
      const base = BASES[bot.team];
      navTo(bot, base.x, base.z, WALK * 0.8, S, 5);
      bot.aimRaised = 0.3;
      return true;
    },
    /** Freier Bot ohne sichtbaren Gegner: Gefangenen holen, Traeger begleiten oder jagen. True = Bot ist beschaeftigt. */
    step(bot) {
      const B = gp();
      if (!B || bot.role !== 'rifle' || bot.carrying || ctx.match.over) return false;
      const now = S.time;
      if (bot.capRole && now > bot.capUntil) end(bot);
      if (!bot.capRole) {
        if (now < bot.capEval) return false;
        bot.capEval = now + EVAL + Math.random() * 0.3;
        assign(bot, B, now);
        if (!bot.capRole) return false;
      }
      return run(bot, B);
    },
  };
}
