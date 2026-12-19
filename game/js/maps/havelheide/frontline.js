// Havelheide Frontlinie (Großschlacht, Bauplan 19): 7 Stützpunkte A-G in 3 Sektoren (west / mitte / ost). E7 liest `sectors` fuer Feldherr und Trupps.
// outpost fehlt: gameplay/frontline-spawn.js sucht den Vorposten-Standort selbst.
import { FLAGS, SECTORS } from './plan.js';
import * as BATTLE from './battle-data.js';

export const FRONTLINE = {
  posts: FLAGS.map((f) => ({ id: f.id, name: f.name, x: f.x, z: f.z, sector: f.sector })),
  sectors: SECTORS,
  battle: BATTLE,   // Großschlacht (Bauplan 19 E7): Spawn-/Fahrzeug-Daten, gameplay/battle.js
};
