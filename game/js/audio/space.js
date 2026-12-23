// Raumklang: Schall braucht Zeit (ferne Schüsse und Explosionen kommen später an) und klingt hinter Wänden dumpfer und leiser.
// Eine Sichtprüfung je Klangquelle, auf Raster gemerkt und je Bild begrenzt: billig auch in der Großschlacht.
import * as THREE from 'three';

const SPEED = 343, NEAR = 40, MAX_DELAY = 1.7;          // m/s; darunter kein hörbarer Versatz; längster Versatz
const CELL = 3, LIFE = 0.6, RAYS = 6;                   // Rastermaß (m), Gültigkeit (s), Prüfungen je Bild
const LOUD = new Set(['explosion', 'artillery_boom', 'tank_fire', 'rpg']);   // Druckwellen gehen besser um Ecken
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
const OPTS = { terrain: true, actors: false };

/** Ankunft des Schalls in Sekunden. */
export const travel = (cat, dist) => ((cat === 'shots' || cat === 'explosions') && dist > NEAR ? Math.min(MAX_DELAY, dist / SPEED) : 0);

export function createSpace(ctx) {
  const memo = new Map();
  let left = RAYS;
  return {
    frame(now) {
      left = RAYS;
      if (memo.size > 80) for (const [k, m] of memo) if (now > m.t) memo.delete(k);
    },
    /** Durchlass 0..1 für eine Quelle (1 = freie Sicht). */
    block(name, pos, dist, now) {
      if (dist < 2.5 || dist > 220 || !ctx.physics) return 1;
      const key = Math.round(pos.x / CELL) + ',' + Math.round(pos.y / CELL) + ',' + Math.round(pos.z / CELL);
      let m = memo.get(key);
      if (!m || now > m.t) {
        if (left <= 0) return m ? m.k : 1;
        left--;
        _a.copy(ctx.camera.position);
        _b.set(pos.x - _a.x, pos.y + 0.4 - _a.y, pos.z - _a.z);
        const len = _b.length();
        const h = ctx.physics.raycast(_a, _b.divideScalar(len), len - 1, OPTS);
        m = { t: now + LIFE, k: h ? 0.55 : 1 };
        memo.set(key, m);
      }
      return m.k < 1 && LOUD.has(name) ? 0.8 : m.k;
    },
  };
}
