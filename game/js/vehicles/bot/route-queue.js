// Bot driving: time-sliced route requests (Bauplan 19 E13). A route search on the 3-km maps takes 60-160 ms, so it never runs in one go:
// the queue holds the searches of the crews (one at a time) and gives each tick at most ~1.5 ms to the head of the queue.
// request(kind, sx, sz, gx, gz, done) -> done(route | null) is called from update() once the search has finished.
import { MAP } from '../../config.js';
import { routeGen, makeScratch } from './route.js';

const BUDGET_MS = 1.5;      // per tick for all route work
const MAX_JOBS = 4;         // pending requests (extra requests are refused, the assignment pass asks again a second later)

export function createRouteQueue(ctx) {
  const jobs = [], clock = { until: 0 };
  let scratch = null;
  return {
    get length() { return jobs.length; },
    /** false = queue full. */
    request(kind, sx, sz, gx, gz, done) {
      if (jobs.length >= MAX_JOBS) return false;
      jobs.push({ args: [kind, sx, sz, gx, gz], done, gen: null });
      return true;
    },
    update() {
      if (!jobs.length) return;
      const job = jobs[0];
      if (!scratch) scratch = makeScratch(Math.ceil(MAP.size / 5));
      if (!job.gen) job.gen = routeGen(ctx, ...job.args, scratch, clock);
      clock.until = performance.now() + BUDGET_MS;
      const r = job.gen.next();
      if (r.done) { jobs.shift(); job.done(r.value); }
    },
    /** Drop all searches; each caller hears done(undefined) = aborted (not "no route"). */
    clear() { for (const j of jobs.splice(0)) try { j.done(undefined); } catch (e) { console.warn(e); } },
  };
}
