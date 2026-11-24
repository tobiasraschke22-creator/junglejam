// Quality helpers for the world. 'Ultra' runs under key 'high' with the extra fields lvl (0 low .. 3 ultra) and ultra (bool) from config.js.
export const isHigh = (q) => (q.lvl ?? (q.key === 'high' ? 2 : q.key === 'medium' ? 1 : 0)) >= 2;
export const isUltra = (q) => !!q.ultra || (q.lvl ?? 0) >= 3;
export const isRich = (q) => q.key !== 'low';   // medium and up: the graphics upgrade (Bauplan 18 E2) lives here; low stays as it was
