// Gast: Ergebnisse des Hosts auf die lokale Welt anwenden (Gesundheit, Tod, Respawn, Punkte). Hier wird nichts berechnet.
import { MATCH } from '../../config.js';
import { applyTickets } from './conquest-sync.js';

const TEAMS = ['A', 'B'];

export function applyDmg(S, m) {
  const { ctx, reg } = S;
  const t = reg.get(m.id);
  if (!t) return;
  t.health = Math.max(0, +m.hp || 0);
  t.lastDamageTime = ctx.match.time;
  const atk = m.atk ? reg.get(m.atk) : null;
  if (atk) t.lastAttacker = atk;
  const amount = +m.a || 0;
  ctx.events.emit('damage', { target: t, attacker: atk, amount, headshot: !!m.hs, dir: null, weapon: m.w || null });
  if (atk === ctx.player && t !== atk) ctx.events.emit('hit', { shooter: atk, target: t, headshot: !!m.hs, kill: t.health <= 0 });
}

export function applyKill(S, m) {
  const { ctx, reg } = S;
  const v = reg.get(m.v);
  if (!v) return;
  const k = m.k ? reg.get(m.k) : null;
  v.health = 0;
  v.deaths++;
  if (v.alive) v.die({ weapon: m.w || null, headshot: !!m.hs, dir: null });
  else v.wantAlive = false;
  v.respawnTimer = +m.rt || MATCH.respawnDelay;
  if (k && k !== v) k.kills++;
  applyScore(S, m.s);
  ctx.events.emit('kill', { killer: k || v, victim: v, weapon: m.w || null, headshot: !!m.hs });
}

export function applySpawn(S, m) {
  const { ctx, reg } = S;
  const a = reg.get(m.id);
  if (!a || ![m.x, m.y, m.z, m.yaw].every((n) => typeof n === 'number' && isFinite(n))) return;
  a.spawn(m.x, m.y, m.z, m.yaw);
  a.protectTimer = +m.pr || 0;
  a.respawnTimer = 0;
  ctx.events.emit('spawn', { actor: a });
}

export function applyScore(S, s) {
  if (!s) return;
  for (const t of TEAMS) if (typeof s[t] === 'number') S.ctx.match.score[t] = s[t];
}

export function applyState(S, m) {
  applyScore(S, m.s);
  if (typeof m.tl === 'number' && isFinite(m.tl)) S.ctx.match.timeLeft = m.tl;
}

export function applyEnd(S, m) {
  const match = S.ctx.match;
  if (match.over) return;
  applyScore(S, m.s);
  applyTickets(match.conquest, m.tk);       // Eroberung: Endstand der Tickets bestimmt den Sieger auf dem Gast
  S.allowEnd = true;
  try { match.end(); } finally { S.allowEnd = false; }
}
