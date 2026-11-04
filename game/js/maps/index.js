// Map registry: every map lives in its own folder (maps/<id>/) and exports one definition for applyMap().
// The jungle is the default and is loaded with the game; other maps load on demand.
import { JUNGLE } from './jungle/index.js';

const LOADERS = {
  jungle: async () => JUNGLE,
  berlin: async () => (await import('./berlin/layout.js')).BERLIN,
};

/** Map definition for a settings.map value (unknown ids fall back to the jungle). */
export function loadMap(id) {
  return (LOADERS[id] || LOADERS.jungle)();
}
