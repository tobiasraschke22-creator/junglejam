// Altstadt house check (map urban-altstadt), headless, game logic only:
//  1. WALK: per enterable house ('orhouse') a player-style walker (capsule physics, walking speed) goes street -> door -> hall -> stair foot ->
//     every flight (switchback: landing, around the next flight, foot) -> roof -> over every plank bridge to the neighbouring roof.
//  2. NAV: the bot path service (nav.findPath) must reach the landing of every storey, the roof and the far end of every plank from the street.
//  3. BOTS (--only bots): N bots get goals on upper floors / roofs of random houses and run for --seconds of game time; reports bots that stay
//     within 0.5 m for more than 10 s without a hold or target (stuck) and how many goals they reached.
// Usage: NODE_PATH=$(npm root -g) node game/tools/altstadt-walk.mjs [--map urban-altstadt] [--only walk|nav|bots] [--max 12] [--seconds 60] [--bots 6]
// Exit code 1 when anything is reported.
import { cli, openGame } from './lib.mjs';

const { opt } = cli();
const seconds = parseFloat(opt('seconds', '60')), nBots = parseInt(opt('bots', '6'), 10);
const mapId = opt('map', 'urban-altstadt'), only = opt('only', 'both'), maxList = parseInt(opt('max', '12'), 10);

async function check(mode) {
  const g = window.__game, ph = g.physics, V = g.player.position.constructor, S = g.destruct._core, nav = g.ai.S.nav;
  const H = 2.8, bad = [], blds = S.objs.filter((o) => o.type === 'orhouse' && o.info);
  const fmt = (b) => [+b.position.x.toFixed(1), +b.position.y.toFixed(2), +b.position.z.toFixed(1)];
  for (let bi = 0; bi < blds.length; bi++) {
    const o = blds[bi], I = o.info, st = I.storeys, zf = I.d / 2, zk = I.zk, zs = I.zs;
    const wps = [['street', I.xd, zf + 2.6, 0], ['door', I.xd, zf - 0.3, 0], ['hall', I.xd, I.zc, 0], ['foot2', I.xa - 0.4, zs + 1.2, 0], ['foot', I.xa - 0.4, zs, 0]];
    for (let k = 0; k < st; k++) {
      wps.push([`mid${k}`, I.xa + 3, zk[k], 0], [`top${k + 1}`, I.xend + 0.35, zk[k], k + 1]);
      if (k + 1 < st) wps.push([`around${k}`, I.xend + 0.4, zs + 3.6, k + 1], [`around${k}b`, I.xa - 0.5, zs + 3.6, k + 1], [`foot${k + 1}`, I.xa - 0.5, zk[k + 1], k + 1]);
    }
    wps.push(['roof', I.xend + 1.2, zs + 3.6, st]);
    const nodes = [];
    for (let k = 0; k < st; k++) nodes.push([`top${k + 1}`, I.xend + 0.35, zk[k], k + 1]);
    nodes.push(['roof', I.xend + 1.2, zs + 3.6, st]);
    const roofY = o.y + I.F0 + st * H;
    const planks = (o.p.planks || []).map((p) => ({ a: [p.ax, p.az], b: [p.bx, p.bz] }));
    if (mode !== 'nav') {
      const p0 = o.toWorld(wps[0][1], 0, wps[0][2]);
      const body = { position: new V(p0.x, ph.heightAt(p0.x, p0.z) + 0.05, p0.z), velocity: new V(), radius: 0.4, height: 1.8, onGround: false };
      let fail = null;
      const go = (label, tx, tz, lvl, world) => {
        const t = world ? { x: tx, z: tz } : o.toWorld(tx, 0, tz);
        let best = Infinity, since = 0;
        for (let s = 0; ; s++) {
          const dx = t.x - body.position.x, dz = t.z - body.position.z, dist = Math.hypot(dx, dz);
          if (dist < 0.35) break;
          if (dist < best - 0.2) { best = dist; since = s; }
          if (s - since > 45 || s > 600) return { label, at: fmt(body), dist: +dist.toFixed(2), why: 'stopped' };
          const sp = Math.min(4.6, dist * 30);
          body.velocity.x = (dx / dist) * sp; body.velocity.z = (dz / dist) * sp; body.velocity.y -= 18 / 30;
          ph.moveBody(body, 1 / 30);
        }
        if (lvl > 0 && Math.abs(body.position.y - (o.y + I.F0 + lvl * H)) > 0.7) return { label, at: fmt(body), why: 'wrong level' };
        return null;
      };
      for (const [label, lx, lz, lvl] of wps.slice(1)) { fail = go(label, lx, lz, lvl, false); if (fail) break; }
      if (!fail) for (const pl of planks) {
        fail = go('plank in', pl.a[0], pl.a[1], st, true) || go('plank out', pl.b[0], pl.b[1], st, true);
        if (fail) break;
        fail = go('back', pl.a[0], pl.a[1], st, true); if (fail) break;
      }
      if (fail) bad.push({ part: 'walk', b: bi, x: o.x, z: o.z, w: I.w, d: I.d, st, ...fail });
    }
    if (mode !== 'walk') {
      const s0 = o.toWorld(wps[0][1], 0, wps[0][2]);
      const targets = nodes.map(([l, lx, lz, lvl]) => { const t = o.toWorld(lx, 0, lz); return [l, t.x, t.z, o.y + I.F0 + lvl * H]; });
      for (const pl of planks) targets.push(['plank end', pl.b[0], pl.b[1], roofY]);
      for (const [label, tx, tz, gy] of targets) {
        let x = s0.x, z = s0.z, y = ph.heightAt(x, z), ok = false, hEnd = 0;
        for (let i = 0; i < 20 && !ok; i++) {
          const p = nav.findPath(x, z, y, tx, tz, gy);
          if (!p || p.length < 2) break;
          const nx = p[p.length - 2], nz = p[p.length - 1], ny = p.h ? p.h[p.h.length - 1] : y, moved = Math.hypot(nx - x, nz - z) + Math.abs(ny - y);
          x = nx; z = nz; y = ny; hEnd = y;
          ok = Math.hypot(tx - x, tz - z) < 3.0 && Math.abs(y - gy) < 0.7;
          if (moved < 0.05) break;
        }
        if (!ok) bad.push({ part: 'nav', b: bi, x: o.x, z: o.z, st, label, endAt: [+x.toFixed(1), +y.toFixed(2), +z.toFixed(1)], want: +gy.toFixed(2), got: +hEnd.toFixed(2) });
      }
    }
  }
  return { n: blds.length, bad };
}

