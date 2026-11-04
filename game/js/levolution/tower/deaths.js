// Fernsehturm collapse kills everybody inside (player and bots): a normal death with weapon "collapse", no attacker,
// no kill point for anyone (info.noScore also skips the suicide point of the other team in match.js).
export function killInside(ctx, actors) {
  const m = ctx.match;
  if (!m || m.over) return;
  for (const a of actors) {
    if (!a.alive) continue;
    a.protectTimer = 0;                      // even fresh spawns do not survive the tower
    a.lastAttacker = null;
    m.applyDamage(a, 1e6, null, { weapon: 'collapse', noScore: true });
  }
}
