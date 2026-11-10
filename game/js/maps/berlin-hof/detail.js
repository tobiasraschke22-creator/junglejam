// Berlin Hinterhof: decorative detail (CITY.detail, built by destruct/b-city-detail*.js): puddles, litter, bikes at the wing walls,
// bulb strings across the yards, carpet-beating frames, weeds at the wall feet. Visual only.
const YARDS = [[-28, 28, -88, -32], [-28, 28, 32, 88], [-28, 28, -10, 10]];
const STREETS = [[63, 69, -100, 100], [-69, -63, -100, 100], [-60, 60, -111, -105], [-60, 60, 105, 111]];
const bikes = [], weeds = [];
for (const z of [-76, -54, 54, 76]) for (const s of [-1, 1]) bikes.push([s * 29.5, z, s * Math.PI / 2]);
for (const sz of [-1, 1]) for (const s of [-1, 1]) weeds.push([s * 29.7, sz * 90, s * 29.7, sz * 30, 24]);

export const DETAIL = {
  puddles: { n: 26, rects: [...YARDS, ...STREETS] },
  litter: [...YARDS.map((r) => [...r, 10]), [63, 69, -100, 100, 6], [-69, -63, -100, 100, 6]],
  bikes, weeds,
  festoon: [[-30, -56, 30, -56, 5.4, 1.2], [-30, -70, 30, -70, 5.0, 1.1], [-30, 56, 30, 56, 5.4, 1.2], [-30, 70, 30, 70, 5.0, 1.1], [-30, 0, 30, 0, 5.0, 1.0]],
  beaters: [[-24, -40, 0], [24, -80, 0], [-24, 80, 0], [24, 40, 0]],
};
