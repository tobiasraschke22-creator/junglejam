// Jungle map definition for applyMap() (maps/active.js): layout data + terrain height.
import { JUNGLE_LAYOUT } from './layout.js';
import { jungleHeight } from './terrain.js';

export const JUNGLE = { ...JUNGLE_LAYOUT, height: jungleHeight };
