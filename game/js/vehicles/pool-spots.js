// Großschlacht E7: Parkplätze für Bodenfahrzeuge im Ring um die Basis (die 3-km-Karten sind größer als der ±105-m-Bereich von tank-spot.js).
// Anforderungen: trocken, eben (Fußabdruck des Fahrzeugs), keine Bauteile darunter, nicht auf der Rollbahn, nicht auf Spawnpunkten,
// Abstand zu anderen Fahrzeugen; bevorzugt nah an der Basis. Das Fahrzeug steht mit der Nase zur gegnerischen Basis.
import { BASES, SPAWNS, AIRFIELDS } from '../world/layout.js';
import { onRunway } from '../maps/airfield.js';

const FOOT = { tank: [2.7, 4.7, 0.8], jeep: [1.9, 3.2, 0.55] };      // Halbbreite, Halblänge (m), größte Höhendifferenz
const isRb = (c) => c.data && (c.data.vehicle || c.data.rbBody);
const _q = [];

/** Blickrichtung (yaw) von der Basis zur gegnerischen Basis (Spielkonvention: Vorwärts = (-sin yaw, -cos yaw)). */
export const facing = (team) => {
  const a = BASES[team], b = BASES[team === 'A' ? 'B' : 'A'];
  return Math.atan2(-(b.x - a.x), -(b.z - a.z));
};

/** Ist der Platz (x, z) für Fahrzeugart `kind` (tank | jeep) frei? Gibt die Höhendifferenz zurück oder -1. */
function usable(ctx, kind, x, z, yaw, data) {
  const P = ctx.physics, [hx, hz, maxDy] = FOOT[kind], c = Math.cos(yaw), s = Math.sin(yaw);
  let mn = 1e9, mx = -1e9;
  for (const ox of [-hx, 0, hx]) for (const oz of [-hz, 0, hz]) {
    const h = P.heightAt(x + ox * c + oz * s, z - ox * s + oz * c);
    if (h < mn) mn = h; if (h > mx) mx = h;
  }
  if (mx - mn > maxDy || mn < -0.3) return -1;
  if (P.flood && P.flood.depthAt && P.flood.depthAt(x, z) > 0) return -1;
  if (AIRFIELDS.some((F) => onRunway(F, x, z, data.runwayMargin))) return -1;
  const rad = Math.hypot(hx, hz) * 0.9, gy = mx;
  for (const k of P.query(x - rad - 2, z - rad - 2, x + rad + 2, z + rad + 2, _q)) {
    if (!k.active || isRb(k)) continue;
    const b = P.bounds(k);
    if (b.maxY < gy + 0.3) continue;
    const dx = Math.max(b.minX - x, 0, x - b.maxX), dz = Math.max(b.minZ - z, 0, z - b.maxZ);
    if (Math.hypot(dx, dz) < rad) return -1;
  }
  return mx - mn;
}

/** Is the parking spot still free (flat, dry, no props / runway)? Used when a vehicle returns to its spot. */
export const poolSpotOk = (ctx, kind, x, z, yaw, data) => usable(ctx, kind, x, z, yaw, data) >= 0;

/**
 * Nächster freier Parkplatz um die Basis. kind = 'tank' | 'jeep'; taken = [[x, z], ...] schon vergebene Plätze (Abstand ≥ 11 m);
 * data = GROUND aus den Kartendaten ({ minR, maxR, runwayMargin }). Rückgabe { x, z, yaw } (ohne freien Platz: Notplatz an der Basis).
 */
export function findPoolSpot(ctx, team, kind, taken, data) {
  const B = BASES[team] || { x: 0, z: 0 }, yaw = facing(team), sp = SPAWNS[team] || [];
  let best = null, bs = Infinity;
  for (let r = data.minR; r <= data.maxR; r += 5) {
    const n = Math.min(48, Math.max(12, Math.round((r * Math.PI * 2) / 8)));
    for (let i = 0; i < n; i++) {
      const a = 0.31 * r + (i / n) * Math.PI * 2, x = B.x + Math.cos(a) * r, z = B.z + Math.sin(a) * r;
      if (taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < 11)) continue;
      if (sp.some((q) => Math.hypot(q.x - x, q.z - z) < 8)) continue;
      const score = r + Math.random() * 3;
      if (score >= bs) continue;
      const dy = usable(ctx, kind, x, z, yaw, data);
      if (dy < 0) continue;
      bs = score + dy * 6; best = { x, z, yaw };
    }
    if (best && r > data.minR + 25 && r > bs - 10) break;     // gut genug: weiter draußen wird es nur schlechter
  }
  return best || { x: B.x + 8 * taken.length, z: B.z + 44, yaw };
}
