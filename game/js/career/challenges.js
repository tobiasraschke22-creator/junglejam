// Daily challenges: 3 per day out of a pool of 25 (seeded by the local date, so every start of the day shows the same ones).
// Progress counts the career stats (see index.js bump / peak). `max` = highest value counts (kill streak), else it adds up.
import { mulberry32 } from '../core/noise.js';
import { career, saveCareer } from './store.js';

export const POOL = [
  { id: 'k10', stat: 'kills', n: 10, xp: 200, text: '10 Abschüsse' },
  { id: 'k25', stat: 'kills', n: 25, xp: 400, text: '25 Abschüsse' },
  { id: 'h5', stat: 'headshots', n: 5, xp: 200, text: '5 Kopfschüsse' },
  { id: 'h12', stat: 'headshots', n: 12, xp: 400, text: '12 Kopfschüsse' },
  { id: 'v1', stat: 'vehicles', n: 1, xp: 300, text: 'Ein Fahrzeug zerstören' },
  { id: 'v3', stat: 'vehicles', n: 3, xp: 550, text: '3 Fahrzeuge zerstören' },
  { id: 'f2', stat: 'flags', n: 2, xp: 300, text: '2 Flaggen einnehmen' },
  { id: 'f5', stat: 'flags', n: 5, xp: 500, text: '5 Flaggen einnehmen' },
  { id: 'b1', stat: 'buildings', n: 1, xp: 200, text: 'Ein Gebäude zerstören' },
  { id: 'b3', stat: 'buildings', n: 3, xp: 400, text: '3 Gebäude zerstören' },
  { id: 'r2', stat: 'revives', n: 2, xp: 300, text: '2 Kameraden wiederbeleben' },
  { id: 's3', stat: 'bestStreak', max: true, n: 3, xp: 200, text: 'Serie von 3 Abschüssen ohne Tod' },
  { id: 's5', stat: 'bestStreak', max: true, n: 5, xp: 400, text: 'Serie von 5 Abschüssen ohne Tod' },
  { id: 'w1', stat: 'wins', n: 1, xp: 300, text: 'Eine Runde gewinnen' },
  { id: 'w3', stat: 'wins', n: 3, xp: 550, text: '3 Runden gewinnen' },
  { id: 'm2', stat: 'matches', n: 2, xp: 150, text: '2 Runden zu Ende spielen' },
  { id: 'me2', stat: 'melee', n: 2, xp: 300, text: '2 Abschüsse mit dem Messer' },
  { id: 'ex5', stat: 'explosive', n: 5, xp: 300, text: '5 Abschüsse mit Sprengstoff' },
  { id: 'ls3', stat: 'longshot', n: 3, xp: 300, text: '3 Abschüsse aus über 80 m' },
  { id: 'sd4', stat: 'sidearm', n: 4, xp: 250, text: '4 Abschüsse mit der Pistole oder dem Revolver' },
  { id: 'dr3', stat: 'driven', n: 3, xp: 300, text: '3 Abschüsse aus einem Fahrzeug' },
  { id: 'dm1', stat: 'damage', n: 1500, xp: 300, text: '1500 Schaden an Gegnern verursachen' },
  { id: 'pr5', stat: 'precision', n: 5, xp: 300, text: '5 Abschüsse mit einem Präzisionsgewehr' },
  { id: 'hk3', stat: 'headKills', n: 3, xp: 300, text: '3 Abschüsse mit einem Kopfschuss' },
  { id: 'kd1', stat: 'positiveKd', n: 1, xp: 250, text: 'Eine Runde mit mehr Abschüssen als Toden beenden' },
];
const BY_ID = Object.fromEntries(POOL.map((c) => [c.id, c]));
export const challengeDef = (id) => BY_ID[id];

export function dateKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Three different challenges (different stats) for a date key. */
export function pickDaily(key) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  const rnd = mulberry32(h >>> 0), pool = POOL.slice(), out = [], stats = new Set();
  while (out.length < 3 && pool.length) {
    const c = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    if (stats.has(c.stat)) continue;
    stats.add(c.stat); out.push(c.id);
  }
  return out;
}

/** Today's state { date, ids, prog, done }; a new day starts fresh. */
export function today() {
  const d = career().daily, key = dateKey();
  if (d.date !== key || d.ids.length !== 3 || d.ids.some((id) => !BY_ID[id])) {
    d.date = key; d.ids = pickDaily(key); d.prog = {}; d.done = {};
    saveCareer();
  }
  return d;
}

/**
 * Count `value` for a stat (add up, or maximum for `max` challenges). hooks: { progress(def, n), done(def) }.
 * Returns the challenge definitions that just got completed.
 */
export function countChallenge(stat, value, hooks) {
  const d = today(), finished = [];
  for (const id of d.ids) {
    const def = BY_ID[id];
    if (def.stat !== stat || d.done[id]) continue;
    const before = d.prog[id] || 0;
    d.prog[id] = Math.min(def.n, def.max ? Math.max(before, value) : before + value);
    if (d.prog[id] === before) continue;
    saveCareer();
    if (d.prog[id] >= def.n) { d.done[id] = true; finished.push(def); hooks.done(def); } else hooks.progress(def, d.prog[id]);
  }
  return finished;
}
