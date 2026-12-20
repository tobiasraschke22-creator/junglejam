// Passenger bookkeeping for bot crews (Bauplan 19 E11). A jeep has ONE passenger seat (v.reservedPass = the bot on its way to it);
// the troop transporter has six seats, so its reservations live in a Set (v.reservedRiders). All passenger code of assign.js / index.js goes
// through these helpers, so jeeps behave exactly as before.

/** Number of passenger seats still free (front + benches). */
export const passFree = (v) => (v.seatsFree ? v.seatsFree() : (v.passenger ? 0 : 1));

const live = (v, bot) => bot.alive && (bot.vehicle === v || (bot.vehTask && bot.vehTask.v === v));

/** Bots that are still on their way to a passenger seat of v (dead / cancelled ones are dropped). */
export function reservedCount(v) {
  if (!v.transporter) {
    const b = v.reservedPass;
    if (b && !live(v, b)) v.reservedPass = null;
    return v.reservedPass ? 1 : 0;
  }
  const set = v.reservedRiders;
  if (!set) return 0;
  for (const b of set) if (!live(v, b) || b.vehicle === v) set.delete(b);       // seated ones are counted by passFree
  return set.size;
}

export function reservePass(v, bot) {
  if (v.transporter) (v.reservedRiders || (v.reservedRiders = new Set())).add(bot); else v.reservedPass = bot;
}

export function releasePass(v, bot) {
  if (v.reservedPass === bot) v.reservedPass = null;
  if (v.reservedRiders) v.reservedRiders.delete(bot);
}

/** Does this bot still hold a passenger reservation (or seat) on v? */
export function passHeld(v, bot) {
  if (v.reservedPass === bot) return true;
  return !!(v.reservedRiders && v.reservedRiders.has(bot));
}

/** The driver left: everybody else on board (front passenger and benches, bots only) climbs out. */
export function ejectPassengers(v, eject) {
  const list = v.cargo ? [v.passenger, ...v.cargo] : [v.passenger];
  for (const a of list) if (a && !a.isPlayer) eject(a, true);
}
