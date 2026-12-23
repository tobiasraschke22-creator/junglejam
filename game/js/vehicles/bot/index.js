// Bot crews (Ausbaustufe 8, E1-E4): bots drive jeeps and tanks, shoot from them and ride along as jeep passengers.
//   createCrews(ctx, { list, eject, fire }) -> { step(bot, dt), update(dt), stats }       (ctx.vehicles.crews)
//   step(bot, dt)  called by Bot.update: 0 = normal AI, 1 = seated (all handled here), 2 = walking to a vehicle
//   update(dt)     called by vehicles.update after the vehicles moved: seat positions, engine sound, task assignment
// Task life cycle: assignCrews -> walk to the vehicle -> board -> drive (steer.js) / ride -> park -> leave (shared eject).
import { navTo, SPRINT } from '../../ai/move.js';
import { updatePerception } from '../../ai/perception.js';
import { assignCrews, startTask, holder } from './assign.js';
import { ensurePassengerSeat, seatBot, syncSeat, unseatBot } from './seat.js';
import { newDrive, driveStep, idle } from './steer.js';
import { findRoute, markRouteDirty } from './route.js';
import { createRouteQueue } from './route-queue.js';
import { newGun, tankGunStep } from './gunner-tank.js';
import { seatGunStep } from './gunner-seat.js';
import { botVehiclesEnabled } from '../../settings.js';
import { assignHeli, newHeliDrive, heliPilotStep, heliGunnerStep, heliStats, groundNow } from '../heli/index.js';
import { assignJet, newJetDrive, jetPilotStep, jetStats } from '../jet/index.js';
import { scanStats } from './scan-cap.js';
import { passFree, passHeld, releasePass, ejectPassengers } from './riders.js';

const ASSIGN_EVERY = 1.0;
const BOARD_R = 3.3;                       // m to the vehicle (minus its reach) at which a bot climbs in