async function botsRun(n, seconds) {
  const { setGoal } = await import('/js/ai/goals.js');
  const { WAYPOINTS } = await import('/js/world/layout.js');
  const g = window.__game, S = g.ai.S, ph = g.physics, houses = g.destruct._core.objs.filter((o) => o.type === 'orhouse' && o.info);
  let seed = 4321;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // goals = one of the 8 nearest real upper-floor posts of the bot (floors.js; nav nodes on storeys / roofs): reached = within 4 m and 1.8 m height
  const posts = () => S.posts.list.filter((p) => !p.dead && !(p.badUntil > S.time) && p.y - ph.heightAt(p.x, p.z) > 2.8);
  const goalOf = (b) => { const l = posts().filter((q) => Math.hypot(q.x - b.position.x, q.z - b.position.z) > 10).sort((q, r) => Math.hypot(q.x - b.position.x, q.z - b.position.z) - Math.hypot(r.x - b.position.x, r.z - b.position.z)).slice(0, 8), p = l[Math.floor(rnd() * l.length)]; return p ? { x: p.x, z: p.z, y: p.y, k: Math.round((p.y - 0.6) / 2.8), roof: false, post: p } : null; };
  const bots = g.ai.createBots({ A: 0, B: n });
  for (let i = 0; i < 900 && S.posts.list.length < 120; i++) g.simulate(0.1);          // let the post scan finish
  const street = WAYPOINTS.filter((w) => Math.abs(w.x) < 70 && Math.abs(w.z) < 70);
  bots.forEach((b, i) => { const w = street[(i * 13 + 5) % street.length]; b.spawn(w.x, ph.heightAt(w.x, w.z) + 0.05, w.z, 0); b.protectTimer = 1e9; });
  g.player.health = g.player.maxHealth = 1e9;
  const st = bots.map((b) => ({ b, ax: b.position.x, az: b.position.z, since: 0, flagged: false, goal: null, reached: 0, given: 0, timeouts: 0, maxY: 0 }));
  const found = [], dt = 0.5;
  for (let t = 0; t < seconds; t += dt) {
    for (const s of st) {
      const b = s.b;
      if (!b.alive) { s.since = t; s.ax = b.position.x; s.az = b.position.z; continue; }
      const G = s.goal;
      if (G && Math.hypot(b.position.x - G.x, b.position.z - G.z) < 4 && Math.abs(b.position.y - G.y) < 1.8) { s.reached++; s.goal = null; }
      else if (G && t - G.t > 45) { s.goal = null; s.timeouts++; }
      else if (G && !b.goalActive && b.holdT <= 0) S.posts.go(b, G.post, setGoal);
      if (!s.goal) { const p = goalOf(b); if (p) { S.posts.go(b, p.post, setGoal); s.goal = { ...p, t }; s.given++; } }
      s.maxY = Math.max(s.maxY, b.position.y - ph.heightAt(b.position.x, b.position.z));
      if (Math.hypot(b.position.x - s.ax, b.position.z - s.az) > 0.5 || b.holdT > 0 || b.target) { s.ax = b.position.x; s.az = b.position.z; s.since = t; s.flagged = false; continue; }
      if (t - s.since > 10 && !s.flagged) { s.flagged = true; found.push({ bot: b.name, from: +s.since.toFixed(1), at: [+b.position.x.toFixed(1), +b.position.y.toFixed(2), +b.position.z.toFixed(1)], goal: s.goal && [+s.goal.x.toFixed(1), +s.goal.z.toFixed(1), s.goal.roof ? 'roof' : 'floor ' + s.goal.k] }); }
    }
    g.simulate(dt);
  }
  return { posts: S.posts.list.length, upper: posts().length, stuck: found, bots: st.map((s) => `${s.b.name}${s.b.alive ? '' : '(dead)'} goals ${s.reached}/${s.given} (timeout ${s.timeouts}) maxHeight ${s.maxY.toFixed(1)}m`) };
}

