// Berlin helicopter starts: the open Vorplätze next to each base (point-symmetric). The start is moved to the nearest free spot by
// vehicles/heli/spot.js when benches, cars or houses block the pad.
export const HELI_PADS = [
  { team: 'A', id: 'basis', x: 27, z: -110, yaw: Math.PI },
  { team: 'B', id: 'basis', x: -27, z: 110, yaw: 0 },
];
