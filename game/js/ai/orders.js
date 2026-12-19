// Team commands from the player (keys 5-7): Angriff / Deckung / Sammeln. Bots of the commanding team follow the
// last command for ORDER_TIME seconds. goals.js asks `goalFor(bot)` whenever a bot needs a new goal and calls
// `onArrive(bot)` after it reached one. Bots that are fighting (have a target) finish the fight first.
import { MAP } from '../config.js';
import { BASES } from '../world/layout.js';
import { findCover } from './tactics.js';
import { targetGoal, followGoal, FOLLOW_MODE } from './orders-target.js';

export const ORDER_TIME = 20;
export const ORDER_KINDS = ['', 'attack', 'cover', 'rally'];
export const ORDER_LABEL = { attack: 'ANGRIFF', cover: 'DECKUNG', rally: 'SAMMELN' };
const MODE = { attack: 'orderAttack', cover: 'orderCover', rally: 'orderRally' };

export function createOrders(S) {
  const cur = { A: null, B: null };
  const squad = new Map();                          // Frontlinie: Trupp-Befehle (key 'A0', 'B2' …) gehen vor Team-Befehlen
  const ph = S.ctx.physics;
  const clamp = (v) => { const L = Math.max(105, MAP.size / 2 - 10); return Math.max(-L, Math.min(L, v)); };

  /** Where did this team last see the enemy (recent contact), or null. */
  const contactOf = (team) => { const c = S.contact[team]; return c && S.time - c.t < 40 ? c : null; };

  /** Direction (unit) from a bot toward the enemy base. */
  function towardEnemy(bot) {
    const b = BASES[bot.team === 'A' ? 'B' : 'A'];
    const dx = b.x - bot.position.x, dz = b.z - bot.position.z, l = Math.hypot(dx, dz) || 1;
    return { x: dx / l, z: dz / l };
  }

  const endsOnArrival = (o) => !!(S.ctx.match && S.ctx.match.frontline) && !!(o.squad || o.target);   // nur Frontlinie mit Trupp-/Kartenpunkt-Befehl
  const live = (o, bot) => !(endsOnArrival(o) && bot.orderDone === o) && !(!!(S.ctx.match && S.ctx.match.frontline) && o.kind === 'attack' && o.post && o.postOwner !== bot.team && o.post.owner === bot.team);
  S.ctx.events.on('matchStart', () => O.reset());

  const O = {
    current: cur,
    /** Issue a command for a team. kind: 1..3 or 'attack' | 'cover' | 'rally'. Returns the order or null. */
    issue(team, kind, commander, opts) {
      const k = typeof kind === 'number' ? ORDER_KINDS[kind] : kind;
      if (!MODE[k]) return null;
      const o = { kind: k, team, t: S.time, until: S.time + (opts && opts.time || ORDER_TIME), commander: commander || null, target: opts && opts.target || null, post: opts && opts.post || null, squad: opts && opts.squad || null };
      o.postOwner = o.post ? o.post.owner : null;     // Angriff auf fremden Stützpunkt endet, sobald er uns gehört
      if (o.squad) squad.set(o.squad, o); else cur[team] = o;
      for (const b of S.bots) {                       // everybody not busy re-plans right away
        if (b.team !== team || !b.alive || b.role === 'sniper' || b.target) continue;
        if (o.squad && b.squadKey !== o.squad) continue;
        b.goalActive = false; b.hasGoal = false; b.path = null; b.holdT = 0; b.alertT = -99;
        if (k === 'attack') b.flanker = false;
      }
      return o;
    },
    /** Active order for this bot or null (expired, already carried out by this bot, or target post taken = free again). */
    activeFor(bot) {
      const ro = bot.rtsOrder;                       // RTS-Draufsicht (ui/rts): Befehl an diesen einen Bot, gilt nur für dieses Leben
      if (ro) {
        if (ro.life === bot.deaths && S.time < ro.until && live(ro, bot)) return ro;
        bot.rtsOrder = null;                         // abgelaufen / ausgeführt / gestorben: eigene Ziele (danach Trupp- und Team-Befehle)
      }
      const so = bot.squadKey && squad.get(bot.squadKey);
      if (so && S.time < so.until) return live(so, bot) ? so : null;
      const o = cur[bot.team]; return o && S.time < o.until && live(o, bot) ? o : null;
    },
    /** Lift orders: one squad (`squadKey`) or the whole team (team order + all squad orders). Affected bots plan their own goals again. */
    cancel(team, squadKey) {
      if (squadKey) squad.delete(squadKey); else { cur[team] = null; O.clearSquads(team); }
      for (const b of S.bots) {
        if (b.team !== team || !b.alive || (squadKey && b.squadKey !== squadKey)) continue;
        if (!/^order|^squadFollow$/.test(b.goalMode)) continue;
        b.goalActive = false; b.hasGoal = false; b.path = null; b.holdT = 0;
      }
    },
    /** All orders gone (new round). */
    reset() { cur.A = null; cur.B = null; squad.clear(); for (const b of S.bots) b.rtsOrder = null; },
    /** RTS-Draufsicht (ui/rts/orders.js): Befehl `kind` an einzelne Bots (`bots`), je Bot ein eigenes Ziel `targetOf(bot)` = {x, z} (oder opts.target für alle).
     *  Fahrzeug-Besatzungen und Scharfschützen im Nest nehmen ihn nicht an. Gibt die Zahl der Bots mit Befehl zurück. */
    issueBots(bots, kind, opts) {
      if (!MODE[kind]) return 0;
      let n = 0;
      for (const b of bots) {
        if (!b.alive || b.vehicle || b.role === 'sniper') continue;
        const t = opts.targetOf ? opts.targetOf(b) : opts.target;
        const o = { kind, team: b.team, t: S.time, until: S.time + (opts.time || ORDER_TIME), commander: opts.commander || null, target: t ? { x: t.x, z: t.z } : null, post: opts.post || null, squad: null, life: b.deaths, rts: true, label: opts.label || null };
        o.postOwner = o.post ? o.post.owner : null;
        b.rtsOrder = o; b.orderDone = null;
        b.goalActive = false; b.hasGoal = false; b.path = null; b.holdT = 0; b.alertT = -99;
        if (kind === 'attack') b.flanker = false;
        n++;
      }
      return n;
    },
    /** RTS: Befehle dieser Bots aufheben (sie planen wieder eigene Ziele). */
    cancelBots(bots) {
      for (const b of bots) {
        if (!b.rtsOrder) continue;
        b.rtsOrder = null;
        if (b.alive && /^order|^squadFollow$/.test(b.goalMode)) { b.goalActive = false; b.hasGoal = false; b.path = null; b.holdT = 0; }
      }
    },
    /** Active squad order ('A0' …) or null (Frontlinie, commander chain). */
    squadOrder(key) { const o = squad.get(key); return o && S.time < o.until ? o : null; },
    clearSquads(team) { for (const k of [...squad.keys()]) if (!team || k[0] === team) squad.delete(k); },
    secondsLeft(team) { const o = cur[team]; return o ? Math.max(0, o.until - S.time) : 0; },

    /** Goal {x, z, y?, mode} following the active order, or null (no order, sniper in its nest). */
    goalFor(bot) {
      if (bot.role === 'sniper') return null;
      const o = O.activeFor(bot);
      if (!o) return followGoal(bot, S);
      if (o.by === 'sq' && Math.random() > bot.persona.obey) return null;   // Persönlichkeit: Einzelgänger/Draufgänger folgen KI-Trupp-Befehlen nicht immer (Spielerbefehle gelten immer)
      if (o.target) return targetGoal(bot, o, S, MODE[o.kind]);
      const px = bot.position.x, pz = bot.position.z;
      if (o.kind === 'attack') {
        const cq = S.ctx.match.conquest || S.ctx.match.frontline;
        if (cq) {                                      // conquest: nearest flag that is not ours
          let best = null, bd = Infinity;
          for (const f of cq.flags) { if (f.owner === bot.team) continue; const d = Math.hypot(f.x - px, f.z - pz); if (d < bd) { bd = d; best = f; } }
          if (best) return { x: best.x + (Math.random() - 0.5) * 8, z: best.z + (Math.random() - 0.5) * 8, mode: MODE.attack };
        }
        const c = contactOf(bot.team);
        if (c) return { x: clamp(c.x + (Math.random() - 0.5) * 14), z: clamp(c.z + (Math.random() - 0.5) * 14), mode: MODE.attack };
        const d = towardEnemy(bot), side = (Math.random() - 0.5) * 24;
        return { x: clamp(px + d.x * 38 - d.z * side), z: clamp(pz + d.z * 38 + d.x * side), mode: MODE.attack };
      }
      if (o.kind === 'cover') {
        const c = contactOf(bot.team);
        const d = towardEnemy(bot);
        const ref = c ? { x: c.x, z: c.z } : { x: px + d.x * 30, z: pz + d.z * 30 };
        const cov = findCover(bot, ref, S, 16);
        return { x: cov ? cov.x : px, z: cov ? cov.z : pz, mode: MODE.cover };
      }
      // rally: gather around the commander (the live player if alive)
      const pl = S.ctx.player, at = pl && pl.alive ? pl.position : o.commander || bot.position;
      const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 5;
      const x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r;
      const high = at.y - ph.heightAt(at.x, at.z) > 1.6;
      return { x, z, y: high ? at.y : undefined, mode: MODE.rally };
    },

    /** After a bot arrived at an order goal: how long it stays. Returns true if it handled the bot. */
    onArrive(bot) {
      if (bot.goalMode === FOLLOW_MODE) { bot.holdT = 1.5 + Math.random() * 2.5; bot.holdCrouch = false; return true; }
      const o = O.activeFor(bot);
      if (!o || bot.goalMode !== MODE[o.kind]) return false;
      bot.holdCrouch = false;
      if (o.kind === 'cover') { bot.holdT = Math.max(2, o.until - S.time); bot.holdCrouch = true; }   // Halten bis Ablauf, danach wieder frei
      else if (o.kind === 'attack' && o.post && o.postOwner !== bot.team) bot.holdT = 0.4 + Math.random() * 0.8;   // Stützpunkt noch nicht unser: im Radius bleiben
      else if (endsOnArrival(o)) { bot.holdT = 3 + Math.random() * 3; bot.orderDone = o; }   // Punkt erreicht (Sammeln / Angriff auf Kartenpunkt): danach eigene Ziele
      else bot.holdT = o.kind === 'rally' ? 2 + Math.random() * 3 : 0.4 + Math.random() * 0.8;
      return true;
    },
  };
  return O;
}
