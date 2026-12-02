// Conquest: team-level planning (attack / defend / roam split) and objective goals for bots.
import { setGoal } from './goals.js';

const REEVAL = 5;                   // seconds
const ZONE_R = 12;
const TIER = [0, 2.4, 4.8, 7.2];   // temple tier heights above its base

export function createObjective(S) {
  const ctx = S.ctx;
  let nextEval = 0, dirty = true;
  const conq = () => ctx.match.conquest || ctx.match.frontline;   // Frontlinie: `flags` = Stützpunkte

  ctx.events.on('flagCaptured', () => { dirty = true; });
  ctx.events.on('flagNeutral', () => { dirty = true; });
  // Frontlinie: Sprengziel erscheint / wird scharf -> Bots dieses Stützpunkts holen sich sofort ein neues Ziel (frontline-sabotage.js botGoal)
  const renewGoals = ({ post }) => { for (const b of S.bots) if (b.alive && b.objFlag === post && b.goalMode === 'objective') b.goalActive = false; };
  ctx.events.on('sabotageSpawned', renewGoals);
  ctx.events.on('sabotageArmed', renewGoals);

  function planTeam(team) {
    const c = conq();
    const bots = S.bots.filter((b) => b.team === team && b.alive && b.role === 'rifle');
    for (const b of S.bots) if (b.team === team && b.role !== 'rifle') { b.objRole = 'roam'; b.objFlag = null; }
    if (!bots.length) return;
    const owned = c.flags.filter((f) => f.owner === team);
    const open = c.flags.filter((f) => f.owner !== team);
    const cx = bots.reduce((s, b) => s + b.position.x, 0) / bots.length, cz = bots.reduce((s, b) => s + b.position.z, 0) / bots.length;
    const losing = owned.length < c.flags.length - owned.length;
    let nAtk = Math.round(bots.length * 0.6), nDef = Math.round(bots.length * 0.3);
    if (!owned.length) { nAtk = bots.length; nDef = 0; }
    else if (!open.length) { nAtk = 0; nDef = Math.round(bots.length * 0.7); }
    // stable order: by id
    bots.sort((a, b) => a.id - b.id);
    const load = new Map();
    const place = (b, flags, extra) => {
      let best = null, bs = Infinity;
      for (const f of flags) {
        const d = Math.hypot(b.position.x - f.x, b.position.z - f.z);
        let s = d + (load.get(f) || 0) * 22 + extra(f);
        if (s < bs) { bs = s; best = f; }
      }
      load.set(best, (load.get(best) || 0) + 1);
      return best;
    };
    // attack priority: enemy-held flags are worth more, flags near the team first; defend: contested ones first
    const atkExtra = (f) => (f.owner ? -10 : 0) - (losing ? 5 : 0) + Math.hypot(cx - f.x, cz - f.z) * 0.3;
    const defExtra = (f) => (f.contested || f.count[team === 'A' ? 'B' : 'A'] > 0 ? -40 : 0);
    bots.forEach((b, i) => {
      if (i < nAtk && open.length) { b.objRole = 'attack'; b.objFlag = place(b, open, atkExtra); }
      else if (i < nAtk + nDef && owned.length) { b.objRole = 'defend'; b.objFlag = place(b, owned, defExtra); }
      else { b.objRole = 'roam'; b.objFlag = null; }
    });
  }

  const api = {
    plan() { if (conq()) { planTeam('A'); planTeam('B'); } },
    update() {
      if (!conq()) return;
      if (dirty || S.time > nextEval) { dirty = false; nextEval = S.time + REEVAL; api.plan(); for (const b of S.bots) if (b.alive && b.objRole && b.objRole !== 'roam' && b.goalMode !== 'objective' && b.goalMode !== 'post') b.goalActive = false; }
    },
    onSpawn(bot) { if (conq()) { dirty = true; bot.objRole = bot.role === 'rifle' ? bot.objRole : 'roam'; } },

    /** Next goal for an objective bot: a spot inside the capture zone (near cover when possible). Returns true if set. */
    pickGoal(bot) {
      const f = bot.objFlag;
      if (!f || bot.objRole === 'roam') return false;
      const sg = ctx.match.frontline?.sabotage.botGoal(bot, f);          // Frontlinie: Sprengziel legen / entschärfen
      if (sg) { setGoal(bot, sg.x, sg.z, 'objective', S, sg.y); return true; }
      const ph = ctx.physics;
      const rMax = bot.objRole === 'attack' ? 9 : 10.5, rMin = bot.objRole === 'attack' ? 0 : 3;
      let best = null, bestScore = -1;
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * Math.PI * 2, r = rMin + Math.random() * (rMax - rMin);
        const x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r;
        // prefer spots with a solid object next to them (cover)
        const near = ph.query(x - 2, z - 2, x + 2, z + 2, S._qtmp || (S._qtmp = []));
        let cover = 0;
        for (const c of near) { if (!c.active) continue; const bb = ph.bounds(c); if (bb.maxY - ph.heightAt(x, z) > 0.8 && x > bb.minX - 2 && x < bb.maxX + 2 && z > bb.minZ - 2 && z < bb.maxZ + 2) { cover = 1; break; } }
        const s = cover + Math.random() * 0.6 - (Math.hypot(x - bot.position.x, z - bot.position.z) < 5 ? 1 : 0);   // do not pick a spot right under our feet (looks like standing still)
        if (s > bestScore) { bestScore = s; best = { x, z }; }
      }
      // the temple flag stands on a pyramid: use its tiers / top (the zone allows 14 m of height difference)
      let y;
      if (f.id === 'B') y = f.y + TIER[1 + Math.floor(Math.random() * 3)];
      setGoal(bot, best.x, best.z, 'objective', S, y);
      return true;
    },

    /** True while the bot is inside its flag's capture zone. */
    inZone(bot) {
      const f = bot.objFlag;
      return !!f && Math.hypot(bot.position.x - f.x, bot.position.z - f.z) <= ZONE_R - 1 && Math.abs(bot.position.y - f.y) <= 13;
    },
    /** Distance to the objective (for leash checks), Infinity without one. */
    dist(bot) { const f = bot.objFlag; return f ? Math.hypot(bot.position.x - f.x, bot.position.z - f.z) : Infinity; },
  };
  return api;
}