export function createCrews(ctx, { list, eject, fire }) {
  const stats = { started: 0, boarded: 0, arrived: 0, failed: 0, cancelled: 0, rode: 0 };
  let assignT = 0;
  const routeQ = createRouteQueue(ctx);                              // route searches in slices (a search is 60-160 ms on the 3-km maps)
  ctx.events.on('navChanged', () => markRouteDirty(ctx.time));         // craters, flood: driveable ground changed
  const S = () => ctx.ai && ctx.ai.S;

  // ------------------------------------------------------------------ end of a trip
  function cancel(bot) {
    const t = bot.vehTask;
    if (!t) return;
    if (t.v.reserved === bot) t.v.reserved = null;
    releasePass(t.v, bot);
    bot.vehTask = null; bot.vehCd = ctx.time + 10;
    bot.path = null; bot.hasGoal = false; bot.replan = true;
    stats.cancelled++;
  }

  /** Shared eject() ran for a bot: back to walking, free the reservation, send a passenger out with the driver. */
  function afterExit(bot, v) {
    const role = bot.vehRole;
    unseatBot(bot);
    bot.vehTask = null; bot.drive = null; bot.gun = null; bot.vehCd = Math.max(bot.vehCd || 0, ctx.time + 20);
    if (v.reserved === bot) v.reserved = null;
    releasePass(v, bot);
    if (ctx.audio && role === 'driver' && !v.isHeli && !v.isJet) ctx.audio.engineStop(v.isTank ? v.engineKey : 'jeep' + v.id);
    if (role === 'driver') ejectPassengers(v, eject);
  }
  ctx.events.on('vehicleExit', (e) => { if (e && e.actor && !e.actor.isPlayer && e.actor.vehRole) afterExit(e.actor, e.vehicle); });

  function leave(bot, silent) { if (bot.vehicle) eject(bot, silent); }

  function finish(bot, result) {
    const v = bot.vehicle, now = ctx.time;
    if (result === 'arrived') stats.arrived++;
    else {
      stats.failed++;
      v.failN = (v.failN || 0) + 1;
      v.crewCd = now + 10 + 8 * Math.min(4, v.failN);                         // let somebody else (or the same bot later) try, not at once
      bot.vehFail = { gx: bot.drive.gx, gz: bot.drive.gz, until: now + 90 };
    }
    idle(v);
    leave(bot);
  }

  // ------------------------------------------------------------------ walking to the vehicle
  function walkStep(bot, t, dt) {
    const v = t.v, s = bot.S, now = ctx.time;
    const taken = t.role === 'driver' ? (v.driver && v.driver !== bot) : (!v.driver || passFree(v) <= 0);
    if (!bot.alive || v.dead || v.wreck || taken || now - t.t0 > (v.isJet ? 150 : 24) || holderOf(v, t.role, bot) !== bot || (t.role === 'pass' && v.speed > 3)) { cancel(bot); return 0; }
    updatePerception(bot, dt, s);
    if (bot.target && bot.target.alive && now - bot.targetSeenT < 1.2) { cancel(bot); return 0; }     // contact: fight on foot
    bot.aimRaised = 0.3;
    const p = v.body.position;
    const d = Math.hypot(p.x - bot.position.x, p.z - bot.position.z) - (v.reach || 0);
    if (d < BOARD_R && Math.abs(p.y - bot.position.y) < 3) {
      if (t.role === 'pass' && !ensurePassengerSeat(v)) { cancel(bot); return 0; }
      seatBot(ctx, v, bot, t.role);
      if (t.role === 'driver') { bot.drive = v.isJet ? newJetDrive(v, t.gx, t.gz, now) : v.isHeli ? newHeliDrive(v, t.gx, t.gz, now) : newDrive(v, t.gx, t.gz, now, t.route); bot.gun = v.isTank ? newGun() : null; stats.started++; }
      else stats.rode++;
      stats.boarded++;
      bot.vehTask = null;
      return 1;
    }
    navTo(bot, p.x, p.z, SPRINT * 0.9, s, 2.0 + (v.reach || 0), true);
    if (bot.pathFail) { cancel(bot); return 0; }
    return 2;
  }
  const holderOf = (v, role, bot) => (role === 'driver' ? holder(v) : passHeld(v, bot) ? bot : null);

  // ------------------------------------------------------------------ seated
  function seated(bot, dt) {
    const v = bot.vehicle, s = bot.S, role = bot.vehRole;
    if (bot.body.tag) bot.body.tag.visible = false;
    if (ctx.match.over || v.wreck || (v.dead && !v.isHeli && !v.isJet)) { leave(bot, true); return; }   // a falling helicopter keeps its crew until the impact
    if (v.isJet) { jetPilotStep(ctx, s, bot, v, dt, leave); return; }
    if (v.isHeli) { (role === 'driver' ? heliPilotStep : heliGunnerStep)(ctx, s, bot, v, dt, leave); return; }
    if (role === 'driver') {
      const r = driveStep(ctx, v, bot.drive, dt, ctx.time);
      if (r !== 'drive') { finish(bot, r); return; }
      if (v.isTank) { tankGunStep(ctx, s, fire, bot, v, dt); bot.yaw = v.yaw + v.turretYaw; }
      else seatGunStep(ctx, s, bot, v, 'driver', dt);
      return;
    }
    const drv = v.driver;                                     // passenger: ride until the driver stops / is gone
    if (!drv || (drv.isPlayer ? v.speed < 2 && !bot.keepSeat : (drv.drive && drv.drive.state === 'park' && v.speed < 2.5))) { leave(bot); return; }
    seatGunStep(ctx, s, bot, v, 'pass', dt);
  }

  // ------------------------------------------------------------------ API
  function engineSound(v) {
    if (!ctx.audio) return;
    const p = v.body.position, c = ctx.camera.position;
    const vol = Math.max(0, 1 - Math.hypot(p.x - c.x, p.z - c.z) / 80) * (v.isTank ? 1 : 0.8);
    const key = v.isTank ? v.engineKey : 'jeep' + v.id;
    if (vol < 0.05) ctx.audio.engineStop(key); else ctx.audio.engine(key, v.rpm, v.load || 0, vol, v.isTank ? 0.55 : 1);
  }

  return {
    stats,
    step(bot, dt) {
      if (!botVehiclesEnabled()) {                                // option "Bots fahren Fahrzeuge" = Aus: out and on foot
        if (bot.vehicle) leave(bot, true);
        if (bot.vehTask) cancel(bot);
        return bot.vehicle ? 1 : 0;
      }
      if (bot.vehicle) { seated(bot, dt); return 1; }
      const t = bot.vehTask;
      if (!t) return 0;
      return walkStep(bot, t, dt);
    },
    update(dt) {
      const s = S();
      if (!s || ctx.match.over) return;
      for (const bot of s.bots) {
        const v = bot.vehicle;
        if (!v) continue;
        if (!bot.alive) { leave(bot, true); continue; }
        syncSeat(v, bot, bot.vehRole);
        if (bot.vehRole === 'driver' && !v.isHeli && !v.isJet) engineSound(v);
      }
      routeQ.update();
      assignT -= dt;
      if (assignT <= 0) { assignT = ASSIGN_EVERY; assignCrews(ctx, s, list, ctx.time, routeQ); if (!ctx.match.survival) for (const v of list) { if (v.isHeli) assignHeli(ctx, s, v, ctx.time, startTask); else if (v.isJet) assignJet(ctx, s, v, ctx.time, startTask); } }
    },
    /** Give a bot a trip by hand (tests): bot walks to the vehicle and drives to (gx, gz). */
    command(bot, v, gx, gz) {
      if (v.isHeli || v.isJet) { startTask(bot, v, 'driver', gx, gz, ctx.time, null); return true; }
      const p = v.body.position, route = findRoute(ctx, v.isTank ? 'tank' : 'jeep', p.x, p.z, gx, gz);
      if (route) startTask(bot, v, 'driver', gx, gz, ctx.time, route);
      return route;
    },
    /** Test helper: bot rides along as passenger of v (needs a driver trip already commanded / running). */
    commandPass(bot, v) {
      const d = v.reserved && (v.reserved.drive || v.reserved.vehTask);
      if (d) startTask(bot, v, 'pass', d.gx, d.gz, ctx.time);
      return !!d;
    },
    /** Round over / restarted: everybody out, no trips pending. */
    releaseAll() {
      const s = S();
      routeQ.clear();
      if (!s) return;
      for (const bot of s.bots) { if (bot.vehicle) { if (bot.vehicle.isJet) bot.vehicle.clearInput(); else if (bot.vehicle.isHeli) groundNow(bot.vehicle); else idle(bot.vehicle); eject(bot, true); } cancel(bot); }
    },
    /** Tell a helicopter pilot (bot) to finish the sortie and land at its parking spot. */
    heliLand(v) { v.landOrder = true; },
    heliStats,
    /** Tell a jet pilot (bot) to finish the sortie and land on its own strip. */
    jetLand(v) { v.landOrder = true; },
    jetStats,
    scanStats,
  };
}
