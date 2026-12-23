// Drivable vehicles (military jeeps). Contract:
//   createVehicles(ctx) -> { list, update(dt), nearest(actor, maxDist), hudInfo(), eject(actor) }
// While the player drives, ctx.player.vehicle is set; player.update() then returns early and this
// module moves the player with the vehicle and sets the camera (third-person chase).
import * as THREE from 'three';
import { PLAYER, MAP } from '../config.js';
import { FEATURES } from '../world/layout.js';
import { createKinds } from './kinds.js';
import { findTankSpot, spotUsable } from './tank-spot.js';
import { createCrews } from './bot/index.js';
import { createRunOver } from './runover.js';
import { PASS_SIDES } from './bot/seat.js';
import { findHeliSpot, heliSpotFree } from './heli/spot.js';
import { placeHelis } from './heli/places.js';
import { placeJets } from './jet/index.js';
import { createDamageLook } from './damage-look.js';
import { createWarn } from './warn.js';
import { createSeatSwap } from './seat-swap.js';
import { placePool } from './pool.js';
import { createPoolReturn } from './pool-return.js';
import { applyBalance } from './balance.js';
import { berth } from './boat.js';
import { createPhysLod } from './phys-lod.js';
import { findJeepSpot } from './jeep-spot.js';

const RESPAWN = 45;

const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _a = new THREE.Vector3(), _c = new THREE.Vector3(), _down = new THREE.Vector3(0, -1, 0);
const _ov = [];
const SIDES = [[-1.7, 0.1], [1.7, 0.1], [-2.4, 1.2], [2.4, 1.2], [0, 2.7], [0, -2.9], [-2.2, -1.6], [2.2, -1.6], [-3.2, 0.3], [3.2, 0.3]];
const noVeh = (c) => !(c.data && c.data.vehicle);

