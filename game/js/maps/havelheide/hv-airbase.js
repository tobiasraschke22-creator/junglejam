// Havelheide airfield statics (Bauplan 19 E6 b): per field a control tower (concrete shaft, glazed cabin, antenna; solid) and concrete aprons
// in front of the hangars with a taxiway strip to the runway (visual slabs). The hangars themselves are destruct props (hv-places.js).
import { APRON } from './sites.js';
import { AIRFIELDS } from './terrain.js';
import { afWorld, afLocal } from '../airfield.js';
import { frame, CONCRETE, STEEL, DARK } from './hv-kit.js';
import { facing } from './hv-place.js';

const SLAB = [0.62, 0.62, 0.6], GLASS = [0.34, 0.5, 0.6];

export function buildAirbase(k) {
  for (const a of APRON) {
    const F = AIRFIELDS.find((f) => f.team === a.team), P = {}, run = afWorld(F, afLocal(F, a.x, a.z).a, 0);
    const rot = facing(a.x, a.z, run.x, run.z);
    if (a.kind === 'tower') {
      const f = frame(k, { x: a.x, z: a.z, rot }, { hx: 4, hz: 4 });
      f.box('stone', 0, -0.5, 0, 2.2, 5.0 + 0.25, 2.2, { tint: CONCRETE });                          // shaft to 9.5 m
      f.box('stone', 0, 9.5, 0, 4.2, 1.2, 4.2, { tint: GLASS, noCol: true });                       // glazed cabin
      f.box('stone', 0, 11.8, 0, 4.8, 0.2, 4.8, { tint: CONCRETE });                                // roof slab
      f.cyl('stone', 1.5, 12, 1.5, 17, 0.08, { sides: 5, tint: STEEL, noCol: true });               // antenna
      f.box('stone', 0, 0, 2.3, 0.9, 1.1, 0.06, { tint: DARK, noCol: true });                       // door
      k.keep(a.x, a.z, 6);
      continue;
    }
    const y = k.h(a.x, a.z);
    afWorld(F, a.a, a.b, P);
    k.box('stone', a.x, y + 0.03, a.z, 17, 0.03, 15, F.yaw, { tint: SLAB, noCol: true });   // apron in front of the hangar (pad is flat)
    for (let b = a.b - 14; b > 15; b -= 6) {                                                            // taxiway to the runway edge
      const c = afWorld(F, a.a, b), n0 = afWorld(F, a.a, b - 3, {}), n1 = afWorld(F, a.a, b + 3, {});
      P.x = c.x; P.z = c.z;
      const hh = Math.max(k.h(c.x, c.z), k.h(n0.x, n0.z), k.h(n1.x, n1.z));
      k.box('stone', P.x, hh + 0.03, P.z, 3.2, 0.03, 5, F.yaw, { tint: SLAB, noCol: true });
    }
  }
}
