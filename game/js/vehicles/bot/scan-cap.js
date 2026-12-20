// Bounded enemy search for bot vehicle crews (Bauplan 19 E10, closes the open E2 point): the tank gunner and the helicopter / jet pilots used to
// run a line-of-sight test against EVERY enemy in range (up to ~115 rays per search). Now: candidates come from the spatial grid of ai/lod.js
// (when active, else the full list), only the nearest CAP get a sight test, the current target is always one of them. `scanStats` counts the work.
export const CAP = 14;
export const scanStats = { searches: 0, tested: 0, maxTested: 0, capped: 0 };
const _near = [];

/** Living enemies of `bot` within r metres of (x, z), nearest first, at most `cap` (plus `keep`, the current target, when it is in range). */
export function nearestEnemies(S, bot, x, z, r, out, cap = CAP, keep = null) {
  out.length = 0;
  const L = S.lod && S.lod.active ? S.lod : null;
  const src = L ? L.enemiesNear({ position: { x, z }, team: bot.team }, r, _near) : S.enemiesOf(bot);
  const r2 = r * r, d2s = [];
  let total = 0;
  for (let i = 0; i < src.length; i++) {
    const e = src[i];
    if (!e.alive) continue;
    const dx = e.position.x - x, dz = e.position.z - z, d2 = dx * dx + dz * dz;
    if (d2 > r2) continue;
    total++;
    if (e === keep) continue;
    let k = out.length;
    if (k >= cap && d2 >= d2s[k - 1]) continue;
    if (k >= cap) { out.pop(); d2s.pop(); k--; }
    while (k > 0 && d2s[k - 1] > d2) k--;
    out.splice(k, 0, e); d2s.splice(k, 0, d2);
  }
  if (keep && keep.alive && Math.hypot(keep.position.x - x, keep.position.z - z) <= r) out.unshift(keep);
  scanStats.searches++;
  if (total > cap) scanStats.capped++;
  return out;
}

/** Book `n` sight tests of one search. */
export function countTests(n) {
  scanStats.tested += n;
  if (n > scanStats.maxTested) scanStats.maxTested = n;
}
