// Edge grab + exertion helpers for the first-person hands/breathing (state only, no geometry).
/** Call after the physics step. Sets pl.ledgeT (seconds the hands reach for the ledge) and pl.exertion (0..1). */
export function updateLedge(pl, wasGround, y0, vy, dt, stamina) {
  if (wasGround && !pl.onGround) pl.takeoffY = y0;                      // left the ground (jump / step off)
  const rise = pl.position.y - (pl.takeoffY ?? pl.position.y);
  if (!pl.onGround && vy > -2 && rise > 0.5) pl.ledgeT = 0.45;          // rising past a ledge higher than 0.5 m
  else if (!wasGround && pl.onGround && rise > 0.5) pl.ledgeT = 0.5;    // landed on top of it
  else pl.ledgeT = Math.max(0, (pl.ledgeT || 0) - dt);
  if (pl.onGround && wasGround) pl.takeoffY = pl.position.y;
  // exertion: sprinting builds it up (slow decay), low stamina keeps it high
  const target = Math.max(pl.sprinting && pl.moving ? 1 : 0, 1 - (stamina ?? 1));
  pl.exertion = (pl.exertion || 0) + (target - (pl.exertion || 0)) * Math.min(1, dt * (target > (pl.exertion || 0) ? 0.5 : 0.15));
}
