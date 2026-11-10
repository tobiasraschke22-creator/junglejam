// Berlin Winter: the Berlin layout (same plan, props, flags, spawns, Fernsehturm) under snow. Only parameters differ:
// CITY.snow = 1 (white ground with ploughed roads, white roofs + parapets, snowfall on medium / high, overcast sky).
import { BERLIN } from '../berlin/layout.js';
import { DETAIL } from './detail.js';

export const BERLIN_WINTER = {
  ...BERLIN,
  id: 'berlin-winter',
  label: 'Berlin Winter',
  description: 'Berlin heute unter Schnee: weiße Dächer und Plätze, geräumte Straßen, Schneefall.',
  CITY: { ...BERLIN.CITY, snow: 1, clutter: { green: false }, detail: DETAIL },   // no weeds / grass tufts under the snow
};
