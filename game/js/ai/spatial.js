// Räumliches Raster (Bauplan 19 E2): alle lebenden Akteure in 32-m-Zellen, einmal je KI-Tick neu gefüllt.
// Ersetzt bei vielen Bots die Volllisten (Gegnersuche der Wahrnehmung, Abstand halten in bot-move.js).
// Nur aktiv, wenn ai/lod.js aktiv ist; sonst bleibt alles beim alten Verhalten.
export const CELL = 32;
const OFF = 2048, SPAN = 4096;                       // Zellindex -2048..2047 (= ±65 km), Schlüssel als Zahl

export function createSpatial(S) {
  const cells = new Map();
  const used = [], pool = [];
  const key = (cx, cz) => (cx + OFF) * SPAN + (cz + OFF);

  const grid = {
    built: false,
    /** Neu füllen (einmal je Tick, O(Akteure)). */
    rebuild() {
      for (let i = 0; i < used.length; i++) { used[i].length = 0; pool.push(used[i]); }
      used.length = 0; cells.clear();
      const acts = S.ctx.match.actors;
      for (let i = 0; i < acts.length; i++) {
        const a = acts[i];
        if (!a.alive) continue;
        const k = key(Math.floor(a.position.x / CELL), Math.floor(a.position.z / CELL));
        let arr = cells.get(k);
        if (!arr) { arr = pool.pop() || []; cells.set(k, arr); used.push(arr); }
        arr.push(a);
      }
      grid.built = true;
    },
    /** Akteure (optional nur Team `team`) aus allen Zellen, die den Kreis (x, z, r) berühren, an `out` anhängen. Genaue Abstandsprüfung macht der Aufrufer. */
    query(x, z, r, out, team) {
      const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL);
      const z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
      for (let cx = x0; cx <= x1; cx++) {
        for (let cz = z0; cz <= z1; cz++) {
          const arr = cells.get(key(cx, cz));
          if (!arr) continue;
          for (let i = 0; i < arr.length; i++) if (!team || arr[i].team === team) out.push(arr[i]);
        }
      }
      return out;
    },
  };
  return grid;
}
