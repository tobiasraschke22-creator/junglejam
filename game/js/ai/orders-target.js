// Frontlinie E5: Ziele für Befehle mit Zielpunkt (Trupp- und Team-Befehle des Kommandanten) und das Folgen des
// Truppführers, wenn kein Befehl gilt. Gelesen von ai/orders.js (goalFor / onArrive).
import { MAP } from '../config.js';

/** Karten-Grenze für Befehlsziele (105 m auf dem Dschungel, größer auf den großen Karten). */
const clamp = (v) => { const L = Math.max(105, MAP.size / 2 - 10); return Math.max(-L, Math.min(L, v)); };
export const FOLLOW_MODE = 'squadFollow';
const FOLLOW_SHARE = 0.3;                              // Anteil der Zielwahlen ohne Befehl, in denen ein Mitglied beim Führer bleibt

/** Goal {x, z, y?, mode} around the order target (Angriff: Streuung 8 m; Deckung: Ring 3-10 m; Sammeln: Ring 3-8 m). */
export function targetGoal(bot, o, S, mode) {
  const t = o.target;
  const sab = o.post && S.ctx.match.frontline && S.ctx.match.frontline.sabotage.botGoal(bot, o.post);   // Sprengziel legen / entschärfen
  if (sab) return { x: sab.x, z: sab.z, y: sab.y, mode };
  const a = Math.random() * Math.PI * 2;
  const r = o.kind === 'attack' ? Math.random() * 8 : o.kind === 'cover' ? 3 + Math.random() * 7 : 3 + Math.random() * 5;
  return { x: clamp(t.x + Math.cos(a) * r), z: clamp(t.z + Math.sin(a) * r), y: undefined, mode };
}

/** Squad members without an order stay near their leader (leader itself plays the objective). Null if not applicable. */
export function followGoal(bot, S) {
  const fl = S.ctx.match.frontline;
  if (!fl || !fl.squads || bot.role === 'sniper') return null;
  const lead = fl.squads.leaderOf(bot);
  if (!lead || lead === bot || !lead.alive) return null;
  if (Math.random() > FOLLOW_SHARE * bot.persona.follow) return null;       // sonst eigene Ziele (Stützpunkte, Deckung, Gegner-Erinnerung)
  const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 6;
  const py = lead.position.y - S.ctx.physics.heightAt(lead.position.x, lead.position.z) > 1.6 ? lead.position.y : undefined;
  return { x: lead.position.x + Math.cos(a) * r, z: lead.position.z + Math.sin(a) * r, y: py, mode: FOLLOW_MODE };
}
