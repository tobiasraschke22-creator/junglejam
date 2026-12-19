// Havelheide named places as destruct props (Bauplan 19 E6 b): Bahnhof Havelfeld (station building, goods shed, water tower), the Kasernenruine
// (shot-up stone shells of two barracks, a guard house, a bunker, cover) and the airfield buildings (hangars, hardened shelters).
// Static parts (platform, tower, aprons, tracks) are drawn by hv-station.js / hv-airbase.js through the extras kit.
import { SITES, APRON } from './sites.js';
import { RAILS } from './roads.js';
import { nearestOn, lineLengths } from './geo.js';
import { afLocal, afWorld } from '../airfield.js';
import { AIRFIELDS } from './terrain.js';
import { house, barn, fits, facing, QUARTER } from './hv-place.js';

const RAIL_LINE = RAILS[0], RAIL_CUM = lineLengths(RAIL_LINE);
const wall = (x, z, len, rot, h) => ({ type: 'wall', x, z, rot, len, h, material: 'stone' });

/** Station geometry (E-W track through the pad): the rail point nearest the site, its heading and the unit normal towards the north. */
export function stationFrame() {
  const s = SITES.bahnhof, n = nearestOn(RAIL_LINE, RAIL_CUM, s.x, s.z), a = RAIL_LINE[n.i], b = RAIL_LINE[n.i + 1];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
  const nz = tz > 0 ? -1 : 1, side = { x: -tz * nz, z: tx * nz };                       // unit normal pointing to the north side
  return { x: n.x + tx * 10, z: n.z + tz * 10, tx, tz, nx: side.x, nz: side.z };            // centre 10 m east of the nearest rail point: the river bank lies west of it
}

function station(placed) {
  const F = stationFrame(), out = [], at = (u, v) => [F.x + F.tx * u + F.nx * v, F.z + F.tz * u + F.nz * v];
  const put = (cands, make) => {                                                         // first candidate (u, v along / north of the track) that fits
    for (const [u, v] of cands) {
      const [x, z] = at(u, v), p = make(x, z);
      if (fits(p, [...placed, ...out], { road: 3, flat: 1.5, gap: 3, flag: 5 })) { out.push(p); return; }
    }
  };
  put([[12, 19], [14, 19], [10, 21], [18, 21]], (x, z) => house(x, z, facing(x, z, F.x, F.z), 18, 9));      // station building facing the track
  put([[6, 30], [10, 36], [4, 36]], (x, z) => barn(x, z, facing(x, z, F.x, F.z), 16, 8));        // goods shed
  put([[22, 36], [18, 36], [14, 36], [10, 36]], (x, z) => ({ type: 'watertower', x, z, rot: 0, w: 8, d: 8 }));
  return out;
}

/** Kasernenruine around flag A: shot-up stone shells (top rows missing: `ruin` of destruct/b-wall.js), guard house, bunker, cover. */
function barracks(placed) {
  const S = SITES.kaserne, out = [];
  const shell = (cx, cz, w, d, h) => {                                                    // 4 walls with a 2.4 m door gap in each long side, uneven heights
    const hh = (i) => Math.max(1.2, h - ((i * 7) % 3) * 0.7);
    out.push(wall(cx - w / 4 - 0.6, cz - d / 2, w / 2 - 1.2, 0, hh(0)), wall(cx + w / 4 + 0.6, cz - d / 2, w / 2 - 1.2, 0, hh(1)));
    out.push(wall(cx - w / 4 - 0.6, cz + d / 2, w / 2 - 1.2, 0, hh(2)), wall(cx + w / 4 + 0.6, cz + d / 2, w / 2 - 1.2, 0, hh(3)));
    out.push(wall(cx - w / 2, cz, d, QUARTER, hh(4)), wall(cx + w / 2, cz, d, QUARTER, hh(5) - 0.4));
  };
  shell(S.x - 18, S.z - 14, 22, 10, 3.0);
  shell(S.x + 20, S.z - 18, 16, 9, 2.8);
  shell(S.x - 6, S.z + 24, 18, 8, 2.6);
  const all = [...placed, ...out];
  const g = house(S.x + 24, S.z + 18, facing(S.x + 24, S.z + 18, S.x, S.z), 12, 8);
  if (fits(g, all, { road: 3, gap: 3, flat: 1.4 })) out.push(g);
  out.push({ type: 'bunker', x: S.x - 30, z: S.z + 8, rot: QUARTER, w: 8, d: 5 });
  out.push({ type: 'crateStack', x: S.x + 4, z: S.z + 8, rot: 0.3 }, { type: 'crateStack', x: S.x - 5, z: S.z - 3, rot: -0.5 }, { type: 'crate', x: S.x + 9, z: S.z + 12, rot: 0.9 });
  return out;
}

/** Airfield buildings: team A (Kiefernwalde, ex-military) hardened shelters, team B (Rohrbach, agricultural) timber hangars; doors face the runway. */
function airfields() {
  const out = [];
  for (const a of APRON) {
    if (a.kind === 'tower') continue;
    const F = AIRFIELDS.find((f) => f.team === a.team), r = afWorld(F, afLocal(F, a.x, a.z).a, 0);   // the runway centre line abeam the building
    const rot = facing(a.x, a.z, r.x, r.z);
    out.push(a.team === 'A'
      ? { type: 'bunker', x: a.x, z: a.z, rot, w: 16, d: 9 }
      : barn(a.x, a.z, rot, 24, 10));
    out.push({ type: 'crateStack', x: a.x + (rot % Math.PI ? 0 : 12), z: a.z + (rot % Math.PI ? 12 : 0), rot: 0.4 });
  }
  return out;
}

export function buildPlaces(placed) {
  const out = [];
  out.push(...station([...placed]));
  out.push(...barracks([...placed, ...out]));
  out.push(...airfields());
  return out;
}
