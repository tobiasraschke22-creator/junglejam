// Queued path searches with a per-tick expansion budget (deterministic: counted nodes, not milliseconds).
// One request per bot; one search runs at a time and carries on in the next tick when the tick's budget is used up,
// so the load per tick is bounded (about TICK_BUDGET * 1-3 us on a phone class CPU) and a long search is never cut short.
export const TICK_BUDGET = 1000;      // node expansions per update (A* ~1-3 us each, about 1.5-3.5 ms)
export const SEARCH_FIXED = 40;       // cost charged for starting a search (start nodes, goal lookup, string pulling)

export class PathService {
  constructor(nav, tickBudget = TICK_BUDGET) {
    this.nav = nav;
    this.tickBudget = tickBudget;
    this.queue = [];
    this.job = null;                  // { bot, req, gen } search in progress (paused between ticks)
  }

  request(bot, gx, gz, gy) {
    bot.pathReq = { gx, gz, gy };
    if (!bot.pathQueued) { bot.pathQueued = true; this.queue.push(bot); }   // pathQueued stays true while the search runs
  }

  _next() {
    while (this.queue.length) {
      const bot = this.queue.shift();
      if (bot.pathReq && bot.alive) return bot;
      bot.pathQueued = false;
    }
    return null;
  }

  update() {
    const nav = this.nav;
    let budget = this.tickBudget;
    while (budget > 0) {
      let job = this.job;
      if (job && (!job.bot.alive || job.bot.pathReq !== job.req)) {          // bot died or asked for another goal
        if (job.bot.alive) this.queue.push(job.bot); else job.bot.pathQueued = false;
        job = this.job = null;
      }
      if (!job) {
        const bot = this._next();
        if (!bot) return;
        const req = bot.pathReq;
        job = this.job = { bot, req, gen: nav.pathGen(bot.position.x, bot.position.z, bot.position.y, req.gx, req.gz, req.gy) };
        budget -= SEARCH_FIXED;
      }
      nav.budget = budget;
      const r = job.gen.next();
      budget = nav.budget;
      if (!r.done) return;                                                  // paused: carries on next tick
      const { bot, req } = job;
      this.job = null;
      bot.pathQueued = false;
      bot.pathReq = null;
      bot.setPath(r.value, req.gx, req.gz);
    }
  }
}
