// Bot tank crew (Ausbaustufe 8, E2): the driver also works the turret. Picks a visible enemy (infantry or enemy
// vehicle with a driver), slews the turret with the normal v.trackGun, and fires the cannon / coax MG through the
// existing tank-fire code (fire.cannon / fire.mg, i.e. the same shells, recoil, sound and events as the player's tank).
import { botVehiclesEnabled } from '../../settings.js';
import * as THREE from 'three';
import { nearestEnemies, countTests } from './scan-cap.js';

const CANNON_MIN = 14, CANNON_MAX = 170, MG_MAX = 115, SHELL_SPEED = 130, SHELL_G = 7;
const _eye = new THREE.Vector3(), _to = new THREE.Vector3(), _aim = new THREE.Vector3(), _d = new THREE.Vector3(), _cand = [];

/** Per-crew gunner state (lives on bot.gun). */
export function newGun() {
  return { has: false, tx: 0, ty: 0, tz: 0, vx: 0, vz: 0, veh: null, actor: null, scanT: 0, lockT: 0, biasX: 0, biasY: 0, biasT: 0, mgLeft: 0, mgPause: 0, seenT: -99, sweep: 0 };
}

const notOwn = (v) => (c) => !(c.data && c.data.vehicle === v);

/** Choose a target every ~0.3 s: enemy actors on foot / in jeeps, enemy vehicles with a driver. */
function acquire(ctx, S, bot, v, g, now) {
  const D = bot.diff, ph = ctx.physics;
  const range = Math.min(CANNON_MAX, 60 + D.viewDist * 1.1);
  _eye.set(v.body.position.x, v.body.position.y + 1.7, v.body.position.z);
  let best = null, bs = Infinity, bv = null, tested = 0;
  const enemies = nearestEnemies(S, bot, _eye.x, _eye.z, range, _cand, 14, g.actor);   // E10: grid + at most 14 sight tests per search
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive) continue;
    const ev = e.vehicle;
    if (ev && ev.isTank) continue;                           // handled below as a vehicle target
    const dx = e.position.x - _eye.x, dz = e.position.z - _eye.z, d = Math.hypot(dx, dz);
    if (d > range || d < 6) continue;
    _to.set(e.position.x, e.position.y + e.height * 0.55, e.position.z);
    tested++;
    if (!ph.lineOfSight(_eye, _to, notOwn(v))) continue;
    if (ctx.world && ctx.world.foliageBetween && ctx.world.foliageBetween(_eye, _to) > 0.6) continue;
    const s = d * (ev ? 0.7 : 1) * (g.actor === e ? 0.6 : 1);
    if (s < bs) { bs = s; best = e; bv = null; }
  }
  for (const o of ctx.vehicles.list) {                       // enemy vehicles with a driver
    if (o === v || o.team === v.team || o.dead || o.wreck || !o.driver || !o.driver.alive) continue;
    const dx = o.body.position.x - _eye.x, dz = o.body.position.z - _eye.z, d = Math.hypot(dx, dz);
    if (d > range || d < 8) continue;
    _to.set(o.body.position.x, o.body.position.y + 0.8, o.body.position.z);
    tested++;
    if (!ph.lineOfSight(_eye, _to, notOwn(o))) continue;
    const s = d * (o.isTank ? 0.4 : 0.8);
    if (s < bs) { bs = s; best = null; bv = o; }
  }
  countTests(tested);
  if (!best && !bv) { g.has = false; g.actor = null; g.veh = null; return; }
  const changed = best !== g.actor || bv !== g.veh;
  g.has = true; g.actor = best; g.veh = bv; g.seenT = now;
  if (changed) g.lockT = now + bot.diff.reaction * (0.7 + Math.random() * 0.5);      // reaction time before the first shot
}

