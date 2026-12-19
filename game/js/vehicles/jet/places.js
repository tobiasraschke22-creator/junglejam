// Where the jets start: one per runway (map data AIRFIELDS, world/layout.js), on the threshold, nose along the take-off direction.
import { AIRFIELDS } from '../../world/layout.js';
import { afWorld } from '../../maps/airfield.js';

const START = 14;                        // metres from the runway end

/** Spawn the jets of this map through spawnJet(team, x, z, yaw). Maps without runways get none. */
export function placeJets(ctx, spawnJet) {
  for (const F of AIRFIELDS) {
    const p = afWorld(F, -F.len / 2 + START, 0, {});
    spawnJet(F.team, p.x, p.z, F.yaw);
  }
}
