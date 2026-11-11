// Who flies and who guns a free helicopter (Ausbaustufe 12, E3). Called about once a second from the crews update.
// A free bot near the parked machine becomes pilot (reservation v.reserved), once the pilot sits a second free bot near it
// takes the door-gun seat (v.reservedPass). Needs living enemies; a landed machine rests (v.crewCd) before the next sortie.

const CHANCE = { easy: 0.3, medium: 0.4, hard: 0.5, elite: 0.6 };
const WALK = 60;

const held = (b, v) => !!b && b.alive && (b.vehicle === v || (b.vehTask && b.vehTask.v === v));

function free(bot, now) {
  if (!bot.alive || bot.vehicle || bot.vehTask || bot.role === 'sniper' || (bot.vehCd || 0) > now) return false;
  if (bot.target && now - bot.targetSeenT < 3) return false;
  return !(bot.throwT >= 0 || bot.rpgT > 0 || bot.cs > 0 || bot.barrelC || now - bot.lastHitT < 3 || bot.dodgeT > 0);
}

function nearestFree(S, v, now, skip) {
  let best = null, bd = WALK;
  for (const bot of S.bots) {
    if (bot.team !== v.team || bot === skip || !free(bot, now)) continue;
    if (Math.abs(bot.position.y - v.body.position.y) > 2.5) continue;
    const d = Math.hypot(bot.position.x - v.body.position.x, bot.position.z - v.body.position.z);
    if (d < bd) { bd = d; best = bot; }
  }
  return best;
}

/** One assignment pass for helicopter v. startTask = vehicles/bot/assign.js startTask. */
export function assignHeli(ctx, S, v, now, startTask) {
  if (v.dead || v.wreck || ctx.match.over || (v.crewCd || 0) > now) return;
  const parked = v.grounded && v.speed < 3 && !v.landOrder;
  if (!v.driver) {
    if (!parked || held(v.reserved, v) || Math.random() > (CHANCE[S.diffKey] || 0.3)) return;
    const pl = ctx.player;
    if (pl && pl.alive && pl.team === v.team && !pl.vehicle && Math.hypot(pl.position.x - v.body.position.x, pl.position.z - v.body.position.z) < 12) return;   // the human is about to take it
    if (!S.enemiesOf({ team: v.team }).some((e) => e.alive)) return;
    const bot = nearestFree(S, v, now, null);
    if (bot) startTask(bot, v, 'driver', v.spot.x, v.spot.z, now, null);
    return;
  }
  if (v.passenger || held(v.reservedPass, v) || v.driver.team !== v.team || !v.grounded || Math.random() > 0.7) return;
  const bot = nearestFree(S, v, now, v.driver);
  if (bot) startTask(bot, v, 'pass', v.spot.x, v.spot.z, now, null);
}
