// Frontlinie Nord small props (E4), geometry: builds the items of yard-data.js into the ExtraKit (stone / wood boxes and cylinders, no
// colliders, merged into the two existing extras meshes = 0 extra draw calls): barrels, crates, bins, tyre stacks, round bales, wood
// piles, mailboxes, laundry-rack posts, street lamps and flagpoles. The cloth (laundry, flags, pennants) is baked by veg-detail.js.
import { hAt } from './detail-geo.js';
import { ITEMS, LAUNDRY, LAMPS, FLAGPOLES } from './yard-data.js';

const NC = { noCol: true };
const DARK = [0.16, 0.17, 0.2], CRATE = [1.0, 0.8, 0.55], STRAW = [1.9, 1.55, 0.6], LOG = [0.72, 0.5, 0.34];

const ITEM = {
  barrel: (k, i, y) => {
    k.cyl('stone', i.x, y, i.z, y + 0.9, 0.33, { ...NC, sides: 8, tint: i.c, urep: 1, vrep: 1 });
    k.cyl('stone', i.x, y + 0.45, i.z, y + 0.5, 0.345, { ...NC, sides: 8, tint: [i.c[0] * 0.6, i.c[1] * 0.6, i.c[2] * 0.6], urep: 1, vrep: 0.2 });   // hoop
  },
  crate: (k, i, y) => {
    for (let n = 0; n < (i.n || 2); n++) {
      const dx = n === 2 ? 0.15 : n * 0.55, dy = n === 2 ? 0.5 : 0, s = 0.26 + (n % 2) * 0.03;
      k.box('wood', i.x + dx, y + s + dy, i.z, s, s, s, i.rot + n * 0.3, { ...NC, tint: CRATE, uvScale: 0.8 });
    }
  },
  bin: (k, i, y) => {
    k.cyl('stone', i.x, y, i.z, y + 0.95, 0.3, { ...NC, sides: 8, tint: i.c, urep: 1, vrep: 1 });
    k.cyl('stone', i.x, y + 0.95, i.z, y + 1.03, 0.33, { ...NC, sides: 8, tint: DARK, urep: 1, vrep: 0.2 });
  },
  tyres: (k, i, y) => {
    for (let n = 0; n < (i.n || 2); n++) k.cyl('stone', i.x, y + n * 0.23, i.z, y + n * 0.23 + 0.22, 0.5 - n * 0.02, { ...NC, sides: 10, tint: [0.17, 0.17, 0.19], urep: 2, vrep: 0.3 });
  },
  bale: (k, i, y) => k.cyl('stone', i.x, y, i.z, y + 1.2, 0.75, { ...NC, sides: 10, tint: STRAW, urep: 2, vrep: 1 }),
  pile: (k, i, y) => {
    k.box('wood', i.x, y + 0.3, i.z, 1.0, 0.3, 0.5, i.rot, { ...NC, tint: LOG, uvScale: 0.9 });
    k.box('wood', i.x, y + 0.75, i.z, 0.9, 0.18, 0.4, i.rot, { ...NC, tint: [LOG[0] * 1.1, LOG[1] * 1.1, LOG[2] * 1.1], uvScale: 0.9 });
  },
  mailbox: (k, i, y) => {
    k.cyl('wood', i.x, y - 0.2, i.z, y + 1.0, 0.045, { ...NC, sides: 4, tint: [0.7, 0.62, 0.52], urep: 1, vrep: 1 });
    k.box('stone', i.x, y + 1.12, i.z, 0.15, 0.1, 0.1, i.rot, { ...NC, tint: [2.4, 1.9, 0.3], uvScale: 3 });
  },
};

function lamp(k, l) {
  const y = hAt(l.x, l.z);
  k.cyl('stone', l.x, y - 0.2, l.z, y + 4.6, 0.07, { ...NC, sides: 6, tint: DARK, urep: 1, vrep: 3 });
  const yaw = Math.atan2(-l.dz, l.dx);
  k.box('stone', l.x + l.dx * 0.55, y + 4.55, l.z + l.dz * 0.55, 0.55, 0.05, 0.05, yaw, { ...NC, tint: DARK, uvScale: 3 });
  k.box('stone', l.x + l.dx * 1.1, y + 4.42, l.z + l.dz * 1.1, 0.22, 0.12, 0.16, yaw, { ...NC, tint: [2.4, 2.2, 1.6], uvScale: 3 });
  k.keep(l.x, l.z, 1.2);
}

/** Builds clutter, lamps, flagpoles and laundry-rack posts into the ExtraKit k; returns the number of items. */
export function buildClutter(k, low) {
  let n = 0;
  for (const i of ITEMS) {
    if (low && (i.kind === 'crate' || i.kind === 'mailbox') && (n & 1)) continue;                           // Niedrig: fewer tiny props
    ITEM[i.kind](k, i, hAt(i.x, i.z) - 0.05);
    if (i.kind === 'bale' || i.kind === 'pile') k.keep(i.x, i.z, 1.3);
    n++;
  }
  for (const l of LAMPS) lamp(k, l);
  for (const p of FLAGPOLES) {
    const y = hAt(p.x, p.z);
    k.cyl('wood', p.x, y - 0.3, p.z, y + p.h, 0.08, { ...NC, sides: 6, tint: [1.45, 1.4, 1.3], urep: 1, vrep: 3 });
    k.box('stone', p.x, y + p.h + 0.12, p.z, 0.12, 0.12, 0.12, 0, { ...NC, tint: [2.3, 1.9, 0.4], uvScale: 3 });
    k.keep(p.x, p.z, 1.2);
  }
  for (const l of LAUNDRY) {
    for (const [x, z] of [l.a, l.b]) { const y = hAt(x, z); k.cyl('wood', x, y - 0.2, z, y + 1.95, 0.04, { ...NC, sides: 4, tint: [0.75, 0.65, 0.55], urep: 1, vrep: 1 }); k.keep(x, z, 1); }
  }
  return n + LAMPS.length + FLAGPOLES.length + LAUNDRY.length;
}