function waitNavSettled(page, timeout = 150000) {
  return page.waitForFunction(() => {
    const g = window.__game, n = g.ai.S.nav, w = (window.__navQuiet ||= { v: -1, t: 0 });
    if (!n.built || n.pending || n.floodDirty) { w.t = g.time; return false; }
    if (n.version !== w.v) { w.v = n.version; w.t = g.time; return false; }
    return g.time - w.t >= 2;
  }, null, { timeout, polling: 250 });
}

const g = await openGame({ query: `d=medium&t=5&q=low&map=${mapId}&m=conquest` });
let code = 0;
try {
  if (!(await g.waitStart())) throw new Error('game did not start: ' + g.errors[0]);
  await waitNavSettled(g.page);
  if (only === 'bots') {
    await g.page.evaluate(() => { window.__game.paused = true; });
    const r = await g.page.evaluate(`(${botsRun.toString()})(${nBots}, ${seconds})`);
    console.log(`BOTS: ${r.bots.length} bots, ${seconds} s game time, ${r.stuck.length} stuck, ${r.upper} of ${r.posts} posts on upper floors / roofs`);
    for (const s of r.stuck.slice(0, maxList)) console.log('  ', JSON.stringify(s));
    console.log('  ' + r.bots.join(' | '));
    if (r.stuck.length || g.errors.length) { code = 1; if (g.errors.length) console.log('console errors:', g.errors.slice(0, 5)); }
    await g.close(); process.exit(code);
  }
  const r = { n: 0, bad: [] };
  for (const m of only === 'both' ? ['nav', 'walk'] : [only]) { const q = await g.page.evaluate(check, m); r.n = q.n; r.bad.push(...q.bad); }
  const byPart = {};
  for (const b of r.bad) (byPart[b.part] ||= []).push(b);
  console.log(`houses: ${r.n}, walk failures: ${(byPart.walk || []).length}, nav failures: ${(byPart.nav || []).length}`);
  for (const b of r.bad.slice(0, maxList)) console.log('  ', JSON.stringify(b));
  if (r.bad.length) code = 1;
  if (g.errors.length) { console.log('console errors:', g.errors.slice(0, 5)); code = 1; }
} catch (e) { console.log('FAILED', e.message); code = 1; } finally { await g.close(); }
process.exit(code);
