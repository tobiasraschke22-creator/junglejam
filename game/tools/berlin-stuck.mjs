// Berlin check list (stuck detection), two parts, headless, game logic only (ctx.simulate, no rendering):
//  1. WALK: for every apartment block a player-style walker (same capsule physics as the player, walking speed, no jumping)
//     goes street -> front door -> room -> inner door -> corridor -> all stair flights up to the roof level.
//     Reports every building where it stops at a doorway or stair (with the waypoint, position and level).
//  2. BOTS: 6 bots (3 inside buildings, 3 on the street) get goals on upper floors of random buildings and run for 60 s of
//     game time. Reports every bot that stayed within 0.5 m for more than 10 s without a deliberate hold or target.
//
// Usage: node game/tools/berlin-stuck.mjs [--map berlin|berlin-hof|berlin-park|berlin-site|berlin-winter|berlin-spree] [--seconds 60] [--bots 6] [--only walk|bots] [--max 20]
// (--map: any Berlin-family map; the street start points of the bots are the non-climb waypoints of that map)
// Exit code 1 when anything is reported.
import { cli, openGame } from './lib.mjs';

const { opt } = cli();
const seconds = parseFloat(opt('seconds', '60')), nBots = parseInt(opt('bots', '6'), 10), only = opt('only', 'both'), maxList = parseInt(opt('max', '20'), 10);

/** In page: walker test for all apartment blocks. */
async function walkAll() {
  const { K } = await import('/js/destruct/b-city-wall.js');
  const g = window.__game, ph = g.physics, V = g.player.position.constructor, S = g.destruct._core;
  const out = [];
  const apts = S.objs.filter((o) => o.type === 'apt' && o.info);
  for (let bi = 0; bi < apts.length; bi++) {
    const o = apts[bi], { fc, zc, n } = o.info, w = o.p.w, d = o.p.d;
    const steps = o.parts.filter((p) => p.kind === 'step' && p.local.y < K.F0 + K.H);
    if (!steps.length) { out.push({ b: bi, x: o.x, z: o.z, style: o.p.style, why: 'no stairs found' }); continue; }
    const xa = Math.min(...steps.map((p) => p.local.x - p.size.x / 2)) + 0.01, zA0 = zc - K.CW / 2;
    const zF0 = zc + K.CW / 2 + K.WI;
    const entry = (x0) => [['street', x0, d / 2 + 2.5, 0], ['front door', x0, d / 2 - 0.2, 0], ['room', x0, zF0 + 0.8, 0], ['inner door', x0, zc + K.CW / 2 + K.WI / 2, 0], ['corridor', x0, zc, 0]];
    const wps = [['stair foot', xa + 1, zc, 0], ['stair foot 2', xa + 1, zA0 + 0.3, 0]];
    for (let k = 0; k < n; k++) {
      wps.push([`floor ${k} flight A`, xa + 1, zA0 - 2.45, k], [`floor ${k} landing`, xa + 2, zA0 - 3.4, k], [`floor ${k} landing 2`, xa + 3, zA0 - 3.4, k],
        [`floor ${k} flight B`, xa + 3, zA0 - 0.4, k], [`floor ${k + 1} corridor`, xa + 3, zA0 + 0.8, k + 1]);
      if (k < n - 1) wps.push([`floor ${k + 1} to stairs`, xa + 1, zA0 + 0.9, k + 1]);
    }
    const fmt = (body) => [+body.position.x.toFixed(1), +body.position.y.toFixed(2), +body.position.z.toFixed(1)];
    const walk = (body, list) => {                                      // -> null (ok) or { label, local, at, why }
      for (const [label, lx, lz, lvl] of list) {
        const t = o.toWorld(lx, 0, lz);
        let best = Infinity, since = 0;
        for (let s = 0; ; s++) {
          const dx = t.x - body.position.x, dz = t.z - body.position.z, dist = Math.hypot(dx, dz);
          if (dist < 0.35) break;
          if (dist < best - 0.2) { best = dist; since = s; }
          if (s - since > 45 || s > 400) return { label, local: [+lx.toFixed(1), +lz.toFixed(1)], at: fmt(body), dist: +dist.toFixed(2), why: 'stopped' };
          const sp = Math.min(4.6, dist * 30);
          body.velocity.x = (dx / dist) * sp; body.velocity.z = (dz / dist) * sp; body.velocity.y -= 18 / 30;
          ph.moveBody(body, 1 / 30);
        }
        if (label.includes('corridor') && lvl > 0) {                    // arrived upstairs: right level?
          const want = o.y + K.F0 + lvl * K.H;
          if (Math.abs(body.position.y - want) > 0.7) return { label, local: [+lx.toFixed(1), +lz.toFixed(1)], at: fmt(body), why: `wrong level (y ${body.position.y.toFixed(2)}, want ${want.toFixed(2)})` };
        }
      }
      return null;
    };
    let fail = null, blocked = 0;
    for (let di = 0; di < fc.length; di++) {                            // try the front doors in order, the first one that gets in is used
      const e = entry(fc[di]), p0 = o.toWorld(e[0][1], 0, e[0][2]);
      const body = { position: new V(p0.x, ph.heightAt(p0.x, p0.z) + 0.05, p0.z), velocity: new V(), radius: 0.4, height: 1.8, onGround: false };
      const f1 = walk(body, e.slice(1));
      if (f1) { blocked++; fail = { ...f1, label: `door ${di + 1}/${fc.length}: ${f1.label}` }; continue; }
      fail = walk(body, wps);                                           // inside: stairs up to the roof level
      break;
    }
    const base = { b: bi, x: +o.x.toFixed(1), z: +o.z.toFixed(1), style: o.p.style, floors: n };
    if (fail) out.push({ ...base, ...fail, problem: true });           // no door works, or the stairs stop the walker
    else if (blocked) out.push({ ...base, note: `${blocked} of ${fc.length} front door(s) blocked from outside (walker enters through another door)` });
  }
  return { buildings: apts.length, problems: out };
}

