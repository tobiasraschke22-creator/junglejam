// Industriestadt terrain: flat roads, footways 12 cm higher (kerb), rubble mounds (walkable hills of broken concrete, [x, z, radius, height]),
// and a berm at the rim of the 160 m map. Pure math (no three.js).
import { rectDist, sstep } from '../citykit.js';

export const LIMIT = 74;                         // playable half size (map SIZE 160, border 6)
export const MOUNDS = [
  [-36, -4, 5.5, 1.5], [34, 5, 5.5, 1.6, 'smoke'], [-20, 10, 3.5, 0.9], [18, -9, 4, 1.1],      // Werkplatz
  [-52, -34, 4.5, 1.2], [50, -34, 4.5, 1.3, 'smoke'], [24, 34, 4, 1.2], [-26, 34, 3.5, 1.0],   // Werkstrasse / Hallenstrasse
  [52, 50, 4, 1.2], [-66, -50, 5, 1.4], [60, -62, 4.5, 1.2], [-4, 46, 3.5, 1.0, 'smoke'],      // yards, rail bed, hall apron
];

export function makeHeight(roads) {
  const roadDist = (x, z) => { let d = 1e9; for (const r of roads) d = Math.min(d, rectDist(r, x, z)); return d; };
  return (x, z) => {
    let h = 0.12 * sstep(0.0, 0.9, roadDist(x, z));
    h += 0.015 * Math.sin(x * 0.31 + z * 0.17) * Math.cos(z * 0.23 - x * 0.11);
    for (const [mx, mz, r, mh] of MOUNDS) {
      const d2 = ((x - mx) * (x - mx) + (z - mz) * (z - mz)) / (r * r);
      if (d2 < 6) h += mh * Math.exp(-d2 * 2.2) * (1 + 0.08 * Math.sin(x * 2.3 + z * 1.7));
    }
    h += sstep(LIMIT - 1.5, LIMIT + 4, Math.max(Math.abs(x), Math.abs(z))) * 6;
    return h;
  };
}
