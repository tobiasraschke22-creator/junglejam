// Gebirge helicopter starts (one per team, on the open ground ahead of each base camp). yaw faces the map centre; the start is moved
// to the nearest free spot by vehicles/heli/spot.js when something blocks the pad.
const yawTo = (x, z) => Math.atan2(x, z);          // heading whose forward (-sin, -cos) points from (x, z) to the origin

export const HELI_PADS = [
  { team: 'A', id: 'basis', x: -66, z: -178, yaw: yawTo(-66, -178) },
  { team: 'B', id: 'basis', x: 66, z: 178, yaw: yawTo(66, 178) },
];
