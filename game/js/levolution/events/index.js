// Registry of the per-map levolution events. Map id -> event module (loaded only for the chosen map, so other maps pay nothing).
// Berlin (the Fernsehturm, js/levolution/index.js) is its own event; berlin-winter has the tower AND an avalanche.
// Gebirge (mountain dam) is registered by js/levolution/dam/ in a later step.
import { createRunner } from './runner.js';

const LOADERS = {
  jungle: () => import('./jungle.js'),
  'jungle-falls': () => import('./jungle-falls.js'),
  'jungle-village': () => import('./jungle-village.js'),
  'jungle-swamp': () => import('./jungle-swamp.js'),
  'jungle-caves': () => import('./jungle-caves.js'),
  insel: () => import('./insel.js'),
  quick: () => import('./quick.js'),
  'berlin-hof': () => import('./berlin-hof.js'),
  'berlin-park': () => import('./berlin-park.js'),
  'berlin-site': () => import('./berlin-site.js'),
  'berlin-winter': () => import('./berlin-winter.js'),
  'berlin-spree': () => import('./berlin-spree.js'),
  'urban-altstadt': () => import('./urban-altstadt.js'),
  'urban-industrie': () => import('./urban-industrie.js'),
  'urban-neon': () => import('./urban-neon.js'),
  'frontline-nord': () => import('./frontline-nord.js'),
  havelheide: () => import('./havelheide.js'), 'havelheide-winter': () => import('./havelheide.js'),
};

/** ctx.levoEvent for the given map id (null when the map has no registered event). */
export async function createMapEvent(ctx, mapId) {
  const load = LOADERS[mapId];
  if (!load) return null;
  return createRunner(ctx, mapId, await load());
}

export const EVENT_MAPS = Object.keys(LOADERS);
