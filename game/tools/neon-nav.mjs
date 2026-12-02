// Neonviertel navigation check (headless, game logic only): (1) chained path queries from both bases to the three flags, every
// waypoint, the U-Bahn hall floor, the Hochbahn deck and every roof of the 36 blocks; (2) a conquest run with bots that reports which
// levels the bots really use (hall, deck, upper floors, roofs), who stands still and how the flags change hands.
// Usage: NODE_PATH=$(npm root -g) node game/tools/neon-nav.mjs [--seconds 180] [--team 8] [--diff hard]
import { cli, openGame } from './lib.mjs';

const { opt } = cli();
const seconds = parseFloat(opt('seconds', '180')), team = opt('team', '8'), diff = opt('diff', 'hard');

function pathCheck() {
  const g = window.__game, nav = g.ai.S.nav, out = { ok: [], bad: [] }, { BASES, FLAGS, WAYPOINTS } = g.__layout, S = g.destruct._core;
  const targets = [...FLAGS.map((f) => ({ id: 'flag ' + f.name, x: f.x, z: f.z })), ...WAYPOINTS.map((w) => ({ id: 'wp ' + w.id, x: w.x, z: w.z })),
    { id: 'hall floor', x: 6, z: 6, y: -3.7 }, { id: 'hall floor W', x: -7, z: -5, y: -3.7 }, { id: 'deck N', x: 0, z: 45, y: 6.4 }, { id: 'deck far', x: 0, z: 70, y: 6.4 },
    ...S.objs.filter((o) => o.type === 'apt').map((o, i) => ({ id: 'roof ' + i + ' (' + Math.round(o.x) + ',' + Math.round(o.z) + ')', x: o.x + (o.p.w / 2 - 3) * o.c, z: o.z - (o.p.w / 2 - 3) * o.s, y: 0.25 + o.p.floors * 3.2 }))];
  for (const k of ['A', 'B']) for (const t of targets) {
    let x = BASES[k].x, z = BASES[k].z, y = g.physics.heightAt(x, z), steps = 0, done = false;
    for (; steps < 40 && !done; steps++) {
      const p = nav.findPath(x, z, y, t.x, t.z, t.y);
      if (!p || p.length < 2) break;
      x = p[p.length - 2]; z = p[p.length - 1]; y = p.h ? p.h[p.h.length - 1] : g.physics.heightAt(x, z);
      if (Math.hypot(t.x - x, t.z - z) < 4 && (t.y === undefined || Math.abs(y - t.y) < 1.6)) done = true;
    }
    (done ? out.ok : out.bad).push({ from: k, to: t.id, steps });
  }
  return out;
}

const g = await openGame({ query: `d=${diff}&t=${team}&q=low&map=urban-neon&m=conquest` });
let bad = 0;
try {
  if (!(await g.waitStart())) throw new Error('game did not start: ' + g.errors[0]);
  await g.page.evaluate(async () => { window.__game.__layout = await import('/js/world/layout.js'); });
  const r = await g.page.evaluate(pathCheck);
  console.log(`paths: ${r.ok.length} ok, ${r.bad.length} not reached`);
  for (const b of r.bad) console.log('  NOT REACHED', JSON.stringify(b));
  bad += r.bad.length;
  const run = await g.page.evaluate((sec) => {
    const c = window.__game, seen = { hall: new Set(), deck: new Set(), upper: new Set(), roof: new Set() }, still = {}, last = new Map();
    for (let s = 0; s < sec; s += 5) {
      c.simulate(5);
      for (const a of c.match.actors) {
        if (!a.alive || a.isPlayer) continue;
        const y = a.position.y, hx = Math.abs(a.position.x) < 11 && Math.abs(a.position.z) < 17, n = a.name;
        if (y < -2 && hx) seen.hall.add(n); else if (y > 5.5 && Math.abs(a.position.x) < 6 && a.position.z > 12) seen.deck.add(n); else if (y > 11) seen.roof.add(n); else if (y > 3) seen.upper.add(n);
        const l = last.get(a);
        if (l && Math.hypot(l[0] - a.position.x, l[1] - a.position.z) < 0.6) still[n] = (still[n] || 0) + 1;
        last.set(a, [a.position.x, a.position.z]);
      }
    }
    return {
      flags: c.match.conquest.flags.map((f) => `${f.id}:${f.owner || '-'}(${f.progress.toFixed(2)})`).join(' '),
      levels: Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, v.size])),
      stuck: c.match.actors.filter((a) => still[a.name] >= 8).map((a) => `${a.name} ${a.team} at ${a.position.x.toFixed(0)},${a.position.y.toFixed(1)},${a.position.z.toFixed(0)} still ${still[a.name]}x5s goal ${a.goalMode || '-'}`),
      kills: c.match.actors.reduce((s, a) => s + (a.kills || 0), 0), tickets: { ...c.match.conquest.tickets },
    };
  }, seconds);
  console.log('bot run', JSON.stringify(run));
  if (run.stuck.length) bad++;
} finally {
  if (g.errors.length) console.log('errors:\n' + g.errors.slice(0, 10).join('\n'));
  await g.close();
}
process.exit(bad ? 1 : 0);
