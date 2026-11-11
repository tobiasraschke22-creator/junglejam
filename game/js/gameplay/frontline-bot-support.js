// Frontlinie E5: Bot-Kommandant entscheidet, welche Unterstützung er ruft (nur wenn bereit; ohne passende Lage wird
// nichts verbraucht und er prüft in 10 s erneut). Reihenfolge: Artillerie auf Gegnerhaufen, Rauch vor einem
// angreifenden Trupp, Versorgung für einen Trupp mit leeren Magazinen.
import { FRONTLINE } from './frontline-rules.js';
import { WEAPONS } from '../config.js';

const S = FRONTLINE.command.support;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Gegnerhaufen (>= botMinEnemies auf 9 m, keine eigenen Leute auf 15 m) oder null. */
function enemyCluster(fl, team) {
  const enemies = fl.match.actors.filter((a) => a.alive && a.team !== team);
  const mates = fl.match.actors.filter((a) => a.alive && a.team === team);
  let best = null, bestN = S.botMinEnemies - 1;
  for (const e of enemies) {
    let n = 0, cx = 0, cz = 0;
    for (const o of enemies) if (dist(o.position, e.position) < 9) { n++; cx += o.position.x; cz += o.position.z; }
    if (n <= bestN) continue;
    cx /= n; cz /= n;
    if (mates.some((m) => dist(m.position, { x: cx, z: cz }) < 15)) continue;
    best = { x: cx, z: cz }; bestN = n;
  }
  return best;
}

export function botSupport(fl, team, cmdr) {
  const sup = fl.support;
  if (!sup.ready(team)) return false;
  const orders = fl.match.ctx.ai && fl.match.ctx.ai.S.orders;
  const enemy = team === 'A' ? 'B' : 'A';
  const squads = fl.squads.active(team);

  const c = enemyCluster(fl, team);
  if (c && sup.call(team, 'artillery', c, cmdr)) return true;

  for (const s of squads) {                         // Rauch: Trupp greift einen umkämpften Stützpunkt an
    const o = orders && orders.squadOrder(s.key);
    if (!o || o.kind !== 'attack' || !o.post || !(o.post.contested || o.post.count[enemy] > 0)) continue;
    const l = s.leader.position, d = dist(l, o.target);
    if (d < 18 || d > 70) continue;
    const k = Math.max(10, d * 0.35) / d;
    if (sup.call(team, 'smoke', { x: l.x + (o.target.x - l.x) * k, z: l.z + (o.target.z - l.z) * k }, cmdr)) return true;
  }

  for (const s of squads) {                         // Versorgung: mindestens 3 Leute am Führer, einer mit halbleerem Magazin
    const near = s.members.filter((a) => a.alive && dist(a.position, s.leader.position) < 15);
    if (near.length < 3 || !near.some((a) => a.mags && a.mags[a.weapon] < WEAPONS[a.weapon].mag * 0.5)) continue;
    if (sup.call(team, 'supply', s.leader.position, cmdr)) return true;
  }
  return false;
}
