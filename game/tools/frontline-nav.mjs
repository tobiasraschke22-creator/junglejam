// Frontlinie Nord navigation check (headless, game logic only): (1) chained path queries from both bases to the three posts and to
// every waypoint (partial paths are continued from their end, like a bot does); (2) a bot run in the Frontlinie mode that reports
// which posts get captured, how many bots reach each post and how many stand still. Exit code 1 when something is unreachable.
// Usage: NODE_PATH=$(npm root -g) node game/tools/frontline-nav.mjs [--map frontline-nord] [--seconds 180] [--team 8]
import { cli, openGame } from './lib.mjs';

const { opt } = cli();
const mapId = opt('map', 'frontline-nord'), seconds = parseFloat(opt('seconds', '180')), team = opt('team', '8');

/** In page: chained pathfinding from every base to every post / waypoint. */
function pathCheck() {
  const g = window.__game, nav = g.ai.S.nav, out = { ok: [], bad: [] };
  const { BASES, FLAGS, WAYPOINTS } = g.__layout;
  const targets = [...FLAGS.map((f) => ({ id: 'post ' + f.name, x: f.x, z: f.z })), ...WAYPOINTS.map((w) => ({ id: 'wp ' + w.id, x: w.x, z: w.z }))];
  for (const k of ['A', 'B']) {
    for (const t of targets) {
      let x = BASES[k].x, z = BASES[k].z, y = g.physics.heightAt(x, z), len = 0, steps = 0, done = false, ms = 0;
      for (; steps < 60 && !done; steps++) {
        const t0 = performance.now(), p = nav.findPath(x, z, y, t.x, t.z, undefined);
        ms += performance.now() - t0;
        if (!p || p.length < 2) break;
        const ex = p[p.length - 2], ez = p[p.length - 1];
        len += Math.hypot(ex - x, ez - z);
        x = ex; z = ez; y = p.h ? p.h[p.h.length - 1] : g.physics.heightAt(x, z);
        if (Math.hypot(t.x - x, t.z - z) < 6) done = true;
      }
      (done ? out.ok : out.bad).push({ from: k, to: t.id, len: Math.round(len), steps, ms: Math.round(ms) });
    }
  }
  return out;
}

const g = await openGame({ query: `d=medium&t=${team}&q=low&map=${mapId}&m=frontlinie` });
let bad = 0;
try {
  if (!(await g.waitStart())) throw new Error('game did not start: ' + g.errors[0]);
  await g.page.evaluate(async () => { window.__game.__layout = await import('/js/world/layout.js'); });
  const r = await g.page.evaluate(pathCheck);
  console.log(`paths: ${r.ok.length} ok, ${r.bad.length} not reached`);
  for (const b of r.bad) console.log('  NOT REACHED', JSON.stringify(b));
  const longest = [...r.ok].sort((a, b) => b.len - a.len)[0];
  if (longest) console.log('  longest ok', JSON.stringify(longest), ' total search ms', r.ok.reduce((s, v) => s + v.ms, 0));
  bad += r.bad.length;

  const run = await g.page.evaluate((sec) => {
    const c = window.__game, near = {}, still = {};
    const posts = c.match.frontline.posts;
    for (const p of posts) near[p.name] = new Set();
    let ticks = 0;
    const last = new Map();
    for (let s = 0; s < sec; s += 5) {
      c.simulate(5);
      ticks++;
      for (const a of c.match.actors) {
        if (!a.alive || a.isPlayer) continue;
        for (const p of posts) if (Math.hypot(a.position.x - p.x, a.position.z - p.z) < 20) near[p.name].add(a.id ?? a.name);
        const l = last.get(a);
        if (l && Math.hypot(l[0] - a.position.x, l[1] - a.position.z) < 0.6) still[a.name] = (still[a.name] || 0) + 1;
        last.set(a, [a.position.x, a.position.z]);
      }
    }
    return {
      posts: posts.map((p) => `${p.name}:${p.owner || '-'}(${p.progress.toFixed(2)})`).join(' '),
      reached: Object.fromEntries(Object.entries(near).map(([k, v]) => [k, v.size])),
      stillMax: Math.max(0, ...Object.values(still)), stillBots: Object.keys(still).length, ticks,
      stuck: c.match.actors.filter((a) => still[a.name] >= 8).map((a) => `${a.name} ${a.team} at ${a.position.x.toFixed(0)},${a.position.z.toFixed(0)} still ${still[a.name]}x5s goal ${a.goal ? a.goal.mode : '-'}`),
      score: { ...c.match.score }, kills: c.match.actors.reduce((s, a) => s + (a.kills || 0), 0),
    };
  }, seconds);
  console.log('bot run', JSON.stringify(run));
  if (Object.values(run.reached).some((v) => v === 0)) { console.log('  a post was never visited by any bot'); bad++; }
} finally {
  if (g.errors.length) console.log('errors:\n' + g.errors.slice(0, 10).join('\n'));
  await g.close();
}
process.exit(bad ? 1 : 0);
