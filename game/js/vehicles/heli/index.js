// Attack helicopter (Ausbaustufe 12): the vehicle class, the player control and the bot crew code (E3), used by vehicles/index.js.
export { Heli, MAX_HP } from './heli.js';
export { createHeliDrive } from './drive.js';
export { assignHeli } from './bot-assign.js';
export { heliPilotStep, heliStats, newHeliDrive } from './bot-pilot.js';
export { heliGunnerStep } from './bot-gunner.js';
export { groundNow } from './bot-fly.js';
