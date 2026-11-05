// Runs one map event: arms it, fires it once per round (fixed time after the start, or when the event triggers itself),
// shows the German banner and never lets an error reach the game loop.
//   module.create(ctx, H) -> { delay (s of match time), title, start(), update(dt) -> true when finished, [finish()] }
//   H = { ctx, fx, trigger(), banner(text), shake(amp, dur, at), phase }
//   ctx.levoEvent = { id, phase: 'armed'|'running'|'done', trigger(), update(dt), ev }
import { sharedFx, v3 } from './common.js';

export function createRunner(ctx, id, mod) {
  const { fx, own } = sharedFx(ctx);
  const R = { id, phase: 'armed', time: 0, ev: null };
  let failed = false;
  const fail = (e) => {
    if (!failed) { failed = true; console.error(`[levolution:${id}]`, e); }
    R.phase = 'done';
  };
  const H = {
    ctx, fx,
    get phase() { return R.phase; },
    trigger: (...a) => R.trigger(...a),
    banner: (text) => fx.banner(text),
    shake: (amp, dur, at, reach) => fx.shake(amp, dur, at ? v3(at.x, at.y ?? 0, at.z) : null, reach),
  };
  try { R.ev = mod.create(ctx, H); } catch (e) { fail(e); }

  R.trigger = (arg) => {
    if (R.phase !== 'armed' || !R.ev) return false;
    R.phase = 'running';
    try {
      R.ev.start(arg);
      if (R.ev.title) fx.banner(R.ev.title);
      ctx.events.emit('levolution', { type: id, phase: 'start' });
    } catch (e) { fail(e); return false; }
    return true;
  };

  R.update = (dt) => {
    if (own) fx.update(dt);
    if (R.phase === 'armed') {
      R.time += dt;
      if (R.ev && R.time >= (R.ev.delay ?? 200)) R.trigger();
      return;
    }
    if (R.phase !== 'running') return;
    try {
      if (R.ev.update(dt) === true) {
        R.phase = 'done';
        R.ev.finish?.();
        ctx.events.emit('levolution', { type: id, phase: 'end' });
      }
    } catch (e) { fail(e); }
  };
  return R;
}
