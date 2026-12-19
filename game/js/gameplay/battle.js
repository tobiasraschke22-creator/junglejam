// Großschlacht (Bauplan 19 E7), hängt als `fl.battle` an der Frontlinie (gameplay/frontline.js) und gibt es nur, wenn die Karte Daten
// `FRONTLINE.battle` hat (Havelheide). Teile: battle-rules.js (Zahlen), battle-roles.js (Feldherr + Trupp-Kommandanten, Prüfzustand),
// battle-front.js (Aufträge des KI-Feldherrn für vernachlässigte Stützpunkte), battle-jump.js (Sprung-Wiederkehr in einen eigenen Bot), vehicles/pool.js (Fahrzeug-Pool, wird von vehicles/index.js gefragt).
// Die Teamgröße 32/48/64/80, die 4 Trupps mit Feuerteams (frontline-rules.js squadLayout) und die 7 Stützpunkte kommen aus den Karten-/Regeldaten.
import { SPAWNS } from '../world/layout.js';
import { BATTLE, poolFor } from './battle-rules.js';
import { createRoles } from './battle-roles.js';
import { createJump } from './battle-jump.js';
import { createFront } from './battle-front.js';

/** Mehr Spawnpunkte, damit 80 Mann je Seite nicht aufeinander stehen (nur trockene Punkte; Liste der Karte wird einmal ergänzt). */
function widenSpawns(ctx, data, size) {
  if (!data.extraSpawns) return;
  for (const team of ['A', 'B']) {
    const list = SPAWNS[team];
    if (!list || list.length >= size || list.widened) continue;
    for (const p of data.extraSpawns(team)) if (ctx.physics.heightAt(p.x, p.z) > -0.2) list.push(p);
    list.widened = true;
  }
}

export function attachBattle(fl, data) {
  const ctx = fl.match.ctx, size = ctx.settings.teamSize;
  widenSpawns(ctx, data, size);
  const roles = createRoles(fl);
  const jump = createJump(fl);
  const front = createFront(fl, roles);
  return {
    rules: BATTLE, data, size, roles, jump, front,
    /** Fahrzeug-Pool je Seite (Mengen nach Teamgröße, Wiederkehrzeiten): vehicles/pool.js legt ihn beim Start aus. */
    pool: { plan: poolFor(size), respawn: BATTLE.respawn },
    /** Feldherr der Seite: { isPlayer, name, actor } (Spieler, solange er lebt und im Team ist, sonst die KI). */
    feldherr: (team) => roles.feldherr(team),
    update(dt) { roles.update(dt); front.update(dt); jump.update(dt); },
  };
}
