// Entry of all gadget effects (docs/archiv 17, E3): importing the fx-<id>.js files registers them (registerUse); installFx wires the shared
// events once and returns what other systems need: update, smokeBlocks (ai/perception.js), beaconSpawn (core/match.js), drawMinimap (classes/ui.js).
import './fx-smoke.js'; import './fx-flash.js'; import './fx-sprintshot.js';
import './fx-healcloud.js'; import './fx-shield.js'; import './fx-defib.js';
import './fx-turret.js'; import './fx-tripwire.js'; import './fx-demopack.js';
import './fx-drone.js'; import './fx-motion.js'; import './fx-beacon.js';
import './fx-bots.js';
import { setupCommon, updateFx } from './fx-common.js';
import { smokeBlocks } from './fx-smoke.js';
import { beaconSpawn } from './fx-beacon.js';
import { drawMotion } from './fx-motion.js';

export function installFx(ctx) {
  setupCommon(ctx);
  return {
    update: updateFx,
    smokeBlocks,
    beaconSpawn: (team) => beaconSpawn(ctx, team),
    drawMinimap: (g, p, sc, rr) => drawMotion(ctx, g, p, sc, rr),
  };
}
