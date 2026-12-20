// Jet bot pilot (Bauplan 19 E10): what to fight. Air targets = enemy helicopters / jets in the air; ground targets = enemy vehicles (tanks first),
// dense clusters of enemy infantry and enemy-held / contested posts of the Frontlinie. Everything is a small object so the pilot can keep it:
//   air:    the enemy vehicle itself
//   ground: { kind: 'veh' | 'cluster' | 'post', veh?, x, y, z, key, post? }   (veh: live position, others fixed)
import { isAir } from '../../weapons/air-targets.js';

export const AIR_RANGE = 1500;                  // m: a pilot notices enemy aircraft this far away (radar)
const _out = { x: 0, y: 0, z: 0 };

/** Nearest enemy aircraft that is flying (jets preferred over helicopters); `cur` is kept while still valid. */
export function pickAir(ctx, v, cur) {
  const p = v.body.position;
  let best = null, bs = Infinity;
  for (const o of ctx.vehicles.list) {
    if (o === v || o.team === v.team || o.dead || o.wreck || !isAir(o) || !o.driver || !o.driver.alive || o.grounded) continue;
    const d = Math.hypot(o.body.position.x - p.x, o.body.position.z - p.z);
    if (d > AIR_RANGE) continue;
    const s = d * (o.isJet ? 0.7 : 1) * (o === cur ? 0.6 : 1);
    if (s < bs) { bs = s; best = o; }
  }
  return best;
}

export const airAlive = (o) => !!o && !o.dead && !o.wreck && !o.grounded && !!o.driver && o.driver.alive;

/** Live position of a ground target. */
export function groundPoint(t, out = _out) {
  if (t.veh) { const p = t.veh.body.position; out.x = p.x; out.y = p.y + 0.8; out.z = p.z; } else { out.x = t.x; out.y = t.y; out.z = t.z; }
  return out;
}

export function groundAlive(ctx, bot, t) {
  if (t.veh) return !t.veh.dead && !t.veh.wreck;
  if (t.post) return !!t.post.owner && t.post.owner !== bot.team || !!t.post.contested;
  return true;
}

function vehicleGoals(ctx, bot, v, cb) {
  for (const o of ctx.vehicles.list) {
    if (o === v || o.team === bot.team || o.dead || o.wreck || !o.body) continue;
    if (isAir(o) && !o.grounded) continue;                           // flying ones are air targets
    const manned = !!o.driver && o.driver.alive;
    const val = o.isTank ? (manned ? 1 : 0.45) : isAir(o) ? 0.4 : manned ? 0.6 : 0.15;
    cb(o, val);
  }
}

/** Densest group of enemy infantry (sampled), or null. */
function cluster(S, bot) {
  const en = S.enemiesOf(bot);
  let best = null, bn = 2;
  for (let k = 0; k < 24 && en.length; k++) {
    const e = en[(Math.random() * en.length) | 0];
    if (!e.alive || e.vehicle) continue;
    let n = 0, sx = 0, sz = 0;
    for (let j = 0; j < en.length; j++) {
      const o = en[j];
      if (!o.alive || o.vehicle || Math.abs(o.position.x - e.position.x) > 35 || Math.abs(o.position.z - e.position.z) > 35) continue;
      n++; sx += o.position.x; sz += o.position.z;
    }
    if (n > bn) { bn = n; best = { x: sx / n, z: sz / n, n }; }
  }
  return best;
}

/** Choose the next ground target: value / (1 + distance / 1800), a little noise, the last one (`h.lastKey`) is out for a while. Null when nothing is left. */
export function pickGround(ctx, S, bot, v, h, now) {
  const p = v.body.position, P = ctx.physics;
  let best = null, bs = 0;
  const consider = (t, val) => {
    const d = Math.hypot((t.veh ? t.veh.body.position.x : t.x) - p.x, (t.veh ? t.veh.body.position.z : t.z) - p.z);
    let s = val / (1 + d / 1800) + Math.random() * 0.08;
    if (t.key === h.lastKey && now < h.lastUntil) s *= 0.3;
    if (s > bs) { bs = s; best = t; }
  };
  vehicleGoals(ctx, bot, v, (o, val) => consider({ kind: 'veh', veh: o, key: 'v' + o.id }, val));
  const posts = ctx.match.frontline && ctx.match.frontline.posts;
  if (posts) for (const q of posts) if ((q.owner && q.owner !== bot.team) || q.contested) consider({ kind: 'post', post: q, x: q.x, y: P.heightAt(q.x, q.z) + 1.5, z: q.z, key: 'p' + q.id }, 0.5);
  const c = cluster(S, bot);
  if (c) consider({ kind: 'cluster', x: c.x, y: P.heightAt(c.x, c.z) + 1.2, z: c.z, key: 'c' + Math.round(c.x / 60) + ':' + Math.round(c.z / 60) }, 0.45 + Math.min(0.3, c.n * 0.04));
  return best;
}
