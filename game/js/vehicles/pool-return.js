// Vehicle pool of the big battle: keeps the number of vehicles per side stable (Bauplan 19 E11).
// Destroyed vehicles already come back through vehicles/index.js (wreck + waiting time). This module handles the others, which used to be lost for
// good: a vehicle that is ABANDONED (nobody inside for 60 s, far from its parking spot, no team mate within 90 m) or SUNK (in water deeper than
// 1.3 m for 6 s) is taken out and put back on its parking spot after half the normal waiting time of its type (battle-rules.js `respawn`).
//   createPoolReturn(ctx, { list, spots, spawn, battle }) -> { stats, pending, update(dt), repick(sp, self) }
import { findPoolSpot, poolSpotOk } from './pool-spots.js';
import { findHeliSpot } from './heli/spot.js';
import { waterDepth } from './bot/terrain.js';
import { ABANDON } from './balance.js';

const occupied = (v) => !!(v.driver || v.passenger || (v.cargo && v.cargo.some(Boolean)));

export function createPoolReturn(ctx, { list, spots, spawn, battle }) {
  const pending = [];                              // { sp, t }: parking spot waiting for its vehicle to come back
  const stats = { abandoned: 0, sunk: 0, returned: 0 };
  let acc = 0;

  /** Nobody of the vehicle's team (alive) within `r` metres? */
  function lonely(v, r) {
    const p = v.body.position;
    for (const a of ctx.match.actors) {
      if (!a.alive || a.team !== v.team || a === v.driver) continue;
      if (Math.abs(a.position.x - p.x) < r && Math.abs(a.position.z - p.z) < r && Math.hypot(a.position.x - p.x, a.position.z - p.z) < r) return false;
    }
    return true;
  }

  /** Take v out of the game; its parking spot gets a new vehicle after the waiting time. */
  function recall(v, why) {
    const i = list.indexOf(v), sp = spots[i];
    if (i < 0 || !sp) return;
    stats[why]++;
    v.dead = true; v.wreck = true; v.recalled = true;                        // bots that still hold a reservation drop it (walkStep checks wreck)
    if (ctx.audio) ctx.audio.engineStop(v.engineKey || 'jeep' + v.id);
    v.dispose();
    list.splice(i, 1); spots.splice(i, 1);
    const wait = (battle.pool.respawn[sp.pool] || 60) * ABANDON.waitFactor;
    pending.push({ sp, t: wait });
  }

  /** The spot of a vehicle that is about to return: keep it when free, else the nearest free parking place (self = the old vehicle, ignored). */
  function repick(sp, self) {
    if (sp.boat) return;
    const others = list.filter((o) => o !== self && !o.isJet);
    if (sp.heli) {
      const s = findHeliSpot(ctx, sp.x, sp.z, sp.yaw, others.filter((o) => o.isHeli).map((o) => ({ x: o.body.position.x, z: o.body.position.z })));
      if (s.moved >= 0) Object.assign(sp, { x: s.x, z: s.z });
      return;
    }
    const near = others.some((o) => Math.hypot(o.body.position.x - sp.x, o.body.position.z - sp.z) < 7);
    const kind = sp.tank ? 'tank' : 'jeep';
    if (!near && poolSpotOk(ctx, kind, sp.x, sp.z, sp.yaw, battle.data.GROUND)) return;
    const s = findPoolSpot(ctx, sp.team, kind, others.map((o) => [o.body.position.x, o.body.position.z]), battle.data.GROUND);
    Object.assign(sp, { x: s.x, z: s.z, yaw: s.yaw });
  }

  function check(step) {
    for (let i = list.length - 1; i >= 0; i--) {
      const v = list[i], sp = spots[i];
      if (!sp || !sp.pool || v.isJet) continue;
      if (v.dead || v.wreck || occupied(v) || v.reserved || (ctx.player && ctx.player.vehicle === v)) { v.emptyT = 0; v.sunkT = 0; continue; }
      const p = v.body.position;
      v.emptyT = Math.hypot(p.x - sp.x, p.z - sp.z) > ABANDON.away ? (v.emptyT || 0) + step : 0;          // counts only while parked away from its spot
      if (!v.isHeli && !v.isBoat) {
        v.sunkT = waterDepth(ctx, p.x, p.z) > ABANDON.sunkDepth ? (v.sunkT || 0) + step : 0;
        if (v.sunkT > ABANDON.sunkTime) { recall(v, 'sunk'); continue; }
      }
      if (v.emptyT > ABANDON.empty && (v.isHeli ? v.grounded : true) && lonely(v, ABANDON.mates)) recall(v, 'abandoned');
    }
  }

  return {
    stats, pending, repick,
    update(dt) {
      for (let k = pending.length - 1; k >= 0; k--) {
        const e = pending[k];
        e.t -= dt;
        if (e.t > 0) continue;
        pending.splice(k, 1);
        repick(e.sp, null);
        list.push(spawn(e.sp)); spots.push(e.sp); stats.returned++;
      }
      acc += dt;
      if (acc >= ABANDON.check) { check(acc); acc = 0; }
    },
  };
}
