// Bot crews (Ausbaustufe 8, E1 + E3): who takes which free vehicle. A bot with a far-away walking goal and no fight
// nearby walks to a free vehicle of its team (one bot per vehicle) and drives toward that goal; a second bot with a
// goal near the driver's goal may ride along in a jeep. Pure decisions, the trip itself is run by index.js.
import { MAP } from '../../config.js';
import { findRoute } from './route.js';
import { botVehiclesEnabled } from '../../settings.js';
import { passFree, reservedCount, reservePass } from './riders.js';

const MIN_TRIP = { jeep: 50, tank: 40 };
const WALK_TO = { jeep: 45, tank: 50 };
const CHANCE = { easy: 0.35, medium: 0.5, hard: 0.6, elite: 0.7 };       // per check and vehicle
const SKIP_MODES = new Set(['nest', 'follow']);

/** Reservation that still holds (bot alive and still on its way / in the seat). */
export function holder(v) {
  const b = v.reserved;
  if (b && b.alive && (b.vehicle === v || (b.vehTask && b.vehTask.v === v))) return b;
  v.reserved = null;
  return null;
}
/** Is this bot free for vehicle duty right now? */
function free(bot, S, now) {
  if (!bot.alive || bot.vehicle || bot.vehTask || bot.role === 'sniper' || bot.carrying || bot.vehCd > now || bot.vehPend > now) return false;   // vehPend: its route is being searched (route-queue.js)
  if (bot.target && now - bot.targetSeenT < 3) return false;
  if (bot.throwT >= 0 || bot.rpgT > 0 || bot.cs > 0 || bot.barrelC || now - bot.lastHitT < 3 || bot.dodgeT > 0) return false;
  if (!bot.goalActive || SKIP_MODES.has(bot.goalMode)) return false;
  const f = bot.vehFail;                                                         // this goal already beat a driver: walk
  if (f && now < f.until && Math.hypot(bot.gx - f.gx, bot.gz - f.gz) < 25) return false;
  return true;
}

const inMap = (x, z) => Math.abs(x) < MAP.size / 2 - 8 && Math.abs(z) < MAP.size / 2 - 8;

function candidate(S, v, kind, now, taken) {
  let best = null, bd = Infinity;
  for (const bot of S.bots) {
    if (bot.team !== v.team || bot === taken || !free(bot, S, now)) continue;
    const dx = bot.position.x - v.body.position.x, dz = bot.position.z - v.body.position.z, d = Math.hypot(dx, dz);
    if (d > WALK_TO[kind] || Math.abs(bot.position.y - v.body.position.y) > 2.5) continue;
    if (Math.hypot(bot.gx - bot.position.x, bot.gz - bot.position.z) < MIN_TRIP[kind]) continue;
    if (!inMap(bot.gx, bot.gz)) continue;
    if (d < bd) { bd = d; best = bot; }
  }
  return best;
}

/** Start a task for `bot` on vehicle v. role 'driver' | 'pass'. */
export function startTask(bot, v, role, gx, gz, now, route) {
  if (!botVehiclesEnabled()) return;                                              // option "Bots fahren Fahrzeuge" = Aus
  bot.vehTask = { v, role, gx, gz, t0: now, route: route || null };
  if (role === 'driver') v.reserved = bot; else reservePass(v, bot);
  bot.path = null; bot.hasGoal = false; bot.replan = true;
}

/** One assignment pass over all vehicles (call about once a second). */
/** `queue` (route-queue.js) searches the route in slices over the next ticks; without it the route is searched at once (tests). */
export function assignCrews(ctx, S, list, now, queue) {
  if (!botVehiclesEnabled()) return;
  const pl = ctx.player;
  const chance = CHANCE[S.diffKey] || 0.3;
  for (const v of list) {
    if (v.isHeli || v.isJet || v.isBoat || v.dead || v.wreck || v.frozen || (v.crewCd || 0) > now) continue;   // helicopters: Ausbaustufe 12 E3, jets: bot pilots in jet/bot-assign.js (Bauplan 19 E10)
    if (v._upV && v._upV.y < 0.7) continue;
    const kind = v.isTank ? 'tank' : 'jeep';
    const driver = holder(v);
    if (!driver) {
      if (v.routeWait > now) continue;                                              // a route for this vehicle is being searched
      if (v.driver) continue;                                                      // somebody else (the player) drives it
      if (pl && pl.alive && pl.team === v.team && !pl.vehicle && Math.hypot(pl.position.x - v.body.position.x, pl.position.z - v.body.position.z) < 12) continue;   // the human is about to take it
      if (Math.random() > chance) continue;
      const bot = candidate(S, v, kind, now, null);
      if (!bot) continue;
      const p = v.body.position, gx = bot.gx, gz = bot.gz;
      if (queue) {                                                                 // only start trips that driveable ground connects (searched over several ticks)
        const sent = queue.request(kind, p.x, p.z, gx, gz, (route) => {
          v.routeWait = 0; bot.vehPend = 0;
          if (route === undefined) return;                                         // search aborted (round over)
          if (!bot.alive || bot.vehicle || bot.vehTask || v.dead || v.wreck || v.driver || holder(v)) return;
          if (!route) { bot.vehFail = { gx, gz, until: ctx.time + 60 }; return; }
          if (!bot.goalActive || Math.hypot(bot.gx - gx, bot.gz - gz) > 25 || Math.hypot(bot.position.x - v.body.position.x, bot.position.z - v.body.position.z) > WALK_TO[kind] * 1.6) return;   // plans changed meanwhile
          startTask(bot, v, 'driver', gx, gz, ctx.time, route);
        });
        if (sent) { v.routeWait = bot.vehPend = now + 10; }
        continue;
      }
      const route = findRoute(ctx, kind, p.x, p.z, gx, gz);
      if (!route) { bot.vehFail = { gx, gz, until: now + 60 }; continue; }
      startTask(bot, v, 'driver', gx, gz, now, route);
      continue;
    }
    // passengers for a jeep (one) or a troop transporter (up to six) whose driver is about to leave / just left the parking spot
    if (kind === 'jeep' && (driver.vehicle === v ? v.speed < 4 : true)) {
      const g = driver.drive || driver.vehTask;
      for (let k = 0; k < (v.transporter ? 2 : 1); k++) {
        if (passFree(v) - reservedCount(v) <= 0 || Math.random() >= 0.6) break;
        const pass = candidate(S, v, kind, now, driver);
        if (pass && Math.hypot(pass.gx - g.gx, pass.gz - g.gz) < 45) startTask(pass, v, 'pass', g.gx, g.gz, now);
      }
    }
  }
}
