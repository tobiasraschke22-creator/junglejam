// Frontlinie Bot-Dynamik (headless, nur Spiellogik): misst in N s Simulationszeit, wann das Sprengziel gelegt wird,
// wie oft Stuetzpunkte den Besitzer wechseln, wie viele Bots in Fahrzeugen/Helikoptern sitzen. Exit 1 bei Fehlern.
// Usage: NODE_PATH=$(npm root -g) node game/tools/frontline-sab.mjs [--map gebirge] [--seconds 420] [--team 16] [--d hard]
import { cli, openGame } from './lib.mjs';
const { opt } = cli();
const mapId = opt('map', 'gebirge'), seconds = parseFloat(opt('seconds', '420')), team = opt('team', '16'), d = opt('d', 'hard');
const g = await openGame({ query: `d=${d}&t=${team}&q=low&map=${mapId}&m=frontlinie&cls=assault` });
let bad = 0;
try {
  if (!(await g.waitStart())) throw new Error('start: ' + g.errors[0]);
  const r = await g.page.evaluate((sec) => {
    const c = window.__game, fl = c.match.frontline, ev = c.events;
    const out = { armed: [], detonated: [], defused: [], spawned: [], owner: [], veh: [], dist: [] };
    ev.on('sabotageSpawned', (e) => out.spawned.push([Math.round(c.time), e.post.id]));
    ev.on('sabotageArmed', (e) => out.armed.push([Math.round(c.time), e.post.id, e.team]));
    ev.on('sabotageDetonated', (e) => out.detonated.push(Math.round(c.time)));
    ev.on('sabotageDefused', (e) => out.defused.push(Math.round(c.time)));
    ev.on('flagCaptured', (e) => out.owner.push([Math.round(c.time), e.flag ? e.flag.id : (e.post ? e.post.id : '?'), e.team]));
    const t0 = c.time;
    for (let s = 0; s < sec; s += 10) {
      c.simulate(10);
      const S = fl.sabotage;
      const bots = c.ai.bots.filter((b) => b.alive);
      const inVeh = bots.filter((b) => b.vehicle).length;
      const heli = bots.filter((b) => b.vehicle && b.vehicle.kind === 'heli').length;
      let nd = null;
      if (S.active) { const a = bots.filter((b) => b.team === S.attacker).map((b) => Math.hypot(b.position.x - S.x, b.position.z - S.z)).sort((x, y) => x - y); nd = Math.round(a[0] ?? -1); }
      const O = c.ai.S.orders, ord = ['A', 'B'].map((tm) => fl.squads.list[tm].map((q) => { const o = O.squadOrder(q.key); return o ? (o.kind[0] + (o.post ? o.post.id : '?')) : '.'; }).join('')).join('/');
      const cnt = fl.posts.map((p) => p.id + (p.owner || '-') + p.count.A + ':' + p.count.B + '@' + Math.round(p.progress * 100)).join(' ');
      out.veh.push([Math.round(c.time - t0), inVeh, heli, S.active ? (S.armed ? 'ARM' : 'act') + ':' + nd : '-', cnt, ord]);
    }
    out.score = { ...c.match.score }; out.over = c.match.over;
    return out;
  }, seconds);
  console.log(JSON.stringify({ spawned: r.spawned, armed: r.armed, detonated: r.detonated, defused: r.defused, owner: r.owner, score: r.score, over: r.over }));
  console.log('t,vehBots,heliBots,sab:nearestAttackerM,owners'); for (const v of r.veh) console.log(v.join(','));
  if (!r.armed.length) { console.log('FAIL: Ladung nie gelegt'); bad++; }
} finally {
  if (g.errors.length) { console.log('errors:\n' + g.errors.slice(0, 10).join('\n')); bad++; }
  await g.close();
}
process.exit(bad ? 1 : 0);
