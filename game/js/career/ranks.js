// Ranks (Karriere): 20 ranks with own names, experience thresholds and the link to the unlock levels 1-8 (progress.js).
// Ranks 1-14 carry the old levels (LEVEL_RANK), so every old save keeps at least its level; ranks 15-20 are prestige only.
export const RANKS = [
  ['Rekrut', 0], ['Anwärter', 300], ['Späher', 700], ['Fährtenleser', 1200], ['Buschläufer', 1800],
  ['Pirscher', 2500], ['Dschungeljäger', 3400], ['Kundschafter', 4500], ['Jaguarschütze', 5800], ['Veteran', 7300],
  ['Kobrajäger', 9000], ['Lianenläufer', 11000], ['Gruppenführer', 13500], ['Zugführer', 16500], ['Taktiker', 20000],
  ['Stoßtruppführer', 25000], ['Kommandant', 31000], ['Meisterjäger', 38000], ['Kriegsherr', 46000], ['Legende', 56000],
];
export const MAX_RANK = RANKS.length;
/** Rank needed for unlock level 1, 2, 3 ... (old kill thresholds 0/5/15/30/50/80/120/170 x 100 XP are never below these). */
export const LEVEL_RANK = [1, 2, 4, 6, 8, 10, 12, 14];

export const rankName = (rank) => RANKS[Math.max(1, Math.min(MAX_RANK, rank)) - 1][0];
export const rankXp = (rank) => RANKS[Math.max(1, Math.min(MAX_RANK, rank)) - 1][1];

/** Rank (1..20) for an amount of experience. */
export function rankOf(xp) {
  let r = 1;
  for (let i = 1; i < MAX_RANK; i++) if (xp >= RANKS[i][1]) r = i + 1;
  return r;
}

/** { rank, name, xp, from, to (null at max rank), frac 0..1 inside the current rank }. */
export function rankInfo(xp) {
  const rank = rankOf(xp), from = rankXp(rank), to = rank >= MAX_RANK ? null : rankXp(rank + 1);
  return { rank, name: rankName(rank), xp, from, to, frac: to == null ? 1 : Math.max(0, Math.min(1, (xp - from) / (to - from))) };
}

/** Unlock level 1..8 that belongs to a rank. */
export function levelOfRank(rank) {
  let l = 1;
  for (let i = 1; i < LEVEL_RANK.length; i++) if (rank >= LEVEL_RANK[i]) l = i + 1;
  return l;
}
