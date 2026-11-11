// Berlin Park: decorative detail (CITY.detail): flower beds at the plaza / entrances / pavilion, picnic blankets, info boards at the
// entrances, kerb strips along the two paths, litter and puddles on the paths. Visual only.
const PATHS = [[-2.5, 2.5, -90, 90], [-56, 56, -2.5, 2.5]];
const edging = [];
for (const s of [-1, 1]) {
  edging.push([s * 3.15, 9, s * 3.15, 80, 0.2, 0.09], [s * 3.15, -80, s * 3.15, -9, 0.2, 0.09]);
  edging.push([9, s * 3.15, 56, s * 3.15, 0.2, 0.09], [-56, s * 3.15, -9, s * 3.15, 0.2, 0.09]);
}

export const DETAIL = {
  puddles: { n: 14, rects: PATHS },
  litter: [[-2.5, 2.5, -90, 90, 14], [-50, 50, -2.5, 2.5, 8]],
  beds: [[10, 10], [-10, 10], [10, -10], [-10, -10], [11, -86], [-11, -86], [11, 86], [-11, 86], [20, 35], [33, 35], [37, 24], [-16, -35], [-36, -13], [30, 60]],
  picnics: [[-30, 40, 0.3], [40, -45, 1.1], [-45, -45, 0.7], [20, 60, 0.2], [-20, -62, 1.2], [44, 30, 0.4]],
  signs: [[6.5, -90, Math.PI], [-6.5, -90, Math.PI], [6.5, 90, 0], [-6.5, 90, 0]],
  edging,
  meadow: 170, manholes: 30, doorpots: 0.3, boxes: 0.25,
  pbins: [[3.4, -40, 0], [-3.4, -62, 0], [3.4, 30, 0], [-3.4, 60, 0], [20, 3.4, 1.57], [-20, -3.4, 1.57], [40, 3.4, 1.57], [-40, -3.4, 1.57], [3.4, -12, 0], [-3.4, 12, 0]],
  cafe: [[15, 6, 0.3], [-15, -6, 2], [6, 15, 1], [-6, -15, 0.2]],
};
