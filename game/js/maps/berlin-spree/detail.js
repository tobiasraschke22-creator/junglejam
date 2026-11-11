// Berlin Spree-Ufer: decorative detail (CITY.detail): bikes locked at the quay railings, mooring bollards, life-ring posts, lamps on the
// bridge, pale coping along the quay edge, weeds at the quay, puddles and litter on the promenades. Visual only.
const PROM = [[13, 27, -110, -16], [13, 27, 16, 110], [-27, -13, -110, -16], [-27, -13, 16, 110]];
const bikes = [], moor = [], rings = [], edging = [], weeds = [];
[-98, -70, -46, -26, 26, 46, 70, 98].forEach((z, i) => { const s = i % 2 ? 1 : -1; bikes.push([s * 13.6, z, s * Math.PI / 2]); });
for (const z of [-104, -84, -62, -52, -34, 34, 52, 62, 84, 104]) for (const s of [-1, 1]) moor.push([s * 13.45, z]);
for (const z of [-90, -60, -30, 30, 60, 90]) for (const s of [-1, 1]) rings.push([s * 13.3, z + s * 2, s * Math.PI / 2]);
for (const s of [-1, 1]) {
  edging.push([s * 13.2, -112, s * 13.2, -7.6, 0.5, 0.1], [s * 13.2, 7.6, s * 13.2, 112, 0.5, 0.1]);
  weeds.push([s * 13.0, -112, s * 13.0, -8, 26], [s * 13.0, 8, s * 13.0, 112, 26]);
}

export const DETAIL = {
  puddles: { n: 26, rects: [...PROM, [29, 35, -100, 100], [-35, -29, -100, 100], [58, 80, -96, -20], [-80, -58, 20, 96]] },
  litter: [...PROM.map((r) => [...r, 8]), [-80, -58, 20, 96, 6], [58, 80, -96, -20, 6]],
  bikes, moor, rings, edging, weeds,
  manholes: 30, doorpots: 0.3, boxes: 0.3, damage: 0.45,
  pbins: [[16, -70, 1.57], [-16, 70, 1.57], [16, 40, 1.57], [-16, -40, 1.57], [16, -100, 1.57], [-16, 100, 1.57]],
  cafe: [[19, -60, 0], [-19, 60, 3], [22, -92, 1], [-22, 92, 2], [19, 60, 0.5], [-19, -60, 1]],
  beds: [[25.5, -40], [-25.5, 40], [25.5, 70], [-25.5, -70], [25.5, 100], [-25.5, -100]],
  poles: [[-10, -6.5], [10, -6.5], [-10, 6.5], [10, 6.5]],
};
