// Destruction credit for the career: which vehicles / buildings the player destroyed.
// Vehicles: a wreck whose last attacker is the player (polled, wrecks are set in vehicles/*). Buildings and city cars: destruct/core-break.js emits
// 'partDestroyed' { obj, attacker } for parts the player broke; an object counts once when half of its parts are gone (also by the collapse that follows).
import { BUILDING_TYPES, VEHICLE_OBJ_TYPES } from './rewards.js';

const CHECK_EVERY = 0.6;    // s
const MIN_PARTS = 8;

/** onVehicle(v) / onBuilding(obj) are called once per destroyed vehicle / building (a car prop counts as a vehicle). */
export function createWorldWatch(ctx, onVehicle, onBuilding) {
  const touched = new Set(), seen = new WeakSet(), done = new WeakSet();
  let acc = 0;
  ctx.events.on('partDestroyed', (e) => {
    const o = e && e.obj;
    if (o && !done.has(o) && o.parts && o.parts.length >= MIN_PARTS && (BUILDING_TYPES.has(o.type) || VEHICLE_OBJ_TYPES.has(o.type))) touched.add(o);
  });
  return {
    reset() { touched.clear(); },
    update(dt) {
      acc += dt;
      if (acc < CHECK_EVERY) return;
      acc = 0;
      const me = ctx.player;
      for (const v of (ctx.vehicles && ctx.vehicles.list) || []) {
        if (!v.wreck || seen.has(v)) continue;
        seen.add(v);
        const a = typeof v.killer === 'function' ? v.killer() : null;
        if (a && a.isPlayer && v.team && me && v.team !== me.team) onVehicle(v);
      }
      for (const o of touched) {
        let alive = 0;
        for (const p of o.parts) if (p.alive) alive++;
        if (alive > o.parts.length / 2) continue;
        touched.delete(o); done.add(o);
        if (VEHICLE_OBJ_TYPES.has(o.type)) onVehicle(o); else onBuilding(o);
      }
    },
  };
}