/** In page: bots test. */
async function botsRun(nBots, seconds) {
  const { K } = await import('/js/destruct/b-city-wall.js');
  const { setGoal } = await import('/js/ai/goals.js');
  const g = window.__game, S = g.ai.S, ph = g.physics, apts = g.destruct._core.objs.filter((o) => o.type === 'apt' && o.info);
  let seed = 12345;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const levelPos = (o, k) => { const p = o.toWorld(o.info.fc[0], 0, o.info.zc); return { x: p.x, z: p.z, y: o.y + K.F0 + k * K.H }; };
  const bots = g.ai.createBots({ A: 0, B: nBots });
  const { WAYPOINTS } = await import('/js/world/layout.js');
  const street = WAYPOINTS.filter((w) => !w.climb && Math.abs(w.x) < 100 && Math.abs(w.z) < 100).map((w) => [w.x, w.z]);
  const inside = Math.floor(nBots / 2);
  bots.forEach((b, i) => {
    let x, y, z;
    if (i < inside) { const o = apts[(i * 11 + 3) % apts.length], p = levelPos(o, 0); x = p.x; z = p.z; y = p.y + 0.05; }
    else { [x, z] = street[(i - inside) % street.length]; y = ph.heightAt(x, z) + 0.05; }
    b.spawn(x, y, z, 0); b.protectTimer = 1e9;
  });
  g.player.health = g.player.maxHealth = 1e9;
  const st = bots.map((b) => ({ b, ax: b.position.x, az: b.position.z, since: 0, flagged: false, goal: null, reached: 0, given: 0, timeouts: 0, maxY: 0, dist: 0, lx: b.position.x, lz: b.position.z }));
  const found = [];
  const dt = 0.5;
  for (let t = 0; t < seconds; t += dt) {
    for (const s of st) {
      const b = s.b;
      if (!b.alive) { s.since = t; s.ax = b.position.x; s.az = b.position.z; continue; }
      const G = s.goal;                                                                      // our goal: an upper floor of a random building
      if (G && Math.hypot(b.position.x - G.x, b.position.z - G.z) < 5 && Math.abs(b.position.y - G.y) < 1.8) { s.reached++; s.goal = null; }
      else if (G && t - G.t > 45) { s.goal = null; s.timeouts++; }
      else if (G && !b.goalActive && b.holdT <= 0) setGoal(b, G.x, G.z, 'push', S, G.y);   // the brain dropped it: re-issue
      if (!s.goal) {
        const o = apts[Math.floor(rnd() * apts.length)], k = 1 + Math.floor(rnd() * (o.info.n - 1)), p = levelPos(o, k);
        setGoal(b, p.x, p.z, 'push', S, p.y); s.goal = { x: p.x, z: p.z, y: p.y, t, k }; s.given++;
      }
      s.dist += Math.hypot(b.position.x - s.lx, b.position.z - s.lz); s.lx = b.position.x; s.lz = b.position.z;
      s.maxY = Math.max(s.maxY, b.position.y - ph.heightAt(b.position.x, b.position.z));
      if (Math.hypot(b.position.x - s.ax, b.position.z - s.az) > 0.5 || b.holdT > 0 || b.target) { s.ax = b.position.x; s.az = b.position.z; s.since = t; s.flagged = false; continue; }
      if (t - s.since > 10 && !s.flagged) {
        s.flagged = true;
        found.push({ bot: b.name, from: +s.since.toFixed(1), at: [+b.position.x.toFixed(1), +b.position.y.toFixed(2), +b.position.z.toFixed(1)], goal: s.goal && [+s.goal.x.toFixed(1), +s.goal.z.toFixed(1), 'floor ' + s.goal.k], mode: b.goalMode, stuckCount: b.stuckCount, hasPath: !!b.path });
      }
    }
    g.simulate(dt);
  }
  return { stuck: found, bots: st.map((s) => ({ name: s.b.name, alive: s.b.alive, walked: Math.round(s.dist), goals: s.given, reached: s.reached, timeouts: s.timeouts, maxHeight: +s.maxY.toFixed(1) })) };
}

