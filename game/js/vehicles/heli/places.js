// Where the helicopters start. Map data HELI_PADS (maps/<id>/, via world/layout.js) = [{ team, id, x, z, yaw }]; one helicopter per team
// ('basis' pad preferred). Maps without pads get a helicopter only in the Frontlinie mode: near the base, towards the map centre.
// spawnHeli (vehicles/index.js) moves every start to the nearest free spot, so a pad that is blocked never puts a heli into a building.
import { HELI_PADS, BASES, SPAWN_YAW } from '../../world/layout.js';

const AHEAD = 26;                       // fallback pad: metres from the base centre towards the map centre

function fallbackPad(team) {
  const b = BASES[team] || { x: 0, z: team === 'A' ? -96 : 96 };
  const yaw = SPAWN_YAW && SPAWN_YAW[team] != null ? SPAWN_YAW[team] : (team === 'A' ? Math.PI : 0);
  return { team, id: 'basis', x: b.x - Math.sin(yaw) * AHEAD, z: b.z - Math.cos(yaw) * AHEAD, yaw };
}

/** The pads that get a helicopter in this match (at most one per team). */
export function heliPads(ctx) {
  const mode = ctx.settings && ctx.settings.mode;
  const out = [];
  for (const team of ['A', 'B']) {
    const own = (HELI_PADS || []).filter((p) => p.team === team);
    const pad = own.find((p) => p.id === 'basis') || own[0] || (mode === 'frontlinie' ? fallbackPad(team) : null);
    if (pad) out.push(pad);
  }
  return out;
}

/** Spawn the helicopters of this map / mode through spawnHeli(team, x, z, yaw). */
export function placeHelis(ctx, spawnHeli) {
  for (const p of heliPads(ctx)) spawnHeli(p.team, p.x, p.z, p.yaw);
}
