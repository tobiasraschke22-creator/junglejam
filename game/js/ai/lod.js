// KI- und Darstellungs-Stufen (Bauplan 19 E2). Nur aktiv bei vielen Bots (mehr als LOD.minBots, Großschlacht);
// kleinere Spiele laufen unverändert. ?ailod=1 erzwingt die Stufen, ?ailod=0 schaltet sie ab (Vergleichsmessung).
//  Stufe 0 „nah“ (bis 120 m zu Spieler/Kamera oder im Gefecht mit einem Stufe-0-Akteur): volle KI.
//  Stufe 1 „Mitte“ (bis 400 m): Wahrnehmung seltener, weniger Sichtstrahlen je Blick, Schuss-Sichtprüfung seltener.
//  Stufe 2 „fern“: Wahrnehmung alle 0,8 s mit höchstens 2 Sichtstrahlen. Gefechte laufen über die normalen Schüsse
//  (weapons/ballistics.js → ctx.match.applyDamage), damit Abschüsse/min gleich bleiben; denken/laufen wie Stufe 1.
// Wechsel mit Hysterese (+20 m), Obergrenzen Stufe 0 ≤ 32, Stufe 1 ≤ 64 (Rest rutscht eine Stufe nach außen).
// Zusätzlich: Strahlen-Budget je Tick für die Wahrnehmung (Spitzen glätten), Körperanimation nach Kameraabstand,
// Ragdolls nur in Kameranähe (weiter weg zeichnet ai/instancing.js keine Toten).
import { params } from '../settings.js';
import { createSpatial } from './spatial.js';

export const LOD = {
  minBots: 64,              // ab mehr Bots aktiv (frontline-nord 32 gegen 32 = 63 Bots bleibt unverändert)
  near: 120, mid: 400, hyst: 20, capA: 32, capB: 64, retier: 0.5,
  scanMul: [1, 2, 4],       // Wahrnehmungs-Intervall × (0,2 s → 0,4 s → 0,8 s)
  losCap: [8, 4, 2],        // höchstens so viele Gegner je Blick mit Sichtstrahl prüfen (Ziel, die nächsten, reihum der Rest)
  capFade: 0.25,            // je s: Vergessen nicht geprüfter Gegner im Blickfeld (halb so schnell wie „nicht sichtbar“)
  shotLos: [0.1, 0.15, 0.3],// s: Schuss-Sichtprüfung (brain.js shoot)
  rays: 150, overdraft: 120, // Sichtstrahlen je Tick für die Wahrnehmung; Stufe 0 darf überziehen
  bodyNear: 45, bodyMid: 110, // m zur Kamera: Körper jedes Bild / jedes 2. / jedes 4. Bild (volles Modell nur bis 28–55 m, instancing.js)
  ragdoll: 80,              // m zur Kamera: physikalische Puppe nur bis hier
};

const forced = params.get('ailod');

