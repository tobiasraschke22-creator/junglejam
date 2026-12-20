// Jet bot pilot, ground phases (Bauplan 19 E10): engine spin-up, U-turn to the take-off direction, take-off roll, landing roll-out and the taxi
// back to the start end of the strip, where the pilot gets out. Runway frame: maps/airfield.js (a along the take-off direction, b to the right of it).
// A jet always takes off toward +a and lands against it (the side beyond the +a end is the open one on Havelheide), so after a landing the nose points
// to the start end; the next pilot turns the jet around there first.
import { FLIGHT } from './consts.js';
import { afLocal } from '../../maps/airfield.js';
import { clamp, wrap } from './bot-guide.js';

export const START_END = -270;                      // a (m) where a landed jet stops
const _l = { a: 0, b: 0 };

/** Steer along the runway axis. reversed = travelling toward -a. Returns the runway position { a, b } (shared object). */
export function track(v, F, reversed) {
  afLocal(F, v.body.position.x, v.body.position.z, _l);
  const lr = reversed ? -_l.b : _l.b;                                     // offset to the right of the travel direction
  const want = (reversed ? F.yaw + Math.PI : F.yaw) + clamp(lr * 0.012, -0.3, 0.3);
  v.input.yaw = clamp(-wrap(want - v.yaw) * 1.6, -1, 1);
  v.input.roll = 0;
  return _l;
}

function rolling(v, vt) {
  const i = v.input;
  i.thr = clamp(0.1 + (vt - v.speed) * 0.08, 0, 0.55); i.ab = false; i.brake = false;
}

/**
 * One frame on the ground. Returns the next state name or '' (stay). `h` = pilot state, `end(bot)` parks the jet and lets the pilot out.
 * States: spin, turn, roll (take-off), rollout (after touch-down), taxi.
 */
export function groundStep(v, h, now) {
  const i = v.input, F = h.field;
  switch (h.state) {
    case 'spin':
      i.thr = 0.3; i.brake = true; i.ab = false; i.pitch = 0; i.roll = 0; i.yaw = 0;
      if (now - h.stateT < 2.5) return '';
      return Math.abs(wrap(F.yaw - v.yaw)) > 0.25 ? 'turn' : 'roll';
    case 'turn': {
      if (!h.turnDir) { afLocal(F, v.body.position.x, v.body.position.z, _l); h.turnDir = _l.b >= 0 ? -1 : 1; }   // toward the centre line
      rolling(v, 7); i.pitch = 0; i.roll = 0; i.yaw = h.turnDir;
      if (Math.abs(wrap(F.yaw - v.yaw)) < 0.3) return 'roll';
      return now - h.stateT > 30 ? 'abort' : '';
    }
    case 'roll': {
      i.thr = 1; i.ab = true; i.brake = false;
      track(v, F, false);
      i.pitch = v.speed > FLIGHT.vLift - 3 ? 1 : 0;
      if (!v.grounded) return 'climb';
      if (v.speed < 2 && now - h.stateT > 8) return 'abort';             // blocked
      return now - h.stateT > 40 ? 'abort' : '';
    }
    case 'rollout': {
      i.thr = 0; i.ab = false; i.brake = true; i.pitch = 0;
      track(v, F, true);
      return v.speed < 14 ? 'taxi' : '';
    }
    case 'taxi': {
      const p = track(v, F, true);
      i.pitch = 0;
      if (p.a > START_END + 25) { rolling(v, 10); return now - h.stateT > 90 ? 'park' : ''; }
      i.thr = 0; i.brake = true;
      return v.speed < 0.6 ? 'park' : '';
    }
  }
  return '';
}
