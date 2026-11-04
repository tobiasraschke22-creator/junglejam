// Jeep tuning values (suspension, engine, hull box, hit points) and a collider filter shared by jeep.js / jeep-drive.js.
export const REST = 0.5;                 // suspension travel (m)
export const MASS = 900;
export const SPRING = (MASS * 18 / 4) / (REST * 0.5);
export const DAMP = 1500;
export const MAX_SPEED = 24, REV_SPEED = 8;
export const ENGINE = 8200, BRAKE = 7500;
export const HULL = { hx: 0.85, hy: 0.3, hz: 1.75, oy: -0.05 };
export const MAX_HP = 400;

/** Collider filter: everything except vehicle hulls and rigid-body mirrors. */
export function noVehicle(c) { return !(c.data && (c.data.vehicle || c.data.rbBody)); }
