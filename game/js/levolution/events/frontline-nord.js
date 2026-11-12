// Frontlinie Nord (map frontline-nord): three levolution moments, each once per round, in random order, 150 s apart (the first after
// 200 s of match time): the south timber bridge breaks (fords stay), a grain silo collapses on the farmland (dust, debris, crush damage),
// the water tower falls into the town houses. German banner for each. No score for anyone, an error ends only the sub-event.
// Test: ctx.levoEvent.trigger('bridge' | 'silo' | 'tower') runs just that one now, trigger('all') all three 8 s apart, trigger() the normal plan.
import { shuffle } from './common.js';
import { createBridgeEvent } from './fl-bridge.js';
import { createStructureEvent } from './fl-structures.js';

const GAP = 150;

export function create(ctx, H) {
  const make = {
    bridge: { title: 'BRÜCKE BRICHT EIN!', build: () => createBridgeEvent(ctx, H) },
    silo: { title: 'SILO STÜRZT EIN!', build: () => createStructureEvent(ctx, H, 'silo') },
    tower: { title: 'WASSERTURM STÜRZT!', build: () => createStructureEvent(ctx, H, 'watertower') },
  };
  let plan = [], t = 0, running = [], warned = false;
  const fail = (id, e) => { if (!warned) { warned = true; console.error(`[levolution:frontline-nord:${id}]`, e); } };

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
