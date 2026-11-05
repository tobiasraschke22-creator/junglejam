// Driver pose (jeep + tank): the seated figure turns into the steering and dips toward the gear lever on a gear change.
// Transform of the existing driver group only (no new geometry).
const GEAR_STEP = 4.5;   // m/s per virtual gear

/** v: Jeep | Tank (model.driver, input.steer / throttle, speed, fwdSpeed). Call once per frame. */
export function poseDriver(v, dt) {
  const g = v.model.driver;
  if (!g.visible) return;
  const d = v._dp || (v._dp = { rest: g.position.clone(), s: 0, gear: 0, gearT: 0 });
  const sp = Math.abs(v.fwdSpeed ?? v.speed ?? 0);
  d.s += ((v.input.steer || 0) - d.s) * Math.min(1, dt * 8);
  const gear = Math.min(4, Math.floor(sp / GEAR_STEP));
  if (gear !== d.gear) { d.gear = gear; d.gearT = 0.4; }          // shift: a short hand movement to the lever
  d.gearT = Math.max(0, d.gearT - dt);
  const gp = Math.sin(Math.PI * (1 - d.gearT / 0.4)) * (d.gearT > 0 ? 1 : 0);
  g.rotation.set(-0.05 * gp, -d.s * 0.3, -d.s * 0.12 + 0.05 * gp);
  g.position.set(d.rest.x - d.s * 0.03 + 0.05 * gp, d.rest.y, d.rest.z - 0.04 * gp);
}