const mapId = opt('map', 'berlin');
const g = await openGame({ query: `d=medium&t=3&q=low&map=${mapId}&m=sandbox` });
const lines = [];
let bad = 0;
try {
  if (!(await g.waitStart())) throw new Error('game did not start: ' + g.errors[0]);
  await g.page.evaluate(() => { window.__game.paused = true; });          // the frame loop must not move anything while we test
  if (only !== 'bots') {
    const r = await g.page.evaluate(`(${walkAll.toString()})()`);
    const probs = r.problems.filter((p) => p.problem), notes = r.problems.filter((p) => p.note);
    bad += probs.length;
    lines.push(`WALK: ${r.buildings} buildings, ${probs.length} problem(s), ${notes.length} note(s)`);
    for (const p of notes.slice(0, maxList)) lines.push(`  note: building #${p.b} ${p.style} (${p.x}, ${p.z}): ${p.note}`);
    for (const p of probs.slice(0, maxList)) lines.push(`  building #${p.b} ${p.style} (${p.x}, ${p.z}): ${p.why} at "${p.label}" local ${JSON.stringify(p.local)} pos ${JSON.stringify(p.at)}${p.dist ? ' ' + p.dist + ' m short' : ''}`);
  }
  if (only !== 'walk') {
    const r = await g.page.evaluate(`(${botsRun.toString()})(${nBots}, ${seconds})`);
    bad += r.stuck.length;
    lines.push(`BOTS: ${r.bots.length} bots, ${seconds} s game time, ${r.stuck.length} stuck (>10 s within 0.5 m)`);
    for (const s of r.stuck.slice(0, maxList)) lines.push(`  ${s.bot}: stationary from t=${s.from}s at ${JSON.stringify(s.at)} goal ${JSON.stringify(s.goal)} mode ${s.mode} stuckCount ${s.stuckCount} path ${s.hasPath}`);
    lines.push('  per bot: ' + r.bots.map((b) => `${b.name}${b.alive ? '' : '(dead)'} walked ${b.walked}m goals reached ${b.reached}/${b.goals} (timeout ${b.timeouts}) maxHeight ${b.maxHeight}m`).join(' | '));
  }
} catch (e) { lines.push('exception: ' + e.message.split('\n')[0]); bad++; }
for (const e of g.errors) { lines.push('console: ' + e.slice(0, 200)); bad++; }
await g.close();
console.log(`BERLIN-STUCK [${mapId}] ${bad ? 'FINDINGS ' + bad : 'OK'}\n` + lines.join('\n'));
process.exit(bad ? 1 : 0);
