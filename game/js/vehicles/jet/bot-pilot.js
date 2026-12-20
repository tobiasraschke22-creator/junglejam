// Jet bot pilot (Bauplan 19 E10). One state machine per pilot, state in bot.drive (newJetDrive):
//   spin -> turn -> roll -> climb -> fly <-> attack (ground run) / dogfight (air) -> egress -> fly ... -> return -> approach -> rollout -> taxi -> park
// Writes only v.input and calls v.fireCannon / v.fireMissile / v.popFlares (same code as the player). Ground phases: bot-ground.js, landing:
// bot-land.js, floor / terrain look-ahead: bot-guide.js, targets: bot-target.js, weapons + flares: bot-combat.js.
import * as THREE from 'three';
import { AIRFIELDS } from '../../world/layout.js';
import { guide, speedTo, senseFloor, clamp, rot } from './bot-guide.js';
import { groundStep } from './bot-ground.js';
import { returnStep, approachStep } from './bot-land.js';
import { pickAir, airAlive, pickGround, groundPoint, groundAlive } from './bot-target.js';
import { trafficBreak } from './bot-traffic.js';
import { cannonAt, missileAt, defend, jetStats } from './bot-combat.js';

export { jetStats };
const SORTIE = 190, V_CRUISE = 92, V_ATTACK = 108, CLR_CRUISE = 85, CLR_ATTACK = 50, CLR_AIR = 55;
const _t = new THREE.Vector3(), _a = new THREE.Vector3(), _g = { x: 0, y: 0, z: 0 };

/** Fresh pilot state for a sortie from the parking spot. */
export function newJetDrive(v, gx, gz, now) {
  return {
    jet: true, kind: 'jet', gx, gz, state: 'spin', stateT: now, t0: now, sortie: SORTIE * (0.85 + Math.random() * 0.35),
    field: AIRFIELDS.find((f) => f.team === v.team) || AIRFIELDS[0], senseT: 0, need: -1, needs: [-1, -1, -1], avoidUntil: 0, avoidSign: 1,
    gnd: null, air: null, passShots: 0, passT: 0, scanT: 0, goalT: 0, lastKey: '', lastUntil: 0, egressUntil: 0, turnDir: 0,
    burstLeft: 0, burstPause: 0, missileCd: 0, warnT: 0, warnLast: -9, evadeUntil: 0, evadeSign: 1, trafT: 0, brkUntil: 0, brkLow: false, biasT: 0, bx: 0, by: 0, bz: 0, goAround: 0, orbit: 1, legUntil: 0, climbUntil: 0,
  };
}

function go(h, state, now) { h.state = state; h.stateT = now; }

/** Aim point with a lead on a moving target (cannon + missiles fly ~300 m/s) and the difficulty's aiming error. */
function aim(bot, h, v, tp, tvel, dist, now, out) {
  if (now > h.biasT) { h.biasT = now + 0.4; const k = (1 - bot.diff.accuracy) * 0.012 * dist; h.bx = (Math.random() * 2 - 1) * k; h.by = (Math.random() * 2 - 1) * k * 0.5; h.bz = (Math.random() * 2 - 1) * k; }
  const t = clamp(dist / 300, 0, 1.4);
  return out.set(tp.x + (tvel ? tvel.x * t : 0) + h.bx, tp.y + (tvel ? tvel.y * t : 0) + h.by, tp.z + (tvel ? tvel.z * t : 0) + h.bz);
}

function home(h, now) { h.gnd = null; h.air = null; go(h, 'return', now); }

