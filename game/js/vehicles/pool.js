// Großschlacht E7: Fahrzeug-Pool je Seite (gameplay/battle-rules.js: Mengen nach Teamgröße, Wiederkehrzeiten). Wird von vehicles/index.js
// anstelle der Standard-Aufstellung (2 Jeeps + 1 Panzer + 1 Heli je Seite) benutzt, wenn die Karte Großschlacht-Daten hat:
// Panzer, Jeeps und Transporter parken im Ring um die Basis, Hubschrauber am eigenen Flugfeld, Jets stehen auf den Rollbahnen
// (placeJets, ein Jet je Rollbahn; Bot-Piloten E10). Alle Plätze sind feste Wiederkehrorte (das Fahrzeug kehrt nach der Zeit dort zurück).
import { findPoolSpot } from './pool-spots.js';

/** api = { spawnGround(kind, team, x, z, yaw, respawn, transporter, pool), spawnHeli(team, x, z, yaw, respawn, pool) }. Gibt die Zahl der gesetzten Fahrzeuge je Art zurück. */
export function placePool(ctx, battle, api) {
  const { plan, respawn } = battle.pool, data = battle.data, out = { jeep: 0, transporter: 0, tank: 0, heli: 0, boat: 0 };
  for (const team of ['A', 'B']) {
    const taken = [];
    const order = [...Array(plan.tank).fill('tank'), ...Array(plan.jeep).fill('jeep'), ...Array(plan.transporter).fill('transporter')];
    for (const kind of order) {
      const s = findPoolSpot(ctx, team, kind === 'tank' ? 'tank' : 'jeep', taken, data.GROUND);
      taken.push([s.x, s.z]);
      if (api.spawnGround(kind === 'tank' ? 'tank' : 'jeep', team, s.x, s.z, s.yaw, respawn[kind], kind === 'transporter', true)) out[kind]++;
    }
    (data.heliPads(team) || []).slice(0, plan.heli).forEach((p) => { if (api.spawnHeli(team, p.x, p.z, p.yaw, respawn.heli, true)) out.heli++; });
    for (const at of data.BOATS?.[team] || []) { api.spawnBoat(team, at, respawn.boat); out.boat++; }
  }
  return out;
}
