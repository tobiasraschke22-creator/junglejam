// Ranks (Karriere): 20 ranks with own names, experience thresholds and the link to the unlock levels 1-8 (progress.js).
// Ranks 1-14 carry the old levels (LEVEL_RANK), so every old save keeps at least its level; ranks 15-20 are prestige only.
// Curve (v2): ranks 1-5 are wider than before (first round = 1-2 ranks), ranks 15-20 are closer together.
export const RANKS = [
  ['Rekrut', 0], ['Anwärter', 500], ['Späher', 1200], ['Fährtenleser', 2100], ['Buschläufer', 3200],
  ['Pirscher', 4500], ['Dschungeljäger', 5900], ['Kundschafter', 7400], ['Jaguarschütze', 9000], ['Veteran', 10800],
  ['Kobrajäger', 12800], ['Lianenläufer', 15100], ['Gruppenführer', 17700], ['Zugführer', 20700], ['Taktiker', 23900],
  ['Stoßtruppführer', 27300], ['Kommandant', 30900], ['Meisterjäger', 34700], ['Kriegsherr', 38700], ['Legende', 42900],
];
export const MAX_RANK = RANKS.length;
/** Rank needed for unlock level 1, 2, 3 ... (rank numbers unchanged since v1, so the levels do not move). */
export const LEVEL_RANK = [1, 2, 4, 6, 8, 10, 12, 14];

/** Thresholds of the first curve (v1). Saves with progress.v !== 2 are converted once (see migrateXp). */
export const RANK_XP_V1 = [0, 300, 700, 1200, 1800, 2500, 3400, 4500, 5800, 7300, 9000, 11000, 13500, 16500, 20000, 25000, 31000, 38000, 46000, 56000];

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

/**
 * Old experience (curve v1) -> new experience (curve v2) with the same rank and the same share inside it,
 * so no save loses its rank (and therefore its unlock level).
 */
export function migrateXp(oldXp) {
  const x = Math.max(0, Math.floor(oldXp));
  let r = 1;
  for (let i = 1; i < RANK_XP_V1.length; i++) if (x >= RANK_XP_V1[i]) r = i + 1;
  const from = RANK_XP_V1[r - 1], newFrom = rankXp(r);
  if (r >= MAX_RANK) return newFrom + (x - from);
  const span1 = RANK_XP_V1[r] - from, span2 = rankXp(r + 1) - newFrom;
  return newFrom + Math.floor(((x - from) / span1) * span2);
}