/** Cruise toward a ground goal (or orbit the map centre when there is none), look for aircraft and targets. */
function fly(ctx, S, bot, v, h, now) {
  const p = v.body.position;
  if (now > h.scanT) {
    h.scanT = now + 0.6;
    const air = pickAir(ctx, v, h.air);
    if (air) { h.air = air; h.passShots = 0; h.passT = now; tally(h, 'air'); go(h, 'dogfight', now); return; }
  }
  if (now > h.goalT) { h.goalT = now + 3; h.gnd = pickGround(ctx, S, bot, v, h, now); }
  senseFloor(ctx, v, h, now, CLR_CRUISE);
  let gx = 0, gz = 0;
  if (h.gnd) {
    groundPoint(h.gnd, _g); gx = _g.x; gz = _g.z;
    const d = Math.hypot(gx - p.x, gz - p.z);
    if (d < 1000 && groundAlive(ctx, bot, h.gnd)) { h.passShots = 0; h.passT = now; go(h, 'attack', now); return; }
  } else if (Math.hypot(p.x, p.z) < 500) { const r = rot(p.x, p.z, 1.2 * h.orbit); gx = r[0]; gz = r[1]; }
  const L = ctx.physics.limit - 160;
  gx = clamp(gx, -L, L); gz = clamp(gz, -L, L);
  guide(v, h, gx - p.x, gz - p.z, clamp((F_ALT(ctx, h) - p.y) / 500, -0.1, 0.15), now);
  speedTo(v, V_CRUISE);
}
const F_ALT = (ctx, h) => ctx.physics.heightAt(h.field.x, h.field.z) + 160;

/** Ground attack run: dive toward the target, missile (locked on vehicles, dumb-fire on clusters / posts), cannon, break away at 300 m. */
function attack(ctx, S, bot, v, h, now, dt) {
  const t = h.gnd, p = v.body.position;
  if (!t || !groundAlive(ctx, bot, t) || now - h.passT > 35) { h.gnd = null; go(h, 'fly', now); return; }
  groundPoint(t, _t);
  const dx = _t.x - p.x, dz = _t.z - p.z, dist = Math.hypot(dx, dz);
  senseFloor(ctx, v, h, now, dist < 900 ? CLR_ATTACK : CLR_CRUISE);
  const tv = t.veh ? t.veh.body.velocity : null;
  aim(bot, h, v, _t, tv, dist, now, _a);
  const slope = clamp((_a.y - p.y) / Math.max(dist, 60), -0.34, 0.1);
  guide(v, h, _a.x - p.x, _a.z - p.z, slope, now);
  speedTo(v, V_ATTACK);
  if (dist < 700) v.seek(dt);
  const d3 = Math.hypot(dist, _t.y - p.y);
  if (now >= h.passT + 0.3 && !friendlyNear2(ctx, bot, _t)) {
    missileAt(ctx, bot, v, h, t.veh || null, _a, d3, now);
    cannonAt(ctx, bot, v, h, _a, d3, dt, 480);
  }
  if (dist < 300 || p.y - Math.max(_t.y, ctx.physics.heightAt(p.x, p.z)) < 70) {      // pull out early: 300 m at 108 m/s = 2.8 s
    if (h.passShots > 0) { tally(h, 'attacks'); if (t.veh && t.veh.dead) jetStats.groundHits++; }
    h.lastKey = t.key; h.lastUntil = now + 45; h.gnd = null; h.egressUntil = now + 5; go(h, 'egress', now);
  }
}
const friendlyNear2 = (ctx, bot, t) => ctx.match.actors.some((a) => a !== bot && a.alive && a.team === bot.team && Math.abs(a.position.x - t.x) < 14 && Math.abs(a.position.z - t.z) < 14);

/** Pull up and away after a pass, then look for the next target. */
function egress(ctx, v, h, now) {
  const p = v.body.position;
  senseFloor(ctx, v, h, now, CLR_CRUISE);
  guide(v, h, -Math.sin(v.yaw), -Math.cos(v.yaw), 0.22, now, 0.9);
  speedTo(v, V_ATTACK);
  if (now > h.egressUntil && p.y - ctx.physics.heightAt(p.x, p.z) > 90) { h.goalT = 0; go(h, 'fly', now); }
}

