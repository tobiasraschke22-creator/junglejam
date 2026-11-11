// Attack helicopter (Ausbaustufe 12): all numbers in one place. Hull-local frame like jeep / tank: -Z forward, +X right,
// origin = hull centre, skid bottoms GROUND metres below the origin.
export const MAX_HP = 800;
export const GROUND = 1.0;                                 // origin height above flat ground when sitting on the skids
export const HULL = { hx: 1.0, hy: 0.8, hz: 2.45, oy: 0.15 };   // bullet / walker collider (yaw only)
export const BULLET = 0.5;                                 // share of rifle / MG damage that gets through
export const BLAST = 6;                                    // explosion damage = radius^2 * BLAST * (1 - d / radius)

export const FLIGHT = {
  vmax: 36, vback: 12, vstrafe: 14,                        // m/s: forward, backward, sideways
  acc: 8, climb: 9, sink: 8, climbAcc: 10,                 // horizontal / vertical acceleration limits
  yawRate: 2.3,                                            // rad/s at full rotor
  pitchMin: -0.55, pitchMax: 0.32,                         // nose attitude (mouse), the cannon is fixed to the nose
  ceiling: 85,                                             // m above the highest terrain
  spinUp: 2.2, spinDown: 7,                                // s for the rotor to reach / lose full speed
};

export const SEAT = {
  pilot: [-0.38, 0.16, -1.15],
  gunner: [0.5, 0.16, 0.25],
  eye: [-0.38, 0.74, -1.42],                               // cockpit camera
};

// Door gun on the right side: pivot, barrel length, sweep limits (local yaw measured from the nose toward the right).
export const DOOR = {
  pivot: [0.85, 0.3, 0.15], len: 1.2,
  yawMin: 0.35, yawMax: 2.8, pitchMin: -0.95, pitchMax: 0.35,
  turn: 3.2,                                               // rad/s when a bot swings the gun
};

export const CANNON = { muzzle: [0, -0.5, -3.3] };
export const PODS = {
  muzzles: [[-1.55, -0.08, -0.75], [1.55, -0.08, -0.75]],
  max: 14, interval: 0.4, idle: 4, regen: 1.2,             // salvo gap, seconds without firing before reload, seconds per rocket
};

export const EXIT_SIDES = [[-2.3, -0.9], [-2.3, 0.6], [2.4, 0.3], [2.4, -0.9], [-2.3, 2.2], [2.4, 1.8], [0, 4.0], [-3.2, 0.3]];
export const GUNNER_EXIT = [[2.4, 0.3], [2.4, -0.9], [2.4, 1.8], [-2.3, 0.6], [-2.3, -0.9], [0, 4.0], [2.2, 3.0]];

/** Points on the hull that must not touch anything: [x, y, z, radius]. */
export const PROBES = [[0, 0.1, 0, 1.35], [0, -0.1, -2.3, 0.8], [0, 0.6, 3.6, 0.5], [0, 1.6, 0.6, 1.2]];
