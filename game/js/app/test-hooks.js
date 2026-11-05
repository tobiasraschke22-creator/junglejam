// Test mode (?test): window.__game = ctx and a fast headless simulate() that advances game logic without rendering.
export function installTestHooks(ctx) {
  window.__game = ctx;
  ctx.simulate = (seconds, step = 1 / 30) => {
    const n = Math.round(seconds / step);
    for (let i = 0; i < n && !ctx.match.over; i++) {
      ctx.time += step;
      ctx.player.update(step, ctx);
      ctx.ai.update(step);
      ctx.weapons.update(step);
      ctx.classes.update(step);
      ctx.gameplay?.update(step);
      ctx.destruct.update(step);
      ctx.rb.update(step);
      ctx.levolution?.update(step);
      ctx.levoEvent?.update(step);
      ctx.vehicles.update(step);
      ctx.match.update(step);
      ctx.input.endFrame();
    }
    return { time: ctx.time, score: { ...ctx.match.score } };
  };
}
