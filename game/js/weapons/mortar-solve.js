// Field mortar: launch solution. A fixed high lob angle (rises toward 85 deg only when the target is far above the mortar); the speed is
// solved so that the shell lands exactly on the point. The shell flies on the closed-form path p(t) = p0 + v0 t + g t^2 / 2 (mortar-shell.js),
// so what is solved here is what happens in the game.

const DEG = Math.PI / 180;
const VMAX = 110;

/**
 * from / to = {x,y,z}; cfg = WEAPONS.mortar.mortar { angle, gravity }. Returns { speed, angle, time, dirX, dirZ, dist } or null
 * (no solution, e.g. target too steep above or too close).
 */
export function solveLaunch(from, to, cfg) {
  const dx = to.x - from.x, dz = to.z - from.z, dy = to.y - from.y;
  const R = Math.hypot(dx, dz), g = cfg.gravity;
  if (R < 1) return null;
  for (let deg = cfg.angle; deg <= 85; deg += 1.5) {
    const th = deg * DEG, c = Math.cos(th), den = 2 * c * c * (R * Math.tan(th) - dy);
    if (den <= 1e-6) continue;
    const v = Math.sqrt((g * R * R) / den);
    if (!(v > 1) || v > VMAX) continue;
    return { speed: v, angle: th, time: R / (v * c), dirX: dx / R, dirZ: dz / R, dist: R };
  }
  return null;
}

/** Initial velocity vector {x,y,z} of a solution. */
export function launchVelocity(sol, out) {
  const h = sol.speed * Math.cos(sol.angle);
  out.x = sol.dirX * h; out.y = sol.speed * Math.sin(sol.angle); out.z = sol.dirZ * h;
  return out;
}