export function createLod(S) {
  const grid = createSpatial(S);
  const want = [], cand = [];
  let retierT = 0;
  const L = {
    active: false, grid, rays: 0, spent: 0, counts: [0, 0, 0], stats: { deferred: 0, deferredNear: 0, maxSpent: 0 },

    /** Einmal je KI-Tick vor den Bots. */
    update(dt) {
      const bots = S.bots;
      const on = forced === '1' || (forced !== '0' && bots.length > LOD.minBots);
      if (on !== L.active) { L.active = on; retierT = 0; if (!on) for (const b of bots) b.lodTier = 0; }
      if (!on) return;
      if (L.spent > L.stats.maxSpent) L.stats.maxSpent = L.spent;
      L.rays = LOD.rays; L.spent = 0;
      grid.rebuild();
      retierT -= dt;
      if (retierT <= 0) { retierT = LOD.retier; retier(); }
    },

    focusDist(x, z) {
      const c = S.camPos, p = S.ctx.player;
      let d = Math.hypot(x - c.x, z - c.z);
      if (p && p.alive) d = Math.min(d, Math.hypot(x - p.position.x, z - p.position.z));
      const av = S.ctx.net?.active ? S.ctx.net.avatars : null;   // Netz-Gäste zählen wie der Spieler
      if (av) for (const a of av) if (a.alive && !a.netBot) d = Math.min(d, Math.hypot(x - a.position.x, z - a.position.z));
      return d;
    },
    camDist2(bot) { const c = S.camPos, dx = bot.position.x - c.x, dy = bot.position.y - c.y, dz = bot.position.z - c.z; return dx * dx + dy * dy + dz * dz; },

    scanMul: (bot) => LOD.scanMul[bot.lodTier | 0],
    get capFade() { return LOD.capFade; },
    losCap: (bot) => (L.active ? LOD.losCap[bot.lodTier | 0] : Infinity),
    shotLos: (bot) => LOD.shotLos[L.active ? bot.lodTier | 0 : 0],
    /** Darf dieser Bot in diesem Tick blicken? (Strahlen-Budget, Stufe 0 mit Überziehung) */
    canScan(bot) {
      if (L.rays > ((bot.lodTier | 0) === 0 ? -LOD.overdraft : 0)) return true;
      L.stats.deferred++; if (!bot.lodTier) L.stats.deferredNear++;
      return false;
    },
    spend(n) { L.rays -= n; L.spent += n; },
    /** Gegner im Umkreis r aus dem Raster (Ersatz für S.enemiesOf). */
    enemiesNear(bot, r, out) { out.length = 0; return grid.query(bot.position.x, bot.position.z, r, out, bot.team === 'A' ? 'B' : 'A'); },

    /** Körperanimation: liefert die aufgelaufene Zeit, wenn der Körper in diesem Bild dran ist, sonst 0 (nur Wurzel nachziehen). */
    bodyDt(bot, dt) {
      if (!L.active) return dt;
      bot.lodBdt = (bot.lodBdt || 0) + dt;
      const d2 = L.camDist2(bot);
      const every = d2 < LOD.bodyNear * LOD.bodyNear ? 1 : d2 < LOD.bodyMid * LOD.bodyMid ? 2 : 4;
      bot.lodBf = ((bot.lodBf || 0) + 1);
      if (bot.lodBf < every) {
        const b = bot.body;
        if (!b.dead && !b.ragdollMode) { b.root.position.copy(bot.position); b.root.rotation.y = bot.yaw; }
        return 0;
      }
      bot.lodBf = 0;
      const t = bot.lodBdt; bot.lodBdt = 0;
      return t;
    },
    allowRagdoll(bot) { return !L.active || L.camDist2(bot) < LOD.ragdoll * LOD.ragdoll; },
  };

  function retier() {
    const bots = S.bots;
    want.length = 0; cand.length = 0;
    L.counts[0] = L.counts[1] = L.counts[2] = 0;
    for (const b of bots) {
      if (!b.alive) continue;                       // Tote behalten ihre Stufe bis zur nächsten Einteilung
      const cur = b.lodTier | 0;
      let d = L.focusDist(b.position.x, b.position.z);
      const t = b.target;
      if (t && t.alive && S.time - b.targetSeenT < 2 && (t.isPlayer || t.isRemote && !t.netBot || (t.lodTier | 0) === 0 && cur === 0)) d = Math.min(d, LOD.near - 1);   // im Gefecht mit Stufe 0
      b.lodD = d;
      if (d < LOD.near + (cur === 0 ? LOD.hyst : 0)) want.push(b);
      else if (d < LOD.mid + (cur <= 1 ? LOD.hyst : 0)) cand.push(b);
      else b.lodTier = 2;
    }
    want.sort(byD);
    for (let i = 0; i < want.length; i++) { if (i < LOD.capA) want[i].lodTier = 0; else cand.push(want[i]); }
    cand.sort(byD);
    for (let i = 0; i < cand.length; i++) cand[i].lodTier = i < LOD.capB ? 1 : 2;
    for (const b of bots) if (b.alive) L.counts[b.lodTier]++;
  }
  const byD = (a, b) => a.lodD - b.lodD;
  return L;
}