/** Aim point with lead and shell drop, plus the difficulty's aiming error. */
function aimPoint(bot, v, g, dt) {
  const src = g.actor || g.veh.body;
  const px = g.actor ? g.actor.position.x : src.position.x, pz = g.actor ? g.actor.position.z : src.position.z;
  const py = g.actor ? g.actor.position.y + g.actor.height * 0.5 : src.position.y + 0.8;
  const vx = g.actor ? g.actor.velocity.x : src.velocity.x, vz = g.actor ? g.actor.velocity.z : src.velocity.z;
  const d = Math.hypot(px - v.muzzlePos.x, pz - v.muzzlePos.z);
  const t = d / SHELL_SPEED, lead = 0.75 * bot.diff.accuracy + 0.25;
  g.biasT -= dt;
  if (g.biasT <= 0) { g.biasT = 0.45; const k = (1 - bot.diff.accuracy) * 0.012 * d; g.biasX = (Math.random() * 2 - 1) * k; g.biasY = (Math.random() * 2 - 1) * k * 0.5; }
  _aim.set(px + vx * t * lead + g.biasX, py + 0.5 * SHELL_G * t * t + g.biasY, pz + vz * t * lead);
  return d;
}

/** One frame of gunnery. `fire` = tank-fire API ({ cannon(v, shooter), mg(v, shooter) }). */
export function tankGunStep(ctx, S, fire, bot, v, dt) {
  if (!botVehiclesEnabled()) return;
  const g = bot.gun, now = S.time;
  g.scanT -= dt;
  if (g.scanT <= 0) { g.scanT = 0.3; acquire(ctx, S, bot, v, g, now); }
  if (g.has && now - g.seenT > 0.9) g.has = false;
  if (!g.has) {
    // no target: look where the last shot / hit came from, else along the way ahead (slow sweep)
    g.sweep += dt;
    if (now - bot.alertT < 6) _aim.set(bot.alertX, v.body.position.y + 1, bot.alertZ);
    else {
      const h = v.yaw + Math.sin(g.sweep * 0.4) * 0.5;
      _aim.set(v.body.position.x - Math.sin(h) * 60, v.body.position.y + 1.5, v.body.position.z - Math.cos(h) * 60);
    }
    v.trackGun(_aim, dt);
    return;
  }
  const dist = aimPoint(bot, v, g, dt);
  v.trackGun(_aim, dt);
  if (now < g.lockT || v.wreck) return;
  _d.copy(_aim).sub(v.muzzlePos).normalize();
  const cos = _d.dot(v.gunDir), err = Math.acos(Math.min(1, cos));
  const infantry = !!g.actor;
  const alive = g.actor ? g.actor.alive : (g.veh && !g.veh.dead && !g.veh.wreck);
  if (!alive) { g.has = false; return; }
  // line of fire must be open (own hull excluded)
  const clear = ctx.physics.lineOfSight(v.muzzlePos, _aim, notOwn(v));
  if (!clear) return;
  if (v.reloadT <= 0 && dist >= CANNON_MIN && dist <= CANNON_MAX && err < 0.025 + 1.2 / Math.max(dist, 30) && (!infantry || dist > 28 || g.actor.vehicle)) {
    let friendly = false;                                   // do not shell our own people
    for (const a of ctx.match.actors) {
      if (a === bot || !a.alive || a.team !== bot.team) continue;
      if (Math.hypot(a.position.x - _aim.x, a.position.z - _aim.z) < 9.5) { friendly = true; break; }
    }
    if (!friendly) { fire.cannon(v, bot); bot.lastFiredAt = ctx.time; }
  }
  // coax MG: bursts at infantry and light vehicles
  const mgRange = infantry ? MG_MAX : 70;
  if (g.mgPause > 0) g.mgPause -= dt;
  else if (v.mgCd <= 0 && dist <= mgRange && err < 0.05) {
    if (g.mgLeft <= 0) g.mgLeft = Math.max(4, Math.round(bot.diff.burst * 2 * (0.6 + Math.random() * 0.8)));
    fire.mg(v, bot); g.mgLeft--;
    if (g.mgLeft <= 0) g.mgPause = 0.5 + (1 - bot.diff.accuracy) * 1.2;
  }
}
