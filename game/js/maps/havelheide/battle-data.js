// Havelheide Großschlacht: Spawn- und Fahrzeug-Daten (Bauplan 19 E7). Nur Daten, kein Gelände/keine Bebauung.
// Gelesen von gameplay/battle.js (zusätzliche Spawnpunkte bei 80 je Seite) und vehicles/pool.js (Fahrzeug-Plätze).
// Regeln/Zahlen der Mengen und Wiederkehrzeiten: gameplay/battle-rules.js.
import { BASES, AIRFIELD_DEFS } from './plan.js';
import { ring } from '../variant.js';
import { afLocal, afWorld } from '../airfield.js';

/** Zusätzliche Spawnpunkte um die Basis (zwei weitere Ringe 24 m / 30 m; layout.js hat 30 Punkte auf 6/12/18 m): zusammen 80 je Seite. */
export function extraSpawns(team) {
  const B = BASES[team], dz = team === 'A' ? -2 : 2;
  return [...ring(B.x, B.z + dz, 24, 20, 0.15), ...ring(B.x, B.z + dz, 30, 30, 0.35)];
}

/** Flugfeld der Seite (Rollbahn 700 × 30 m; Basis liegt seitlich davon). */
export const fieldOf = (team) => AIRFIELD_DEFS.find((f) => f.team === team);

/**
 * Hubschrauber-Plätze der Seite am Flugfeld: neben der Rollbahn auf der Seite der Basis, hintereinander (a = Meter entlang der Startrichtung,
 * b = Meter zur Seite). spawnHeli verschiebt jeden Platz auf den nächsten freien Fleck, falls dort etwas steht.
 */
export function heliPads(team) {
  const F = fieldOf(team), B = BASES[team];
  if (!F) return [];
  const side = afLocal(F, B.x, B.z, {}).b >= 0 ? 1 : -1;
  return [-110, -160, -210, -260].map((a, i) => ({ id: 'flugfeld' + (i + 1), ...afWorld(F, a, side * 52, {}), yaw: F.yaw }));
}

/** Bodenfahrzeuge parken im Ring um die Basis (Mindestabstand zur Rollbahn, zu Spawnpunkten und untereinander: vehicles/pool-spots.js). */
export const GROUND = { minR: 40, maxR: 160, runwayMargin: 24 };

/** Boote je Seite: Punkt auf dem See und Uferseite (dir: -1 West, 1 Ost); den Liegeplatz sucht vehicles/boat.js. */
export const BOATS = {
  A: [{ x: -45, z: -190, dir: -1 }, { x: 75, z: 585, dir: -1 }],
  B: [{ x: -45, z: -190, dir: 1 }, { x: 75, z: 585, dir: 1 }],
};
