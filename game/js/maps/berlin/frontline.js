// Frontlinie auf Berlin heute: die drei Plätze entlang der Nord-Süd-Achse als Stützpunkte (Alexanderplatz, Hinterhof, Brunnenplatz).
// outpost = freier, ebener Standort des Vorpostens (zwischen Häusern, Autos und Bänken geprüft). Teamgröße höchstens 16 (maps/frontline-maps.js).
import { FLAGS } from './plan.js';

const flag = (id) => FLAGS.find((f) => f.id === id);
export const FRONTLINE = {
  posts: [
    { ...flag('A'), outpost: { x: -15, z: -42.5, rot: 1.57 } },
    { ...flag('B'), outpost: { x: -6, z: 0, rot: 3.14 } },
    { ...flag('C'), outpost: { x: 17.9, z: 56.9, rot: 1.18 } },
  ],
};
