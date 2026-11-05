// Short memory of a single bot (Ausbaustufe 9 E1): heard shots (rough source + bearing, time) and seen enemies
// (last position, velocity, time). It feeds the next goal (goals.js pickGoal -> recallGoal) and the look
// direction once the bot arrives. Records are tiny and bounded; cleared on every spawn (ai/index.js onBotSpawn).
const MAX_HEARD = 4, MAX_SEEN = 4;
const HEARD_TTL = 15, SEEN_TTL = 25;

export function recallOf(bot) { return bot.recall || (bot.recall = { heard: [], seen: [] }); }
export function clearRecall(bot) { if (bot.recall) { bot.recall.heard.length = 0; bot.recall.seen.length = 0; } }

/** A shot was heard at (x,z): position is blurred with the distance (ears are not a radar), bearing = yaw to the source. */
export function noteHeard(bot, x, z, now) {
  const r = recallOf(bot), dx = x - bot.position.x, dz = z - bot.position.z, d = Math.hypot(dx, dz);
  const err = Math.max(1.5, d * 0.1);
  const nx = x + (Math.random() - 0.5) * 2 * err, nz = z + (Math.random() - 0.5) * 2 * err;
  const yaw = Math.atan2(-dx, -dz);
  for (const h of r.heard) {
    if (Math.hypot(h.x - nx, h.z - nz) < 14) { h.x += (nx - h.x) * 0.4; h.z += (nz - h.z) * 0.4; h.t = now; h.yaw = yaw; h.n++; return; }
  }
  if (r.heard.length >= MAX_HEARD) r.heard.shift();
  r.heard.push({ x: nx, z: nz, t: now, yaw, n: 1 });
}

/** An enemy was seen (or hit us): remember where, and how he was moving. */
export function noteSeen(bot, e, now) {
  const r = recallOf(bot);
  let s = null;
  for (const o of r.seen) if (o.id === e.id) { s = o; break; }
  if (!s) {
    if (r.seen.length >= MAX_SEEN) r.seen.shift();
    s = { id: e.id, x: 0, z: 0, y: 0, vx: 0, vz: 0, t: 0 };
    r.seen.push(s);
  }
  s.x = e.position.x; s.y = e.position.y; s.z = e.position.z; s.t = now;
  s.vx = e.velocity ? e.velocity.x : 0; s.vz = e.velocity ? e.velocity.z : 0;
}

/**
 * Best remembered place to look at next (fresh seen > heard) -> out {x,z,y,yaw,kind,age}, or false.
 * Seen enemies are extrapolated by up to 3 s of their last velocity. Places closer than minDist are ignored.
 */
export function recallGoal(bot, now, minDist, out) {
  const r = bot.recall;
  if (!r) return false;
  let best = 0;
  for (const s of r.seen) {
    const age = now - s.t;
    if (age > SEEN_TTL) continue;
    const k = Math.min(age, 3);
    const x = s.x + s.vx * k, z = s.z + s.vz * k;
    const d = Math.hypot(x - bot.position.x, z - bot.position.z);
    if (d < minDist) continue;
    const w = 1.2 / (1 + age / 8);
    if (w > best) { best = w; out.x = x; out.z = z; out.y = s.y; out.kind = 'seen'; out.age = age; out.yaw = Math.atan2(-(x - bot.position.x), -(z - bot.position.z)); }
  }
  for (const h of r.heard) {
    const age = now - h.t;
    if (age > HEARD_TTL) continue;
    const d = Math.hypot(h.x - bot.position.x, h.z - bot.position.z);
    if (d < minDist) continue;
    const w = (0.5 + Math.min(0.4, h.n * 0.05)) / (1 + age / 6);
    if (w > best) { best = w; out.x = h.x; out.z = h.z; out.y = undefined; out.kind = 'heard'; out.age = age; out.yaw = h.yaw; }
  }
  return best > 0;
}
