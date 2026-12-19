// Havelheide Bahnhof Havelfeld statics (Bauplan 19 E6 b): platform with canopy, signal posts, two standing goods wagons on a siding. The
// station building, goods shed and water tower are destruct props (hv-places.js). Everything beside the E-W main track at the site.
import { stationFrame } from './hv-places.js';
import { frame, STONE, STEEL, DARK, RED } from './hv-kit.js';

export function buildStation(k) {
  const F = stationFrame(), yaw = Math.atan2(-F.tz, F.tx) * 1;                          // local x along the track (world dir (tx, tz))
  const at = (u, v) => ({ x: F.x + F.tx * u + F.nx * v, z: F.z + F.tz * u + F.nz * v, rot: yaw });
  const P = frame(k, at(0, 8.5), { hx: 32, hz: 3 });
  P.box('stone', 0, -0.4, 0, 30, 0.45 + 0.2, 2.2, { tint: STONE });                      // platform, top 0.45 m (walkable)
  for (let i = -3; i <= 3; i++) P.cyl('wood', i * 8, 0, 1.4, 3.6, 0.14, { sides: 6 });  // canopy posts
  P.box('wood', 0, 3.6, 0.6, 26, 0.12, 2.6, { tint: [0.55, 0.4, 0.3] });                   // canopy roof
  for (const s of [-1, 1]) P.box('stone', s * 29, 0.45, -1.8, 0.2, 0.6, 0.2, { tint: DARK, noCol: true });   // platform lamps
  const sig = frame(k, at(-46, 4.2), { hx: 1, hz: 1 });                                    // signal post
  sig.cyl('stone', 0, 0, 0, 5.5, 0.14, { sides: 6, tint: STEEL }); sig.box('stone', 0, 4.6, 0, 0.3, 0.45, 0.12, { tint: DARK, noCol: true });
  const wg = frame(k, at(-24, -9.5), { hx: 14, hz: 2 });                                    // siding with two wagons (3 m gap between them)
  for (const u of [-8, 8]) { wg.box('stone', u, 0.6, 0, 6.2, 1.5, 1.45, { tint: RED }); wg.box('stone', u, 2.1, 0, 6.4, 0.12, 1.55, { tint: DARK, noCol: true }); }
  wg.box('stone', 0, 0.55, 0, 17, 0.05, 0.9, { tint: DARK, noCol: true });
  k.keep(F.x, F.z, 24);
}
