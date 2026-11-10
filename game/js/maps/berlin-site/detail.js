// Berlin Baustelle: decorative detail (CITY.detail): traffic cones along the avenues and at the gates, tape round the pit, pallets with
// bricks, cable drums, sand / gravel heaps, plank piles, warning lamps at the gates, mud puddles, litter. Visual only.
const cones = [], warn = [];
for (const sz of [-84, 84]) for (const x of [-55.2, -44.8, -11.2, 11.2, 44.8, 55.2]) cones.push([x, sz - Math.sign(sz) * 2.2]);   // flank the gate gaps
for (const sz of [-84, 84]) for (const x of [-11.2, 11.2, -55.2, 55.2]) warn.push([x, sz - Math.sign(sz) * 3.6]);
for (const s of [-1, 1]) for (let z = -100; z <= 100; z += 12) cones.push([s * 73.4, z]);
for (const [x, z] of [[-19.5, -15.5], [19.5, -15.5], [19.5, 15.5], [-19.5, 15.5], [0, -15.5], [0, 15.5], [-19.5, 0], [19.5, 0]]) cones.push([x, z]);

export const DETAIL = {
  puddles: { n: 30, tint: [0.2, 0.16, 0.12], rects: [[-60, 60, -80, 80], [-8, 8, -5, 5], [73, 79, -100, 100], [-79, -73, -100, 100]] },
  litter: [[-60, 60, -80, 80, 16], [73, 79, -100, 100, 6], [-79, -73, -100, 100, 6]],
  cones, warn,
  tapes: [[-19.5, -15.5, 19.5, -15.5], [19.5, -15.5, 19.5, 15.5], [19.5, 15.5, -19.5, 15.5], [-19.5, 15.5, -19.5, -15.5]],
  pallets: [[-14, -46, 0.3], [14, 46, 0.3], [-48, 26, 1.2], [48, -26, 1.2], [-20, -8, 0], [20, 8, 0], [-40, -52, 0.5], [40, 52, 0.5], [-2, -58, 0], [2, 58, 0], [-60, -8, 0.2], [60, 8, 0.2]],
  reels: [[-30, -34], [30, 34], [-56, -30], [56, 30], [10, -60], [-10, 60]],
  heaps: [[-50, -30, 2.2, 'sand'], [50, 30, 2.2, 'gravel'], [-26, 52, 2, 'gravel'], [26, -52, 2, 'sand'], [-4, 30, 1.8, 'sand'], [4, -30, 1.8, 'gravel']],
  planks: [[-36, -8, 0.2], [36, 8, 0.2], [-8, -40, 1.5], [8, 40, 1.5], [-52, 50, 0], [52, -50, 0]],
};
