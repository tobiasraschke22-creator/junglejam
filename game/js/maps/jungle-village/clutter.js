// Dschungel Dorf clutter (ExtraKit, merged into the existing stone / wood meshes, no colliders): vegetable gardens with stakes, drying
// racks with cloth and fish, firewood stacks, clay pots and baskets around the fire. Placed between the stalls and houses, off the lanes.

const SOIL = [0.45, 0.33, 0.24], STRAW = [1.05, 0.88, 0.55], CLAY = [0.95, 0.58, 0.4];
const CLOTH = [[1.1, 0.4, 0.3], [0.95, 0.85, 0.55], [0.5, 0.75, 1.0], [1.0, 1.0, 0.95], [0.45, 0.9, 0.5]];

/** Local frame helper: point (lx, lz) relative to (x, z) rotated by yaw. */
const frame = (x, z, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); return (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c]; };

function garden(k, x, z, yaw) {
  const y = k.h(x, z), at = frame(x, z, yaw), hw = 2.1, hd = 1.5;
  const [cx, cz] = at(0, 0);
  k.box('wood', cx, y + 0.07, cz, hw, 0.07, hd, yaw, { tint: SOIL, noCol: true });                                 // soil bed
  for (const s of [-1, 1]) {
    const [bx, bz] = at(0, s * hd), [ex, ez] = at(s * hw, 0);
    k.box('wood', bx, y + 0.17, bz, hw + 0.1, 0.1, 0.07, yaw, { tint: [0.85, 0.72, 0.58], noCol: true });         // border boards
    k.box('wood', ex, y + 0.17, ez, 0.07, 0.1, hd, yaw, { tint: [0.85, 0.72, 0.58], noCol: true });
  }
  for (let i = 0; i < 5; i++) {                                                                                      // crop rows
    const [rx, rz] = at(-1.6 + i * 0.8, 0), g = 0.55 + (i % 2) * 0.18;
    k.box('wood', rx, y + 0.34, rz, 0.17, 0.26, hd - 0.2, yaw, { tint: [0.35 + g * 0.2, g + 0.35, 0.28], noCol: true });
    if (i % 2 === 0) for (const s of [-1, 1]) { const [px, pz] = at(-1.6 + i * 0.8, s * (hd - 0.45)); k.cyl('wood', px, y, pz, y + 1.5, 0.025, { sides: 4, noCol: true, urep: 1 }); }   // bean poles
  }
}

function rack(k, x, z, yaw) {
  const y = k.h(x, z), at = frame(x, z, yaw);
  for (const s of [-1, 1]) { const [px, pz] = at(s * 1.7, 0); k.cyl('wood', px, y - 0.1, pz, y + 2.3, 0.07, { sides: 5, noCol: true }); }
  const [bx, bz] = at(0, 0);
  k.box('wood', bx, y + 2.2, bz, 1.8, 0.04, 0.04, yaw, { tint: [0.75, 0.6, 0.45], noCol: true });
  k.box('wood', bx, y + 1.45, bz, 1.7, 0.03, 0.03, yaw, { tint: [0.75, 0.6, 0.45], noCol: true });
  for (let i = 0; i < 5; i++) {                                                                                      // cloth strips + fish
    const [cx, cz] = at(-1.35 + i * 0.68, 0);
    if (i % 2 === 0) k.box('wood', cx, y + 1.62, cz, 0.28, 0.5, 0.012, yaw, { tint: CLOTH[i], noCol: true });
    else k.box('wood', cx, y + 1.25, cz, 0.09, 0.2, 0.012, yaw, { tint: [0.9, 0.9, 0.95], noCol: true });
    k.box('wood', cx, y + 1.95, cz, 0.3, 0.2, 0.012, yaw, { tint: CLOTH[(i + 2) % 5], noCol: true });
  }
}

function woodpile(k, x, z, yaw) {
  const y = k.h(x, z), at = frame(x, z, yaw);
  for (let l = 0; l < 3; l++) for (let i = 0; i < 4 - (l > 1 ? 1 : 0); i++) {
    const [px, pz] = at(-0.9 + l * 0.12 + i * 0.5, 0), t = 0.78 + ((i * 3 + l) % 3) * 0.12;
    k.box('wood', px, y + 0.1 + l * 0.17, pz, 0.25, 0.085, 0.45, yaw, { tint: [t, t * 0.82, t * 0.62], noCol: true });
  }
  for (const s of [-1, 1]) { const [px, pz] = at(-1.1, s * 0.5); k.cyl('wood', px, y, pz, y + 0.7, 0.04, { sides: 4, noCol: true, urep: 1 }); }   // side stakes
}

function pot(k, x, z, h, r, tint) {
  const y = k.h(x, z);
  k.cyl('stone', x, y, z, y + h, r * 0.7, { r1: r, sides: 8, tint, noCol: true, vrep: 1 });
  k.cyl('stone', x, y + h, z, y + h + 0.06, r * 0.82, { r1: r * 0.82, sides: 8, tint: [0.35, 0.28, 0.22], noCol: true, vrep: 1 });   // dark rim
}

function basket(k, x, z) {
  const y = k.h(x, z);
  k.cyl('wood', x, y, z, y + 0.38, 0.22, { r1: 0.32, sides: 7, tint: STRAW, noCol: true, vrep: 1 });
  k.box('wood', x, y + 0.4, z, 0.2, 0.05, 0.2, 0.4, { tint: [0.4, 0.75, 0.3], noCol: true });                       // greens on top
}

export function buildClutter(k) {
  [[-17.5, -12, 0], [17.5, -12, 0.2], [-17.5, 12.5, 0.1], [17.5, 12, -0.15]].forEach(([x, z, a]) => garden(k, x, z, a));
  rack(k, 14, -5.5, 0.1); rack(k, -14, 5.5, -0.15);
  woodpile(k, -15, -5.2, 0.3); woodpile(k, 15.5, 5.4, -0.25); woodpile(k, -10, 17.5, 1.5);
  [[6.4, 1.8, 0.34, 0.26], [6.8, 2.5, 0.2, 0.17], [-6.5, -2, 0.3, 0.24], [-6.1, -2.9, 0.18, 0.15], [5.2, -6, 0.26, 0.2]].forEach(([x, z, h, r], i) => pot(k, x, z, h, r, i % 2 ? CLAY : [0.85, 0.5, 0.36]));
  [[-5.5, 6.2], [5.8, -4.4], [-12.4, -3.5], [12.6, 3.6]].forEach(([x, z]) => basket(k, x, z));
}
