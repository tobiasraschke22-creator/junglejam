import { isBattleMap, battleSize } from '../gameplay/battle-rules.js';
export const profiles = {
  speed: {pixels:1024000, target:60, benchFps:48, downFps:42, softFps:52, upFps:58, upDip:54},
  balanced: {pixels:1600000, target:45, benchFps:39, downFps:34, softFps:41, upFps:49, upDip:43},
  detail: {pixels:2304000, target:30, benchFps:28, downFps:25, softFps:29, upFps:38, upDip:33},
};
export function profileKey() {
  try { const k=localStorage.getItem('js-tablet-profile'); if (Object.hasOwn(profiles,k)) return k; } catch {}
  return 'balanced';
}
export const tabletProfile = () => window.AndroidBridge ? profiles[profileKey()] : null;

/** Großschlacht (Karte mit `battle`, Frontlinie, mehr als 32 je Seite = über 64 Akteure; Bauplan 19 E13): die Budgets aus 19.4 gelten ab Niedrig. */
export const bigBattle = (s) => !!s && s.mode === 'frontlinie' && isBattleMap(s.map) && battleSize(s.teamSize) > 32;
/** Tablet in der Großschlacht: weniger Pixel (Füllrate + Bot-Schatten), Rest wie das gewählte Profil. */
export const battleTablet = (m) => m && { ...m, pixels: Math.round(m.pixels * 0.7) };
