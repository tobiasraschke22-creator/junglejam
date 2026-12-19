// Fighter jet (Bauplan 19 E9): all numbers in one place. Hull-local frame like jeep / heli: -Z forward, +X right, +Y up, origin = hull centre,
// wheel bottoms GEAR metres below the origin. Arcade flight: speed along the nose, light stall below vStall, control authority grows with speed.
export const MAX_HP = 520;
export const GEAR = 1.3;                                      // origin height above flat ground on the wheels
export const HULL = { hx: 2.4, hy: 0.9, hz: 6.4, oy: 0.1 };   // bullet / walker collider (yaw only)
export const BULLET = 0.4;                                    // share of rifle / MG damage that gets through
export const BLAST = 5;                                       // explosion damage = radius^2 * BLAST * (1 - d / radius)
export const BLAST_REACH = 4;                                 // metres the hull reaches around its centre (subtracted from the blast distance)

export const FLIGHT = {
  vTop: 120, vTopAb: 150,                                     // m/s top speed at full thrust / with afterburner
  accel: 20, accelAb: 32,                                     // m/s^2 at full thrust
  idle: 0.18,                                                 // thrust share that never goes away in the air
  vStall: 36, vStallGear: 30,                                 // below this the lift fades (light stall); with the gear out
  vLift: 38, groundPitch: 0.3,                                // speed at which the nose may come up, max nose attitude on the runway (rad)
  vMinAuth: 14,                                               // below this the control surfaces hardly bite
  rollRate: 3.0, pitchUp: 1.35, pitchDown: 1.1, yawRate: 0.5, groundYaw: 0.75,   // rad/s
  maxBank: 1.25, turnAssist: 0.9, trim: 0.22,                 // bank limit of the mouse (rad), coordinated-turn help, hands-off levelling
  brakeAir: 26, brakeGround: 24, rolling: 1.1,                // m/s^2
  ceiling: 160,                                               // m above the highest terrain
  edge: 50,                                                   // m from the map edge where the autopilot turns the jet back
  crashSink: 9, crashBank: 0.5, crashPitch: -0.22,            // touchdown limits: sink rate m/s, bank rad, nose-down rad
  hardLanding: 5,                                             // sink rate above which landing hurts
  rough: 12,                                                  // off the strip: damage per second at 60 m/s
};

export const SEAT = { pilot: [0, 0.75, -3.2], eye: [0, 1.0, -3.7] };
export const CANNON = { muzzle: [0.55, -0.15, -7.3] };
export const PYLONS = [[-3.4, -0.55, 1.0], [3.4, -0.55, 1.0], [-2.85, -0.5, 1.6], [2.85, -0.5, 1.6]];   // missile stations (hull-local)
export const MISSILES = { max: 4, interval: 0.6, regen: 12, idle: 3 };    // seconds between shots, seconds per missile, seconds without firing
export const SEEKER = { cone: 0.1, coneKeep: 0.17, range: 1100, rangeGround: 650 };   // lock cone (rad), kept cone, ranges (m)

export const EXIT_SIDES = [[-3.4, -0.5], [3.4, -0.5], [-3.4, 2.0], [3.4, 2.0], [0, 8.5], [-5.6, 0.5], [5.6, 0.5]];

/** Points on the hull that must not touch anything: [x, y, z, radius]. */
export const PROBES = [[0, 0.2, -7.0, 1.0], [0, 0, 0, 1.7], [-4.0, 0, 1.6, 0.7], [4.0, 0, 1.6, 0.7], [0, 0.9, 6.0, 1.0]];
