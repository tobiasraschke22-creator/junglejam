// Graphics tiers for modules that scale with quality. ctx.quality.lvl: 0 Niedrig, 1 Mittel, 2 Hoch, 3 Ultra.
// Ultra runs under quality.key === 'high', so old `key === 'high'` checks hold for Hoch and Ultra alike.
export const fromMedium = (q) => (q?.lvl ?? 0) >= 1;   // Mittel, Hoch, Ultra
export const fromHigh = (q) => (q?.lvl ?? 0) >= 2;     // Hoch, Ultra
export const isUltra = (q) => !!q?.ultra;               // Ultra only
