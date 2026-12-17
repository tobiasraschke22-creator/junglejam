// Notfall gegen Festhänger: ein Bot, der 12 s an derselben Stelle steht, obwohl er nicht absichtlich hält,
// wird zum nächsten freien, erreichbaren Navigationspunkt (mindestens 3 m entfernt) versetzt.
const LIMIT = 12;          // s ohne Bewegung
const MOVE = 1.5;          // m: so weit muss er sich in dieser Zeit bewegt haben
const MIN_JUMP = 3;        // m: Mindestabstand des Ersatzpunkts
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];

export function createUnstick(S) {
  const _a = { x: 0, y: 0, z: 0 }, _b = { x: 0, y: 0, z: 0 };
  let count = 0;
  const log = [];                                     // letzte Versetzungen (Test / Diagnose)

  /** Does the bot stand still on purpose (hold, cover, reload, throw, fight, post, seat)? */
  function intentional(bot, now) {
    const watch = !!bot.target;   // Halten (nest/post) zählt nur mit Gegner im Blick
    return (bot.holdT > 0 && watch) || bot.cs > 0 || bot.reloadT > 0 || bot.throwT >= 0 || bot.rpgT > 0 || bot.barrelC || bot.vehicle || bot.vehTask
      || bot.stunUntil > S.ctx.time || (bot.postUntil > now && watch) || now - bot.targetSeenT < 3 || bot.retreatUntil > now;
  }

  /** Nearest reachable node that is at least MIN_JUMP away (probes the ring around the bot). */
  function findSpot(bot, out) {
    const nav = S.nav, px = bot.position.x, pz = bot.position.z, py = bot.position.y;
    let best = Infinity, found = false;
    for (const [dx, dz] of DIRS) {
      for (const r of [4, 7]) {
        if (!nav.nearestFree(px + dx * r, pz + dz * r, _a, 4, py, true) && !nav.nearestFree(px + dx * r, pz + dz * r, _a, 4, undefined, true)) continue;
        const d = Math.hypot(_a.x - px, _a.z - pz);
        if (d < MIN_JUMP || Math.abs(_a.y - py) > 4 || nav.isBlockedAt(_a.x, _a.z)) continue;
        if (d < best) { best = d; out.x = _a.x; out.y = _a.y; out.z = _a.z; found = true; }
      }
    }
    return found;
  }

  const api = {
    onFix: null,
    get count() { return count; },
    log,
    step(bot, dt) {
      const now = S.time;
      if (!bot.alive || !S.nav.built) { bot.usT = 0; return; }
      const p = bot.position;
      if (bot.usX === undefined || Math.hypot(p.x - bot.usX, p.z - bot.usZ) > MOVE || Math.abs(p.y - bot.usY) > 2) { bot.usX = p.x; bot.usY = p.y; bot.usZ = p.z; bot.usT = 0; return; }
      if (intentional(bot, now)) { bot.usT = 0; return; }
      bot.usT += dt;
      // Ask the route planner for a fresh path before resorting to relocation.
      const threshold=S.ctx.settings.map==='frontline-nord'?3:4.5;
      if(bot.usT>=threshold&&bot.usT-dt<threshold){
        bot.path=null;bot.hasGoal=false;bot.replan=true;bot.pathFail=false;
        bot.sideStepT=.45;bot.sideDir=bot.id%2?1:-1;
      }
      if (bot.usT < LIMIT) return;
      bot.usT = 0;
      if (!findSpot(bot, _b)) return;
      count++;
      if (api.onFix) api.onFix(bot);                  // Test-Haken: Zustand vor der Versetzung ansehen
      log.push({ t: +now.toFixed(0), x: +p.x.toFixed(1), y: +p.y.toFixed(1), z: +p.z.toFixed(1), mode: bot.goalMode, active: bot.goalActive, want: +bot.wantSpeed.toFixed(1), path: bot.path ? [bot.pathIdx, bot.path.length >> 1] : null, pf: bot.pathFail, queued: bot.pathQueued, alert: +(now - bot.alertT).toFixed(1), hunt: +(bot.huntUntil - now).toFixed(1), tgt: !!bot.target }); if (log.length > 12) log.shift();
      p.set(_b.x, _b.y + 0.05, _b.z); bot.velocity.set(0, 0, 0);
      bot.usX = p.x; bot.usY = p.y; bot.usZ = p.z;
      bot.stuckCount = 0; bot.stuckT = 0; bot.path = null; bot.hasGoal = false; bot.goalActive = false; bot.pathFail = false; bot.replan = true;
    },
  };
  return api;
}
