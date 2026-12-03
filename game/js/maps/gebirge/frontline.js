// Frontlinie auf dem Gebirge: 3 Stützpunkte entlang der Achse Basis A (Nordwest) -> Basis B (Südost): Staudamm, Talbrücke, Mühle.
// outpost = Standort des Vorpostens (frei, eben, trocken, geprüft); ohne Angabe sucht frontline-spawn.js selbst.
// Die Talbrücke liegt im Flussbett, der Vorposten steht deshalb am westlichen Ufer. Basen und Helikopter-Plätze: layout.js / helipads.js.
import { FLAGS } from './plan.js';

const flag = (id) => FLAGS.find((f) => f.id === id);
export const FRONTLINE = {
  posts: [
    { ...flag('A'), outpost: { x: -44, z: -86.5, rot: 1.57 } },
    { ...flag('C'), outpost: { x: -12.1, z: 7, rot: 2.62 } },
    { ...flag('E'), outpost: { x: 62, z: 99.5, rot: 1.57 } },
  ],
};
