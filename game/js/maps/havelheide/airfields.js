// Havelheide airfields (Bauplan 19 E5): one 700 x 30 m runway per team (Kiefernwalde West = A, Rohrbach Ost = B). Data format of maps/airfield.js;
// the terrain module levels each strip (terrain.js sets F.height, flat core + embankment). Apron / hangar / tower buildings come in E6,
// the runway slab with markings is drawn by extras.js. E10 uses these for the bot jets (vehicles/jet/places.js starts one jet per strip).
export { AIRFIELDS } from './terrain.js';
