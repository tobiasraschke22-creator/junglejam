// Havelheide (map havelheide): four levolution moments, each once per round in random order, 150 s apart (the first after 200 s of match time),
// each with its own German banner: the Foerderbruecke collapses into the pit, the lock gate breaks and floods the canal meadow, a wind turbine
// buckles, the Strassenbruecke breaks (shared with frontline-nord: events/fl-bridge.js). No score for anyone, an error ends only the sub-event.
// Test: ctx.levoEvent.trigger('conveyor' | 'lock' | 'wind' | 'bridge') runs just that one now, trigger('all') all four 8 s apart, trigger() the normal plan.
import { shuffle } from './common.js';
import { createBridgeEvent } from './fl-bridge.js';
import { createConveyorEvent } from './hv-conveyor.js';
import { createLockEvent } from './hv-lock.js';
import { createWindEvent } from './hv-wind.js';

const GAP = 150;

export function create(ctx, H) {
  const make = {
    conveyor: { title: 'FÖRDERBRÜCKE STÜRZT EIN!', build: () => createConveyorEvent(ctx, H) },
    lock: { title: 'SCHLEUSENTOR BRICHT!', build: () => createLockEvent(ctx, H) },
    wind: { title: 'WINDRAD KNICKT UM!', build: () => createWindEvent(ctx, H) },
    bridge: { title: 'BRÜCKE BRICHT EIN!', build: () => createBridgeEvent(ctx, H) },
  };
  let plan = [], t = 0, running = [], warned = false;
  const fail = (id, e) => { if (!warned) { warned = true; console.error(`[levolution:havelheide:${id}]`, e); } };

  function launch(id) {
    let sub = null;
    try {
      sub = make[id].build();
      if (!sub) return;
      sub.start();
      H.banner(make[id].title);
      running.push({ id, sub });
    } catch (e) { fail(id, e); }
  }

  return {
    delay: 200,
    // no `title`: every sub-event shows its own banner
    start(arg) {
      const ids = Object.keys(make);
      if (arg && make[arg]) plan = [[arg, 0]];
      else if (arg === 'all') plan = ids.map((id, i) => [id, i * 8]);
      else plan = shuffle(ids).map((id, i) => [id, i * GAP]);
    },
    update(dt) {
      t += dt;
      while (plan.length && t >= plan[0][1]) launch(plan.shift()[0]);
      running = running.filter((r) => {
        try { return r.sub.update(dt) !== true; } catch (e) { fail(r.id, e); return false; }
      });
      return !plan.length && !running.length;
    },
  };
}
