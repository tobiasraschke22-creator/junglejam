// Shared constants and helpers of the collision world (physics.js, physics-move.js, physics-ray.js).
export const CELL = 8;       // broad-phase cell size (m)
export const EPS = 1e-6;
export function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

