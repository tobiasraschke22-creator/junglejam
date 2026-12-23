// Seat swap (Sitzplatz-Tausch): the player changes seats inside a vehicle (heli: pilot / door gunner, jeep: driver / passenger, tank: one seat).
// Free seat = move there. Seat of a bot = swap, the bot takes over the player's old seat AND role (bot pilot -> door gunner, bot driver ->
// passenger and back, with the matching AI state). Seats of humans (player, RemoteAvatar / net guests) are never taken ("Platz belegt").
// Keys (fixed, no binding): F5..F8 = seat 1..4, N = next seat. createSeatSwap(ctx, kinds) -> { take(i), next(), seats(v), update(dt) }
import { ensurePassengerSeat } from './bot/seat.js';
import { newDrive } from './bot/steer.js';
import { findRoute } from './bot/route.js';
import { newGun } from './bot/gunner-tank.js';
import { newHeliDrive } from './heli/index.js';
import { createSeatHud } from './seat-hud.js';

const KEYS = { F5: 0, F6: 1, F7: 2, F8: 3 };
const NAMES = { heli: ['Pilot', 'Türschütze'], jeep: ['Fahrer', 'Beifahrer'], tank: ['Fahrer & Schütze'], jet: ['Pilot'], boat: ['Steuer & MG'] };

export const seatCount = (v) => (v.kind === 'tank' || v.kind === 'jet' || v.kind === 'boat' ? 1 : 2);
export const seatActor = (v, i) => (i === 0 ? v.driver : (v.passenger || null));
const setSeat = (v, i, a) => { if (i === 0) v.setDriver(a); else v.setPassenger(a); };

/** 'free' | 'you' | 'bot' | 'human' for the actor on seat i. */
export function seatWho(v, i, pl) {
  const a = seatActor(v, i);
  if (!a) return 'free';
  if (a === pl) return 'you';
  if (a.isPlayer || a.isRemote || a.netId != null || !a.vehRole || a.alive === false) return 'human';   // humans, net avatars, anything that is not a seated live bot
  return 'bot';
}

export function createSeatSwap(ctx, kinds) {
  const hud = createSeatHud(ctx, NAMES);
  let lastVeh = null;
  const me = () => ctx.player;

  /** Bot gets the role of seat i: AI state for the new job. */
  function giveRole(bot, v, i) {
    const now = ctx.time, p = v.body.position;
    bot.vehRole = i === 0 ? 'driver' : 'pass';
    bot.vehTask = null; bot.keepSeat = true; bot.gun = null; bot.drive = null;
    if (v.reserved === bot) v.reserved = null;
    if (v.reservedPass === bot) v.reservedPass = null;
    if (i !== 0) { v.reservedPass = bot; return; }
    v.reserved = bot;
    if (v.isHeli) {                                                  // takes over in the current situation: rotor spinning / already flying
      const d = newHeliDrive(v, p.x, p.z, now);
      d.state = v.grounded ? 'spin' : v.agl > 16 ? 'fly' : 'climb';
      bot.drive = d; v.input.yawCmd = v.yaw; v.input.pitchCmd = v.pitch;
      return;
    }
    let gx = p.x, gz = p.z, route = null;
    const kind = v.isTank ? 'tank' : 'jeep';
    const goals = [];
    if (bot.goalActive && Math.hypot(bot.gx - p.x, bot.gz - p.z) > 25) goals.push([bot.gx, bot.gz]);
    goals.push([p.x - Math.sin(v.yaw) * 70, p.z - Math.cos(v.yaw) * 70]);
    for (const g of goals) { route = findRoute(ctx, kind, p.x, p.z, g[0], g[1]); if (route) { gx = g[0]; gz = g[1]; break; } }
    bot.drive = newDrive(v, gx, gz, now, route);
    if (v.isTank) bot.gun = newGun();
  }

  /** Move the player to seat `to` (swapping with a bot there). Returns true when done. */
  function take(to) {
    const pl = me(), v = pl && pl.vehicle;
    if (!v || !pl.alive || ctx.match.over || ctx.paused) return false;
    const n = seatCount(v), from = v.driver === pl ? 0 : 1;
    if (v.dead || v.wreck) return false;
    if (to >= n) { hud.say(n === 1 ? 'Dieses Fahrzeug hat nur einen Sitz.' : `Nur ${n} Sitze.`, true); return false; }
    if (to === from) { hud.say('Du sitzt schon auf Sitz ' + (to + 1) + '.', false); return false; }
    const who = seatWho(v, to, pl);
    if (who === 'human') { hud.say('Platz belegt', true); return false; }
    if (to === 1 && from === 0 && who === 'free' && !v.grounded && v.isHeli && v.agl > 4) { hud.say('Der Pilotensitz wäre leer – Absturzgefahr', true); return false; }
    if (to === 1 && !ensurePassengerSeat(v)) return false;
    const bot = who === 'bot' ? seatActor(v, to) : null;
    setSeat(v, from, null); if (bot) setSeat(v, to, null);          // clear both seats first (no eject, nobody leaves the vehicle)
    setSeat(v, to, pl);
    if (bot) { setSeat(v, from, bot); giveRole(bot, v, from); }
    pl.yaw = v.yaw; pl.pitch = 0;
    kinds.reset(v, pl);
    if (v.kind === 'jeep' && to === 1 && v.model.passenger) v.model.passenger.visible = false;   // first-person seat: no own silhouette
    if (ctx.audio) ctx.audio.play('vehicle_door', null, { volume: 0.4 });
    ctx.events.emit('seatSwap', { vehicle: v, from, to, bot });
    hud.say(`Sitz ${to + 1}: ${NAMES[v.kind][to]}` + (bot ? ` – Bot übernimmt ${NAMES[v.kind][from]}` : ''), false);
    return true;
  }

  function next() {
    const pl = me(), v = pl && pl.vehicle;
    if (!v) return false;
    const n = seatCount(v);
    if (n < 2) { hud.say('Dieses Fahrzeug hat nur einen Sitz.', true); return false; }
    const from = v.driver === pl ? 0 : 1;
    for (let k = 1; k < n; k++) { const to = (from + k) % n; if (seatWho(v, to, pl) !== 'human') return take(to); }
    hud.say('Platz belegt', true);
    return false;
  }

  const typing = (e) => { const t = e.target && e.target.tagName; return t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT'; };
  window.addEventListener('keydown', (e) => {
    if (e.repeat || typing(e) || e.ctrlKey || e.altKey || e.metaKey) return;
    const pl = me();
    if (!pl || !pl.vehicle) return;
    if (e.code in KEYS) { e.preventDefault(); take(KEYS[e.code]); }
    else if (e.code === 'KeyN') next();
  });

  return {
    take, next,
    seats: (v) => Array.from({ length: seatCount(v) }, (_, i) => ({ name: NAMES[v.kind][i], who: seatWho(v, i, me()) })),
    update(dt) {
      const pl = me(), v = pl && pl.vehicle;
      if (v !== lastVeh) { lastVeh = v; hud.reset(v); }
      hud.update(dt, v ? { v, seats: this.seats(v) } : null);
    },
  };
}
