// Jet bot pilot, return and landing (Bauplan 19 E10). From anywhere: fly to the initial approach point beyond the +a end of the own strip
// (terrain there is low and open), line up on the centre line against the take-off direction, follow a 3.3 degree glide slope to a touch-down
// point 150 m behind the threshold, flare, roll out (bot-ground.js). Too far off the centre line or too slow near the ground = go around.
import * as THREE from 'three';
import { GEAR } from './consts.js';
import { afWorld, afLocal } from '../../maps/airfield.js';
import { jetStats } from './bot-combat.js';
import { clamp, wrap, guide, steerDir, speedTo, senseFloor } from './bot-guide.js';

const TD = 150, GS = 0.058, IAF = 1100, V_FINAL = 62, V_FLARE = 50;
const _w = { x: 0, z: 0 }, _l = { a: 0, b: 0 }, _d = new THREE.Vector3();

/** Fly to the initial approach point. Returns 'approach' when lined up and low enough, else ''. Too high / not lined up at the point: a straight leg, then again. */
export function returnStep(ctx, v, h, now) {
  const F = h.field, p = v.body.position;
  afWorld(F, IAF, 0, _w); afLocal(F, p.x, p.z, _l);
  const dx = _w.x - p.x, dz = _w.z - p.z, d = Math.hypot(dx, dz);
  senseFloor(ctx, v, h, now, 45);
  const top = F.height + GS * (IAF - TD) + 45;                        // arrive about 45 m above the glide slope
  const glide = F.height + Math.max(0, _l.a - TD) * GS + 45;
  const lined = _l.a > 600 && Math.abs(_l.b) < 500 && Math.abs(wrap(F.yaw + Math.PI - v.yaw)) < 1.7 && p.y < glide + 50;
  if (lined && (d < 300 || Math.abs(_l.b) < 120)) return 'approach';
  if (now < h.climbUntil) { guide(v, h, -Math.sin(v.yaw), -Math.cos(v.yaw), 0.2, now, 0.5); speedTo(v, 100, true); return ''; }   // go-around: climb straight ahead
  if (now < h.legUntil) { guide(v, h, -Math.sin(v.yaw), -Math.cos(v.yaw), -0.16, now); speedTo(v, 85); return ''; }
  if (d < 260) { h.legUntil = now + 5; return ''; }                  // over the point but too high / crooked: straight on, come back
  guide(v, h, dx, dz, clamp((top - p.y) / Math.max(d, 200), -0.2, 0.2), now);
  speedTo(v, 88);
  return '';
}

/** Final approach and flare. Returns 'rollout' once the wheels are down, 'goaround' when it is not working, else ''. */
export function approachStep(ctx, v, h, now) {
  const F = h.field, p = v.body.position, s = v.speed, i = v.input;
  if (v.grounded) return 'rollout';
  afLocal(F, p.x, p.z, _l);
  const a = _l.a, b = _l.b, above = p.y - F.height - GEAR;           // height of the wheels over the strip level
  const near = a < 450 && Math.abs(b) < 60;
  if (!near) senseFloor(ctx, v, h, now, 22); else { h.need = -1; h.avoidUntil = 0; }
  const reach = clamp(150 + Math.abs(b) * 2.5, 170, 420);
  afWorld(F, a - reach, 0, _w);
  const hdErr = Math.abs(wrap(F.yaw + Math.PI - v.yaw));
  const why = (w) => { jetStats.ga = `${w} a${a | 0} b${b | 0} h${above | 0} v${s | 0} e${hdErr.toFixed(2)}`; return 'goaround'; };
  if (a < TD + 40 && (above > 28 || hdErr > 0.4 || Math.abs(b) > 45)) return why('hoch/schief');
  if (above < 30 && a > -200 && (s < 41 || Math.abs(b) > 60 || hdErr > 0.6)) return why('instabil');
  if (a < -250) return why('vorbei');                                    // missed the strip altogether
  const want = Math.max(0, (a - TD) * GS);
  let slope = clamp(-GS + (want - above) * 0.004, -0.14, 0.06);
  if (above < 9) slope = clamp(-2.4 / Math.max(s, 40), -0.07, -0.02);     // flare: sink about 2.4 m/s
  if (!near) slope = Math.max(slope, Math.min(h.need + 0.05, 0.3));      // far from the strip: terrain and trees come first
  const dx = _w.x - p.x, dz = _w.z - p.z, n = Math.hypot(dx, dz) || 1;
  _d.set(dx / n, slope, dz / n).normalize();
  steerDir(v, _d, Math.abs(b) > 70 ? 0.8 : 0.35, 0.6);
  speedTo(v, above > 22 ? V_FINAL : V_FLARE);
  i.ab = false; i.brake = s > (above > 22 ? V_FINAL : V_FLARE) + 7;
  if (above < 9) i.thr = Math.min(i.thr, 0.1);
  return '';
}
