// Frontlinie: das Sprengziel als Auftrag fuer ganze Trupps (Zweig von ai/objective.js, nur Modus Frontlinie).
// Angreifer: der naechste Trupp bekommt Rolle 'plant' (zum Ziel laufen, Ladung legen), nach dem Legen 'guard' (Ring um das Ziel).
// Rueckfall: ist nach FALLBACK s kein Angreifer des Trupps naeher als NEAR m und die Annaeherung kleiner als PROGRESS m,
// geht der Auftrag an den naechsten anderen Trupp (alter Trupp BAN s gesperrt, spielt normal weiter).
// Zweiter Trupp als Verstaerkung. Verteidiger: unscharf halten 2 Bots des naechsten Trupps das Ziel ('hold', Ring), scharf laufen die DEF_ARMED naechsten Bots zum Entschaerfen.
// Goals setzt `goal(bot)` (aus ai/goals.js ganz vorn gefragt); Bot-Kommandant fragt `squadOrder(team)` (gameplay/frontline-command.js).
import { setGoal } from './goals.js';

const FALLBACK = 30, NEAR = 12, PROGRESS = 20, BAN = 90, DEF_ARMED = 5, DEF_RANGE = 170, EVAL = 2, HOLD_N = 2;

export function createSabTasks(S) {
  const ctx = S.ctx;
  let task = null, next = 0, dirty = true;
  const ban = new Map();                      // Trupp-Schluessel -> match-Zeit, bis zu der er gesperrt ist
  const roles = new Set();                    // Bots mit Auftrag (zum sauberen Aufheben)
  const sab = () => (ctx.match.frontline && ctx.match.frontline.sabotage) || null;
  ctx.events.on('sabotageSpawned', () => { dirty = true; });
  ctx.events.on('sabotageArmed', () => { dirty = true; });
  ctx.events.on('matchStart', () => { clear(); ban.clear(); });

  const rifles = (list) => list.filter((b) => b && b.alive && !b.vehicle && !b.vehTask && b.role === 'rifle' && !b.isPlayer && S.bots.includes(b));
  const dist = (b, s) => Math.hypot(b.position.x - s.x, b.position.z - s.z);
  const meanDist = (bots, s) => bots.reduce((a, b) => a + dist(b, s), 0) / bots.length;
  const nearest = (bots, s) => bots.reduce((m, b) => Math.min(m, dist(b, s)), Infinity);

  /** Bereitstellung gilt nur, solange der Bot-Kommandant sie laufend erneuert (Kommandant gestorben / Spieler = Kommandant: sofort vorruecken). */
  const staged = (s) => !!(task && task.stage && S.time-task.assigned<25 && !s.armed && S.time - task.stageT < 25);

  function give(bot, role) {
    if (bot.sabTask === role) { roles.add(bot); return; }
    bot.sabTask = role; roles.add(bot);
    if (bot.target || bot.vehTask || bot.vehicle) return;               // im Gefecht / im Fahrzeug: neues Ziel erst nach dem Kampf bzw. nach der Fahrt
    bot.goalActive = false; bot.hasGoal = false; bot.path = null; bot.holdT = 0; bot.alertT = -99;
  }
  function clear() {
    for (const b of roles) { b.sabTask = null; if (b.goalMode === 'objective') b.goalActive = false; }
    roles.clear(); task = null;
  }

  /** Trupp der Seite `team` mit dem kuerzesten mittleren Abstand zum Ziel (gesperrte nur, wenn sonst keiner da ist). */
  function bestSquad(team, s, skipKey) {
    const all = ctx.match.frontline.squads.list[team].map((q) => ({ q, bots: rifles(q.members) })).filter((e) => e.bots.length && e.q.key !== skipKey);
    const free = all.filter((e) => !(ban.get(e.q.key) > S.time));
    const pool = free.length ? free : all;
    let best = null, bd = Infinity;
    for (const e of pool) { const d = meanDist(e.bots, s); if (d < bd) { bd = d; best = e; } }
    return best;
  }

  function refresh() {
    const s = sab();
    if (!s || !s.active) { if (task || roles.size) clear(); return; }
    if(task?.stage&&!staged(s)){
      task.stage=null;
      for(const b of roles)if(b.sabTask==='plant'&&!b.target){
        b.goalActive=false;b.hasGoal=false;b.path=null;b.holdT=0;
      }
    }
    const sq = ctx.match.frontline.squads;
    if (!task || task.post !== s.post || task.atk !== s.attacker) {
      for (const b of roles) { b.sabTask = null; b.goalActive = false; }
      roles.clear(); task = { post: s.post, atk: s.attacker, key: null, assigned: S.time, since: S.time, best: Infinity };
    }
    // ---- Angreifer-Trupp ----
    let cur = task.key && sq.list[s.attacker].find((q) => q.key === task.key);
    let bots = cur ? rifles(cur.members) : [];
    if (!bots.length) { const e = bestSquad(s.attacker, s); task.key = e ? e.q.key : null; bots = e ? e.bots : []; task.since = S.time; task.best = bots.length ? nearest(bots, s) : Infinity; }
    if (bots.length && !s.armed && S.time - task.since >= FALLBACK) {
      const d = nearest(bots, s);
      if (d <= NEAR || task.best - d >= PROGRESS) { task.since = S.time; task.best = d; }
      else {                                                                  // Rueckfall: anderer Trupp uebernimmt
        ban.set(task.key, S.time + BAN);
        for (const b of bots) { b.sabTask = null; roles.delete(b); if (b.goalMode === 'objective') b.goalActive = false; }
        const e = bestSquad(s.attacker, s, task.key);
        task.key = e ? e.q.key : null; bots = e ? e.bots : []; task.since = S.time; task.best = bots.length ? nearest(bots, s) : Infinity;
      }
    }
    const keep = new Set();
    for (const b of bots) { give(b, s.armed ? 'guard' : 'plant'); keep.add(b); }
    // Verstaerkung: zweiter Trupp (naechster verfuegbarer) laeuft mit, ohne eigenen Rueckfall
    let sup = task.key2 && task.key2 !== task.key ? sq.list[s.attacker].find((q) => q.key === task.key2) : null;
    let sb = sup ? rifles(sup.members) : [];
    if (!sb.length) { const e = bestSquad(s.attacker, s, task.key); task.key2 = e ? e.q.key : null; sb = e ? e.bots : []; }
    for (const b of sb) { give(b, s.armed ? 'guard' : 'plant'); keep.add(b); }
    // ---- Verteidiger ----
    const defTeam = s.defender;
    if (s.armed) {
      const defs = rifles(S.bots.filter((b) => b.team === defTeam)).map((b) => [dist(b, s), b]).filter((e) => e[0] <= DEF_RANGE).sort((a, b) => a[0] - b[0]).slice(0, DEF_ARMED);
      for (const e of defs) { give(e[1], 'defuse'); keep.add(e[1]); }
    } else {
      const e = bestSquad(defTeam, s);
      task.defKey = e ? e.q.key : null;
      if (e) for (const b of e.bots.slice(0, HOLD_N)) { give(b, 'hold'); keep.add(b); }
    }
    for (const b of [...roles]) if (!keep.has(b)) { b.sabTask = null; roles.delete(b); if (b.goalMode === 'objective') b.goalActive = false; }
  }

  return {
    update() {
      if (!dirty && S.time < next) return;
      dirty = false; next = S.time + EVAL;
      refresh();
    },
    /** Bot-Kommandant (gameplay/frontline-assault.js): Bereitstellungspunkt, an dem die Plant-Trupps sammeln, bis der gemeinsame Angriff beginnt (null = vorruecken). */
    setStage(team, pt) {
      if (!task || task.atk !== team) return;
      // Repeated orders must not keep the same objective in the rally phase indefinitely.
      if(S.time-task.assigned>=25)pt=null;
      const was = !!task.stage, fresh = !!pt !== was;     // Bereitstellung beginnt / endet: Plant-Bots holen sich ein neues Ziel
      task.stage = pt; task.stageT = S.time;
      if (fresh) for (const b of roles) if (b.sabTask === 'plant' && !b.target) { b.goalActive = false; b.hasGoal = false; b.path = null; b.holdT = 0; }
    },
    /** Auftrag des Trupps dieser Seite fuer den Bot-Kommandanten: { key, kind: 'attack' | 'cover', post } oder null. */
    squadOrder(team) {
      const s = sab();
      if (!task || !s || !s.active) return null;
      if (team === s.attacker && !s.armed && task.key) return { key: task.key, kind: 'attack', post: s.post, x: s.x, z: s.z };
      if (team === s.defender && task.defKey && !s.armed) return { key: task.defKey, kind: 'cover', post: s.post, x: s.x, z: s.z };
      return null;
    },
    /** Einheitsvektor zum Sprengziel fuer Bots, die legen / entschaerfen sollen (im Gefecht vorruecken), sonst null. */
    push(bot) {
      const s = sab();
      if (!s || !s.active || (bot.sabTask !== 'plant' && bot.sabTask !== 'defuse') || staged(s)) return null;
      const dx = s.x - bot.position.x, dz = s.z - bot.position.z, l = Math.hypot(dx, dz);
      return l > 2.5 && l < 70 && Math.abs(bot.position.y - s.y) < 4 ? { x: dx / l, z: dz / l } : null;
    },
    /** Setzt das Ziel eines Bots mit Auftrag; true, wenn gesetzt. */
    goal(bot) {
      const r = bot.sabTask, s = sab();
      if (!r) return false;
      if (!s || !s.active) { bot.sabTask = null; return false; }
      const a = Math.random() * Math.PI * 2;
      if (r === 'plant' && staged(s)) {                // warten auf den gemeinsamen Angriff
        const rr = 2 + Math.random() * 7;
        setGoal(bot, task.stage.x + Math.cos(a) * rr, task.stage.z + Math.sin(a) * rr, 'objective', S);
        return true;
      }
      if (r === 'plant' || r === 'defuse') setGoal(bot, s.x + (Math.random() - 0.5) * 1.6, s.z + (Math.random() - 0.5) * 1.6, 'objective', S, s.y);
      else { const rr = 4 + Math.random() * 5; setGoal(bot, s.x + Math.cos(a) * rr, s.z + Math.sin(a) * rr, 'objective', S, s.y); }
      return true;
    },
  };
}
