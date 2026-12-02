// Mitspieler-Bots machen dem Spieler Platz: seitlich aus seiner Laufbahn treten; ist die Seite zu (enge Gasse),
// Seite wechseln, danach vor dem Spieler zurückweichen (der Spieler "schiebt" den Bot sanft vor sich her).
const R = 3.6;                     // m: ab hier achtet ein Bot auf den Spieler
const CLEAR = 1.5;                 // m: seitlicher Abstand zur Laufbahn, der genügt
const BACK_T = 1.6;                // s: Zurückweichen nach zwei blockierten Seiten

/** Adds the yield push (same units as the bot separation push) to out = { x, z }. Returns true while yielding. */
export function playerYield(bot, pl, now, out) {
  const dx = bot.position.x - pl.position.x, dz = bot.position.z - pl.position.z;
  const d2 = dx * dx + dz * dz;
  if (d2 > R * R || d2 < 1e-4 || Math.abs(bot.position.y - pl.position.y) > 2.5) { bot.yBlocked = 0; bot.yD = 0; return false; }
  const d = Math.sqrt(d2), pvx = pl.velocity.x, pvz = pl.velocity.z, pv = Math.hypot(pvx, pvz);
  if (pv < 0.6) {                                                   // player stands: only get out of his face
    if (d > 1.3) return false;
    out.x += (dx / d) * (1.3 - d) * 3; out.z += (dz / d) * (1.3 - d) * 3;
    return true;
  }
  const hx = pvx / pv, hz = pvz / pv, cx = -hz, cz = hx;           // walking direction + its right-hand normal
  const along = dx * hx + dz * hz, lat = dx * cx + dz * cz;        // bot position in the player's frame (along > 0: ahead of him)
  if (along < -0.8 || along > R) { bot.yD = 0; return false; }     // behind him: no problem
  if (bot.hitWall && now - (bot.yFlipT || 0) > 0.35) {              // side is closed: flip, then back off
    bot.yFlipT = now; bot.yD = -(bot.yD || 1); bot.yBlocked = (bot.yBlocked || 0) + 1;
    if (bot.yBlocked >= 2) { bot.yBackT = now + BACK_T; bot.yBlocked = 0; }
  }
  if (now < (bot.yBackT || 0)) {                                    // narrow lane: step back ahead of the player
    out.x += hx * 3.4; out.z += hz * 3.4;
    return true;
  }
  if (Math.abs(lat) >= CLEAR) return false;                         // already out of his way
  if (!bot.yD) bot.yD = lat >= 0 ? 1 : -1;
  const k = 1 - Math.abs(lat) / CLEAR;
  out.x += cx * bot.yD * (1.2 + 1.8 * k); out.z += cz * bot.yD * (1.2 + 1.8 * k);
  return true;
}
