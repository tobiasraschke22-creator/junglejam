// Gadget `sprintshot` (Antrieb, assault): `duration` s faster running and quicker weapon draw, then `tired` s slower.
// The status system in fx-common.js applies it to the player each frame (player.js gadgetSpeedMul, weapons/player-update.js gadgetDrawMul).
import { registerUse } from './registry.js';
import { play, toast } from './fx-common.js';

registerUse('sprintshot', (ctx, actor, def) => {
  const t = ctx.time;
  actor.fxBoost = { until: t + def.duration, mul: def.speedMul, draw: def.drawMul };
  actor.fxTired = { until: t + def.duration + def.tired, mul: def.tiredSpeedMul };
  if (actor.isPlayer) { toast('ANTRIEB'); play('switch'); }
  return true;
});