/** Air combat: lead pursuit, locked missiles, cannon, break off when too close (helicopters) or after 45 s. */
function dogfight(ctx, bot, v, h, now, dt) {
  const o = h.air, p = v.body.position;
  if (!airAlive(o)) { if (o && (o.dead || o.wreck)) tally(h, 'airKills'); h.air = null; go(h, 'fly', now); return; }
  const dx = o.body.position.x - p.x, dz = o.body.position.z - p.z, dist = Math.hypot(dx, dz);
  if (now - h.passT > 45 || dist > 1900) { h.air = null; h.scanT = now + 8; go(h, 'fly', now); return; }
  senseFloor(ctx, v, h, now, CLR_AIR);
  _t.copy(o.body.position);
  aim(bot, h, v, _t, o.body.velocity, dist, now, _a);
  guide(v, h, _a.x - p.x, _a.z - p.z, clamp((_a.y - p.y) / Math.max(dist, 80), -0.4, 0.5), now);
  speedTo(v, o.isJet ? clamp(o.speed + 18, 80, 125) : V_ATTACK, true);
  const d3 = Math.hypot(dist, o.body.position.y - p.y);
  v.seek(dt);
  missileAt(ctx, bot, v, h, o, _a, d3, now);
  cannonAt(ctx, bot, v, h, _a, d3, dt, 380, 0.04);
  if (d3 < (o.isJet ? 150 : 120) && v.speed > 30) {                       // too close: pull away instead of ramming
    if (h.passShots > 0) tally(h, 'attacks');
    h.air = null; h.scanT = now + 6; h.egressUntil = now + 3.5; h.brkUntil = now + 1.6; h.brkLow = p.y - ctx.physics.heightAt(p.x, p.z) < 60; go(h, 'egress', now);
  }
}

/** Count in jetStats (total and per team: key + team letter). */
function tally(h, k) { jetStats[k]++; const t = k + h.field.team; jetStats[t] = (jetStats[t] || 0) + 1; }

/** One frame of piloting. `leave(bot)` = shared eject. Does nothing while the machine falls. */
export function jetPilotStep(ctx, S, bot, v, dt, leave) {
  bot.hasLook = false; bot.wantFire = false; bot.wantSpeed = 0; bot.yaw = v.yaw; bot.pitch = 0;
  if (v.dead) return;
  const h = bot.drive, now = ctx.time, i = v.input;
  v.pilotState = h.state;
  const ground = h.state === 'spin' || h.state === 'turn' || h.state === 'roll' || h.state === 'rollout' || h.state === 'taxi';
  if (ground) {
    const next = groundStep(v, h, now);
    if (next === 'park' || next === 'abort') {
      if (next === 'abort') jetStats.aborts++; else jetStats.landings++;
      v.landOrder = false; v.crewCd = now + (next === 'abort' ? 60 : 30); i.thr = 0; i.brake = true; i.ab = false;
      leave(bot);
    } else if (next) { if (next === 'climb') { h.t0 = now; jetStats.launches++; } go(h, next, now); }
    return;
  }
  const flying = h.state !== 'return' && h.state !== 'approach' && h.state !== 'climb';
  if (flying && (v.landOrder || now - h.t0 > h.sortie || v.hp < v.maxHp * 0.35)) home(h, now);
  if (h.state !== 'approach' && defend(ctx, bot, v, h, now)) return;
  if (!v.grounded && h.state !== 'approach' && trafficBreak(ctx, v, h, now)) return;
  switch (h.state) {
    case 'climb': {
      const f = h.field;
      guide(v, h, -Math.sin(f.yaw), -Math.cos(f.yaw), 0.3, now, 0.5);
      speedTo(v, 100, true);
      if (v.agl > 90 && v.speed > 80) go(h, 'fly', now);
      break;
    }
    case 'fly': fly(ctx, S, bot, v, h, now); break;
    case 'attack': attack(ctx, S, bot, v, h, now, dt); break;
    case 'egress': egress(ctx, v, h, now); break;
    case 'dogfight': dogfight(ctx, bot, v, h, now, dt); break;
    case 'return': { const n = returnStep(ctx, v, h, now); if (n) go(h, n, now); break; }
    case 'approach': {
      const n = approachStep(ctx, v, h, now);
      if (n === 'goaround') { jetStats.goArounds++; h.goAround++; h.climbUntil = now + 7; go(h, 'return', now); } else if (n) go(h, n, now);
      break;
    }
  }
}
