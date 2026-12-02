// Altstadt prop dispatcher (Karte urban-altstadt): destruct/index.js calls buildOriental() for every prop type it does not know.
// Returns true when the type belongs to this map family.
import { buildOrHouse } from './b-or-house.js';
import { buildOrBlock } from './b-or-block.js';
import { buildFountain, buildArcade, buildMinaret, buildGate, buildGardenWall, buildWell } from './b-or-court.js';
import { buildStall, buildCarpet, buildCart, buildCans, buildCable } from './b-or-bazaar.js';

const TABLE = {
  orhouse: buildOrHouse, orblock: buildOrBlock, orfountain: buildFountain, orarcade: buildArcade, orminaret: buildMinaret,
  orgate: buildGate, orwall: buildGardenWall, orwell: buildWell, orstall: buildStall, orcarpet: buildCarpet, orcart: buildCart,
  orcans: buildCans, orcable: buildCable,
};

export function buildOriental(S, p, rnd) {
  const f = TABLE[p.type];
  if (!f) return false;
  f(S, p, rnd);
  return true;
}
