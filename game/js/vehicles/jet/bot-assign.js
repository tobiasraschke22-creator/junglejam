// Who flies a parked jet (Bauplan 19 E10). Called about once a second from the crews update. A free bot of the team (not a squad leader) within
// 520 m walks to the jet and takes the seat (v.reserved); the runway lies a few hundred metres from the base, so the walk takes a minute.
// Needs living enemies; after a landing the jet rests (v.crewCd) before the next sortie.
const CHANCE = { easy: 0.3, medium: 0.4, hard: 0.5, elite: 0.6 };
const WALK = 520;

const held = (b, v) => !!b && b.alive && (b.vehicle === v || (b.vehTask && b.vehTask.v === v));

function free(bot, now) {
  if (!bot.alive || bot.vehicle || bot.vehTask || bot.isLeader || bot.role === 'sniper' || bot.carrying || (bot.vehCd || 0) > now) return false;
  if (bot.target && now - bot.targetSeenT < 5) return false;
  return !(bot.throwT >= 0 || bot.rpgT > 0 || bot.cs > 0 || bot.barrelC || now - bot.lastHitT < 5 || bot.dodgeT > 0);
}

function nearestFree(S, v, now) {
  let best = null, bd = WALK;
  for (const bot of S.bots) {
    if (bot.team !== v.team || !free(bot, now)) continue;
    if (Math.abs(bot.position.y - v.body.position.y) > 40) continue;
    const d = Math.hypot(bot.position.x - v.body.position.x, bot.position.z - v.body.position.z);
    if (d < bd) { bd = d; best = bot; }
  }
  return best;
}

/** One assignment pass for jet v. startTask = vehicles/bot/assign.js startTask. */
export function assignJet(ctx, S, v, now, startTask) {
  if (v.dead || v.wreck || ctx.match.over || v.driver || (v.crewCd || 0) > now) return;
  if (!v.grounded || v.speed > 3 || held(v.reserved, v)) return;
  if (Math.random() > (CHANCE[S.diffKey] || 0.3)) return;
  const pl = ctx.player;
  if (pl && pl.alive && pl.team === v.team && !pl.vehicle && Math.hypot(pl.position.x - v.body.position.x, pl.position.z - v.body.position.z) < 25) return;   // the human is about to take it
  if (!S.enemiesOf({ team: v.team }).some((e) => e.alive)) return;
  const bot = nearestFree(S, v, now);
  if (bot) startTask(bot, v, 'driver', v.spot.x, v.spot.z, now, null);
}
