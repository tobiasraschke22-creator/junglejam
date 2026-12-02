// Procedural SVG: rank insignia (shield with chevrons, 4 colour tiers x 5 chevrons = 20 ranks) and badge medals (hexagon + glyph).
// Pure strings, no assets. Colours come from the tier tables below.
const TIER = [['#c98b52', '#5b3a1c'], ['#dfe6ec', '#68737d'], ['#ffd873', '#8a5d0c'], ['#ffa24a', '#8c3208']];   // bronze, silver, gold, flame
const SHIELD = 'M24 2 L44 9 V28 C44 42 34 51 24 54 C14 51 4 42 4 28 V9 Z';

/** Rank insignia for rank 1..20 (CSS size via `px` width). */
export function rankBadge(rank, px = 40) {
  const r = Math.max(1, Math.min(20, rank)), [hi, lo] = TIER[Math.min(3, Math.floor((r - 1) / 5))], pips = ((r - 1) % 5) + 1;
  let chev = '';
  for (let i = 0; i < pips; i++) { const y = 41 - i * 6.4; chev += `<path d="M14 ${y} L24 ${y - 6.5} L34 ${y}" fill="none" stroke="${hi}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`; }
  const star = r === 20 ? `<path d="M24 12 l2.6 5.4 5.9.8 -4.3 4.1 1 5.8 -5.2-2.8 -5.2 2.8 1-5.8 -4.3-4.1 5.9-.8z" fill="${hi}"/>` : '';
  return `<svg class="rank-badge" width="${px}" height="${Math.round(px * 56 / 48)}" viewBox="0 0 48 56" aria-hidden="true"><path d="${SHIELD}" fill="${lo}" stroke="${hi}" stroke-width="2.4" stroke-linejoin="round"/>${chev}${star}</svg>`;
}

// glyphs on a 24x24 grid, drawn with stroke "currentColor"-like colour passed in
const GLYPH = {
  target: (c) => `<circle cx="12" cy="12" r="6.5" fill="none" stroke="${c}" stroke-width="1.8"/><circle cx="12" cy="12" r="1.6" fill="${c}"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/>`,
  head: (c) => `<circle cx="12" cy="11" r="6" fill="none" stroke="${c}" stroke-width="1.8"/><path d="M12 3v3M12 16v5M5 11H2M22 11h-3" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="11" r="1.5" fill="${c}"/>`,
  tank: (c) => `<rect x="4" y="12" width="16" height="6" rx="2.5" fill="${c}"/><rect x="8" y="8" width="8" height="4" fill="${c}"/><path d="M16 9.5h6" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`,
  house: (c) => `<path d="M3.5 11.5L12 4l8.5 7.5M6 10v9h12v-9" fill="none" stroke="${c}" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"/><path d="M9 19v-5h6v5" fill="${c}"/>`,
  flag: (c) => `<path d="M6 21V4" stroke="${c}" stroke-width="2" stroke-linecap="round"/><path d="M6 5h12l-3 4 3 4H6z" fill="${c}"/>`,
  cross: (c) => `<path d="M9.5 3.5h5v6h6v5h-6v6h-5v-6h-6v-5h6z" fill="${c}"/>`,
  cup: (c) => `<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 20h8" fill="none" stroke="${c}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
  star: (c) => `<path d="M12 3.5l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.8l6-.8z" fill="${c}"/>`,
  flame: (c) => `<path d="M12 2.5c1 4 5.5 6 5.5 11a5.5 5.5 0 0 1-11 0c0-2 1-3.5 2-4.5 0 2 1 2.5 1.8 2.5C10 8.5 10.5 5 12 2.5z" fill="${c}"/>`,
  blade: (c) => `<path d="M19 3L9 13l2 2L21 5zM8 14l-3 3 2 2 3-3M4 20l2-2" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  calendar: (c) => `<rect x="4" y="5.5" width="16" height="14" rx="2" fill="none" stroke="${c}" stroke-width="1.9"/><path d="M4 10h16M8 3.5v4M16 3.5v4" stroke="${c}" stroke-width="1.9" stroke-linecap="round"/><path d="M9 15l2 2 4-4" fill="none" stroke="${c}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
};

/** Medal for a badge: hexagon in the tier colour with the glyph; `locked` = grey. */
export function medalIcon(glyph, tier, locked = false, px = 44) {
  const [hi, lo] = locked ? ['#6c766a', '#232b22'] : TIER[Math.max(0, Math.min(3, tier))];
  const g = (GLYPH[glyph] || GLYPH.star)(locked ? '#8a9486' : '#fff7e3');
  return `<svg class="medal" width="${px}" height="${px}" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 2.5l18.5 10.7v21.6L24 45.5 5.5 34.8V13.2z" fill="${lo}" stroke="${hi}" stroke-width="2.4" stroke-linejoin="round"/><g transform="translate(12 12)">${g}</g></svg>`;
}
