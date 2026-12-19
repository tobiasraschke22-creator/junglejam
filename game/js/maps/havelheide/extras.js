// Havelheide structures built into the world (world/index.js, before the vegetation), E5: the runways of both airfields (grey slab, edge lines,
// dashed centre line, threshold bars, visual only: the terrain carries) and the extra water (lakes, canal, pit lake, creek). E6 b adds the
// bridges, railway + station, churches, airfield tower + aprons, power line, wind park, Foerderbruecke and the lock (hv-*.js); the houses
// are destruct props (buildings.js). Hinged parts for the map events: groups bridge-fall, windrad-fall, conveyor-fall, lock-gates.
import { ExtraKit } from '../../world/extras-kit.js';
import { afWorld } from '../airfield.js';
import { AIRFIELDS } from './terrain.js';
import { buildHavelWater } from './water-mesh.js';
import { buildBridges } from './hv-bridges.js';
import { buildRails } from './hv-rails.js';
import { buildStation } from './hv-station.js';
import { buildChurches } from './hv-church.js';
import { buildAirbase } from './hv-airbase.js';
import { buildPower } from './hv-power.js';
import { buildWind } from './hv-wind.js';
import { buildConveyor } from './hv-conveyor.js';
import { buildLock } from './hv-lock.js';

function runways(k) {
  const P = {};
  const bar = (F, a, b, hx, hz, y, tint) => { afWorld(F, a, b, P); k.box('stone', P.x, F.height + y, P.z, hx, 0.02, hz, F.yaw, { tint, noCol: true }); };
  for (const F of AIRFIELDS) {
    bar(F, 0, 0, F.width / 2, F.len / 2, 0.03, [0.3, 0.3, 0.32]);
    for (const s of [-1, 1]) bar(F, 0, s * (F.width / 2 - 0.9), 0.14, F.len / 2 - 2, 0.06, [0.9, 0.9, 0.86]);
    for (let a = -F.len / 2 + 14; a < F.len / 2 - 8; a += 18) bar(F, a, 0, 0.28, 4, 0.06, [0.92, 0.92, 0.88]);
    for (const e of [-1, 1]) for (let b = -9; b <= 9; b += 3) bar(F, e * (F.len / 2 - 5), b, 0.45, 2.6, 0.06, [0.92, 0.92, 0.88]);
    for (let a = -F.len / 2; a <= F.len / 2; a += 40) { afWorld(F, a, 0, P); k.keep(P.x, P.z, 24); }
  }
}

export function buildExtras(ctx, mats) {
  const k = new ExtraKit(ctx, mats);
  runways(k);
  let extra = buildBridges(ctx, mats, k);
  buildRails(k); buildStation(k); buildChurches(k); buildAirbase(k); buildPower(k);
  extra += buildWind(ctx, k) + buildConveyor(ctx, mats, k) + buildLock(ctx, mats, k);
  const river = ctx.scene.getObjectByName('water');
  if (river) buildHavelWater(ctx, river.material);
  const fin = k.finish();
  fin.tris += extra;
  return fin;
}
