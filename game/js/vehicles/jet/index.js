// Fighter jet (Bauplan 19 E9): the vehicle class, the player control and the start places, used by vehicles/index.js and kinds.js.
// E10: bot pilots (assign, pilot state machine, stats).
export { Jet, MAX_HP } from './jet.js';
export { createJetDrive } from './drive.js';
export { placeJets } from './places.js';
export { assignJet } from './bot-assign.js';
export { jetPilotStep, newJetDrive, jetStats } from './bot-pilot.js';
