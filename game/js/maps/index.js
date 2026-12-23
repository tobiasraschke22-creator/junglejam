// Map registry: every map lives in its own folder (maps/<id>/) and exports one definition for applyMap().
// The jungle is the default and is loaded with the game; other maps load on demand.
import { JUNGLE } from './jungle/index.js';

const LOADERS = {
  jungle: async () => JUNGLE,
  'jungle-falls': async () => (await import('./jungle-falls/index.js')).JUNGLE_FALLS,
  'jungle-village': async () => (await import('./jungle-village/index.js')).JUNGLE_VILLAGE,
  'jungle-swamp': async () => (await import('./jungle-swamp/index.js')).JUNGLE_SWAMP,
  'jungle-caves': async () => (await import('./jungle-caves/index.js')).JUNGLE_CAVES,
  'kiefernbruch-herbst': async () => (await import('./kiefernbruch/index.js')).HERBST,
  eisenwald: async () => (await import('./eisenwald/index.js')).EISENWALD,
  kiefernbruch: async () => (await import('./kiefernbruch/index.js')).KIEFERNBRUCH,
  quick: async () => (await import('./quick/index.js')).QUICK,
  insel: async () => (await import('./insel/index.js')).INSEL,
  uebung: async () => (await import('./uebung/index.js')).UEBUNG,   // Übungsgelände: immer Sandkasten
  gebirge: async () => (await import('./gebirge/index.js')).GEBIRGE,
  'frontline-nord': async () => (await import('./frontline-nord/index.js')).FRONTLINE_NORD,   // only via ?map= (not in the menu list yet)
  bigtest: async () => (await import('./bigtest/index.js')).BIGTEST,   // Testkarte 3 km (Bauplan 19 E3), only via ?test=1&bigtest=1&map=bigtest
  havelheide: async () => (await import('./havelheide/index.js')).HAVELHEIDE,   // Großschlacht-Karte 3 km (Bauplan 19 E5), Frontlinie
  'havelheide-winter': async () => (await import('./havelheide-winter/index.js')).HAVELHEIDE_WINTER,
  berlin: async () => (await import('./berlin/layout.js')).BERLIN,
  'berlin-hof': async () => (await import('./berlin-hof/layout.js')).BERLIN_HOF,
  'berlin-park': async () => (await import('./berlin-park/layout.js')).BERLIN_PARK,
  'berlin-site': async () => (await import('./berlin-site/layout.js')).BERLIN_SITE,
  'berlin-winter': async () => (await import('./berlin-winter/layout.js')).BERLIN_WINTER,
  'berlin-spree': async () => (await import('./berlin-spree/layout.js')).BERLIN_SPREE,
  'urban-industrie': async () => (await import('./urban-industrie/layout.js')).URBAN_INDUSTRIE,
  'urban-neon': async () => (await import('./urban-neon/index.js')).URBAN_NEON,
  'urban-altstadt': async () => (await import('./urban-altstadt/layout.js')).URBAN_ALTSTADT,
};

/** Map definition for a settings.map value (unknown ids fall back to the jungle). */
export async function loadMap(id) {
  try {
    return await (LOADERS[id] || LOADERS.jungle)();
  } catch (e) {
    console.warn(`[maps] Karte "${id}" konnte nicht geladen werden, Rückfall auf Dschungel`, e);
    return JUNGLE;
  }
}
