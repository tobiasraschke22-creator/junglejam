// Permanent badges (milestones). Earned once from the lifetime totals (store.js) or the rank; each one pays experience.
import { career, saveCareer } from './store.js';
import { MAX_RANK } from './ranks.js';

export const BADGE_XP = 250;
// stat = key of career().totals ('rank' = current rank); n = value needed; glyph = icon shape (icons.js); tier = colour 0..3
export const BADGES = [
  { id: 'first', name: 'Erstes Blut', stat: 'kills', n: 1, glyph: 'target', tier: 0 },
  { id: 'k100', name: 'Hundertschaft', stat: 'kills', n: 100, glyph: 'target', tier: 1 },
  { id: 'k500', name: 'Dschungeljäger', stat: 'kills', n: 500, glyph: 'target', tier: 2 },
  { id: 'k2000', name: 'Vernichter', stat: 'kills', n: 2000, glyph: 'target', tier: 3 },
  { id: 'h50', name: 'Scharfschütze', stat: 'headshots', n: 50, glyph: 'head', tier: 1 },
  { id: 'h250', name: 'Kopfjäger', stat: 'headshots', n: 250, glyph: 'head', tier: 3 },
  { id: 'v10', name: 'Panzerknacker', stat: 'vehicles', n: 10, glyph: 'tank', tier: 2 },
  { id: 'b25', name: 'Abrissbirne', stat: 'buildings', n: 25, glyph: 'house', tier: 2 },
  { id: 'f25', name: 'Eroberer', stat: 'flags', n: 25, glyph: 'flag', tier: 2 },
  { id: 'r25', name: 'Lebensretter', stat: 'revives', n: 25, glyph: 'cross', tier: 2 },
  { id: 'w10', name: 'Siegertyp', stat: 'wins', n: 10, glyph: 'cup', tier: 1 },
  { id: 'w50', name: 'Champion', stat: 'wins', n: 50, glyph: 'cup', tier: 3 },
  { id: 'm25', name: 'Stammgast', stat: 'matches', n: 25, glyph: 'star', tier: 1 },
  { id: 's10', name: 'Unaufhaltsam', stat: 'bestStreak', n: 10, glyph: 'flame', tier: 3 },
  { id: 'me25', name: 'Klingenmeister', stat: 'melee', n: 25, glyph: 'blade', tier: 2 },
  { id: 'd10', name: 'Pflichtbewusst', stat: 'daily', n: 10, glyph: 'calendar', tier: 1 },
  { id: 'rk10', name: 'Veteran', stat: 'rank', n: 10, glyph: 'star', tier: 2 },
  { id: 'rk20', name: 'Legende', stat: 'rank', n: MAX_RANK, glyph: 'star', tier: 3 },
];

/** Current value of a badge's stat. */
export const badgeValue = (b, rank) => (b.stat === 'rank' ? rank : career().totals[b.stat] || 0);
export const hasBadge = (id) => !!career().badges[id];

/** Earn every badge whose value is reached; calls hooks.earned(badge) for each new one. */
export function checkBadges(rank, hooks) {
  const have = career().badges;
  for (const b of BADGES) {
    if (have[b.id] || badgeValue(b, rank) < b.n) continue;
    have[b.id] = new Date().toISOString().slice(0, 10);
    saveCareer();
    hooks.earned(b);
  }
}
