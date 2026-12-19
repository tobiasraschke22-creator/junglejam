// Havelheide buildings (Bauplan 19 E6 b): all destruct props of the villages, the manor, the station, the barracks ruin and the airfield
// buildings. Pure placement data for PROPS (destruct/index.js builds them). Order matters (later groups avoid earlier ones).
import { buildVillages, CHURCHES } from './hv-villages.js';
import { buildPlaces } from './hv-places.js';

const villages = buildVillages([]);
export const BUILDINGS = [...villages, ...buildPlaces(villages)];
export { CHURCHES };