export function createVehicles(ctx) {
  const list = [];
  const kinds = createKinds(ctx);
  const tankDrive = kinds.tankDrive;
  const runOver = createRunOver(ctx);
  let wasDriving = false;
  const low = ctx.quality.key === 'low', look = createDamageLook(ctx);


  let nextId = 1;
  const spawn = (sp) => {
    const v = kinds.spawn(sp, nextId++);
    if (sp.respawn) v.respawnTime = sp.respawn;               // Großschlacht: eigene Wiederkehrzeit je Fahrzeugart (vehicles/pool.js)
    if (sp.pool) applyBalance(v, sp.pool);                    // Großschlacht: Werte je Fahrzeugart (vehicles/balance.js)
    return v;
  };
  const spots = [];
  const takenBy = { A: [], B: [] };
  const teams = FEATURES.noVehicles ? [] : ['A', 'B'];   // map flag: dense street-fight maps (Industriestadt) have no parked jeeps / tanks
  const bigBattle = ctx.match.frontline && ctx.match.frontline.battle;   // Großschlacht (Havelheide): Fahrzeug-Pool statt Standard-Aufstellung (pool.js)
  for (const team of bigBattle ? [] : teams) {
    for (let i = 0; i < (low ? 1 : 2) + (MAP.size > 300 ? 1 : 0); i++) {   // the big Gebirge map gets one more jeep per team
      const s = findJeepSpot(ctx, team, takenBy[team]);
      takenBy[team].push(s);
      const sp = { team, x: s[0], z: s[1] };
      spots.push(sp); list.push(spawn(sp));
    }
  }

  // one battle tank per team (both maps), parked on flat ground near the base
  for (const team of bigBattle ? [] : teams) {
    const s = findTankSpot(ctx, team, takenBy[team]);
    takenBy[team].push([s.x, s.z]);
    const sp = { team, x: s.x, z: s.z, yaw: s.yaw, tank: true };
    spots.push(sp); list.push(spawn(sp));
  }

  function nearest(actor, maxDist = 3) {
    let best = null, bd = maxDist;
    for (const v of list) {
      if (v.dead || v.wreck) continue;
      if (v.driver && !v.canBoardSecond(actor)) continue;   // helicopter: second seat (door gun)
      const d = Math.hypot(v.body.position.x - actor.position.x, v.body.position.z - actor.position.z) - (v.reach || 0);
      if (d < bd && Math.abs(v.body.position.y - actor.position.y) < 3) { bd = d; best = v; }
    }
    return best;
  }

  function enter(v) {
    const pl = ctx.player;
    v.board(pl);
    pl.vehicle = v;
    pl.crouching = true; pl.height = 1.3;
    pl.sprinting = false; pl.moving = false;
    kinds.reset(v, pl);
    ctx.audio && ctx.audio.play('vehicle_door', null);
    ctx.events.emit('vehicleEnter', { vehicle: v, actor: pl });
  }

  /** Would a standing capsule at (x, gy, z) overlap a collider (other than the ground under it)? */
  function blocked(x, gy, z) {
    for (const yy of [gy + 0.55, gy + 1.3]) {
      ctx.physics.overlapSphere(x, yy, z, 0.4, _ov);
      for (const c of _ov) if (c.active && !(c.data && c.data.vehicle)) return true;
    }
    return false;
  }

  /** Put the occupant next to the jeep. silent = no door sound (vehicle is exploding). */
  function eject(actor, silent) {
    const v = actor.vehicle;
    if (!v) return;
    const b = v.body.position;
    _q.set(v.body.quaternion.x, v.body.quaternion.y, v.body.quaternion.z, v.body.quaternion.w);
    let px = b.x, py = b.y + 1.7, pz = b.z, found = false;       // last resort: on the roof
    for (const s of v.exitSidesFor ? v.exitSidesFor(actor) : actor.vehRole === 'pass' ? PASS_SIDES : (v.exitSides || SIDES)) {
      _v.set(s[0], 0, s[1]).applyQuaternion(_q);
      const x = b.x + _v.x, z = b.z + _v.z;
      // ground under the exit point: terrain, bridge decks, piers (not the river below them)
      const hit = ctx.physics.raycast(_a.set(x, b.y + 1.2, z), _down, 6, { actors: false, filter: noVeh });
      if (!hit) continue;
      const gy = hit.point.y;
      if (Math.abs(gy - b.y) > (v.isBoat ? 3.6 : 2.6) || (!v.isBoat && gy < MAP.waterLevel + 0.3)) continue;   // vom Boot auch ins Wasser
      if (!ctx.physics.lineOfSight(_c.set(b.x, b.y + 0.9, b.z), _v.set(x, gy + 1.0, z), noVeh)) continue;
      if (blocked(x, gy, z)) continue;
      px = x; py = gy + 0.05; pz = z; found = true;
      break;
    }
    void found;
    actor.position.set(px, py, pz);
    actor.velocity.set(v.body.velocity.x * 0.4, 0, v.body.velocity.z * 0.4);
    actor.vehicle = null;
    actor.height = PLAYER.height; actor.crouching = false;
    actor.pitch = 0; actor.yaw = v.yaw;
    v.leave(actor);
    if (ctx.audio) { if (actor.isPlayer) ctx.audio.engineStop(v.engineKey || 'jeep' + v.id); if (!silent) ctx.audio.play('vehicle_door', actor.isPlayer ? null : v.body.position, actor.isPlayer ? undefined : { volume: 0.5 }); }
    ctx.events.emit('vehicleExit', { vehicle: v, actor });
  }

  // round over: leave the vehicle so the normal player camera takes over again (bot crews too)
  ctx.events.on('matchEnd', () => { const pl = ctx.player; if (pl && pl.vehicle) eject(pl, true); crews.releaseAll(); });

  // explosions hurt jeeps a lot
  ctx.events.on('explosion', ({ position, radius, owner }) => {
    for (const v of list) {
      if (v.dead) continue;
      v.onExplosion(position, radius, owner);
    }
  });
  // driving is a bit protective: 30 % of damage is given back
  ctx.events.on('damage', ({ target, amount }) => {
    if (target && target.vehicle && target.health > 0 && amount > 0 && target.isPlayer) target.health = Math.min(target.maxHealth, target.health + amount * 0.3);
  });

  const crews = createCrews(ctx, { list, eject, fire: tankDrive.fire });

  /** Place a helicopter (tests, later maps / modes). Respawns at the same spot after its wreck has burnt out. */
  function spawnHeli(team, x, z, yaw = 0, respawn = 0, pool = false) {
    const s = findHeliSpot(ctx, x, z, yaw, spots);             // nearest dry, level, building-free spot (never inside a house or tree)
    if (s.moved < 0) return null;
    const sp = { team, x: s.x, z: s.z, yaw, heli: true, respawn, pool: pool ? 'heli' : null };
    spots.push(sp);
    const h = spawn(sp);
    list.push(h);
    return h;
  }

  /** Place a jet (runways of the map, tests, dev console). Respawns at the same spot 180 s after its wreck. */
  function spawnJet(team, x, z, yaw = 0) {
    const sp = { team, x, z, yaw, jet: true };
    spots.push(sp);
    const j = spawn(sp);
    list.push(j);
    return j;
  }

  /** Dev console: put an extra jeep or tank at a free spot chosen by the caller (respawns there after its wreck burnt out). */
  function spawnGround(kind, team, x, z, yaw = 0, respawn = 0, transporter = false, pool = false) {
    const sp = { team, x, z, yaw, tank: kind === 'tank', respawn, transporter, pool: pool ? (transporter ? 'transporter' : kind) : null };
    spots.push(sp);
    const v = spawn(sp);
    list.push(v);
    return v;
  }

  /** Boote liegen an den Ufern der Karte (battle-data.js BOATS) und kehren immer an ihren Liegeplatz zurück. */
  function spawnBoat(team, at, respawn) {
    const sp = { team, ...(at.yaw === undefined ? berth(ctx, at) : at), boat: true, respawn, pool: 'boat' };
    spots.push(sp); list.push(spawn(sp));
  }

  const physLod = createPhysLod(ctx, list, !!bigBattle);
  const seats = createSeatSwap(ctx, kinds);                    // F5..F8 / N: change seats (swap with bots)
  const poolRet = bigBattle ? createPoolReturn(ctx, { list, spots, spawn, battle: bigBattle }) : null;   // abandoned / sunk vehicles come back (pool-return.js)
  if (bigBattle) ctx.poolPlaced = placePool(ctx, bigBattle, { spawnGround, spawnHeli, spawnBoat });   // Großschlacht: 4 Jeeps, 2 Transporter, 3 Panzer, 2 Helis je Seite (nach Teamgröße)
  else for (const team of teams) for (const at of FEATURES.boats?.[team] || []) spawnBoat(team, at, RESPAWN);   // Inselkarte: Boote je Seite
  if (!bigBattle) placeHelis(ctx, spawnHeli);                             // map pads / Frontlinie: one helicopter per team
  placeJets(ctx, spawnJet);                                    // runways of the map (AIRFIELDS): one jet per team
  const warn = createWarn(ctx);                                // lock / missile warning of the player's aircraft

  return {
    list,
    spots,
    poolRet,
    physLod,
    nearest,
    spawnHeli,
    spawnJet,
    spawnGround,
    debugLook: (dt) => look.update(dt, list),
    eject,
    crews,
    seats,
    update(dt) {
      const pl = ctx.player, inp = ctx.input.state;
      if (!pl) return;
      tankDrive.updateShells(dt);
      physLod.update(dt);                                  // far ground vehicles: no wheel physics (phys-lod.js)
      for (let i = 0; i < list.length; i++) {
        const v = list[i];
        v.update(dt);
        if (v.wreck && v.deadT > (v.respawnTime || RESPAWN)) {
          const sp = spots[i];
          if (sp.pool) poolRet.repick(sp, v);                // Großschlacht: free parking place near the base (3-km map)
          else if (sp.tank && !spotUsable(ctx, sp)) {            // cratered since: park the new tank on fresh ground, never in a pit
            const others = spots.filter((o, k) => k !== i && o.team === sp.team).map((o) => [o.x, o.z]);
            Object.assign(sp, findTankSpot(ctx, sp.team, others));
          }
          if (sp.heli && !sp.pool && !heliSpotFree(ctx, sp.x, sp.z)) Object.assign(sp, findHeliSpot(ctx, sp.x, sp.z, sp.yaw, spots.filter((o, k) => k !== i)));
          v.dispose();
          list[i] = spawn(sp);
        }
      }
      look.update(dt, list);
      if (poolRet) poolRet.update(dt);                     // Großschlacht: abandoned / sunk vehicles return, waiting spots refill
      // drivers who died / match over
      if (pl.vehicle && ctx.match.over) eject(pl, true);
      if (pl.vehicle && (!pl.alive || pl.vehicle.wreck || pl.vehicle.dead && pl.vehicle.wreck)) eject(pl, true);
      if (inp.use && pl.alive && !ctx.match.over) {
        if (pl.vehicle) { if (!pl.vehicle.canExit || pl.vehicle.canExit(pl)) eject(pl); }
        else { const v = nearest(pl, 3); if (v) enter(v); }
      }
      for (let i = 0; i < list.length; i++) { const v = list[i]; if (v.driver && !v.driver.isPlayer && kinds.rams(v)) runOver(v, dt); }   // bot-driven: rams enemies
      crews.update(dt);
      if (pl.vehicle) { kinds.drive(dt, pl.vehicle, pl, inp); if (kinds.rams(pl.vehicle)) runOver(pl.vehicle, dt); wasDriving = true; }
      else if (wasDriving) { wasDriving = false; }
      seats.update(dt);
      warn.update(dt, pl.vehicle || null);
    },
    hudInfo() {
      const pl = ctx.player;
      const v = pl && pl.vehicle;
      return v ? kinds.hud(v) : null;
    },
  };
}
