// Town house / barn check for Frontlinie Nord (E3), headless, game logic only:
//  1. WALK: per building a player-style walker (same capsule physics, walking speed) goes street -> door -> hall -> up the stair ->
//     top of the stair -> (town houses) through the partition door into the side room, upstairs too. Reports where it stops.
//  2. NAV: the bot path service (nav.findPath) must reach the upstairs spots (stair top, side room / loft) from the street with a
//     path that ends on the right level. Reports every building where it does not.
// Usage: NODE_PATH=$(npm root -g) node game/tools/town-walk.mjs [--map frontline-nord] [--max 12] [--only walk|nav]
// Exit code 1 when anything is reported.
import { cli, openGame } from './lib.mjs';

const { opt } = cli();
const mapId = opt('map', 'frontline-nord'), only = opt('only', 'both'), maxList = parseInt(opt('max', '12'), 10);

async function check(mode) {
  const g = window.__game, ph = g.physics, V = g.player.position.constructor, S = g.destruct._core, nav = g.ai.S.nav;
  const K = { H: 2.8 }, bad = [], blds = S.objs.filter((o) => (o.type === 'townhouse' || o.type === 'barn') && o.info);
  const fmt = (b) => [+b.position.x.toFixed(1), +b.position.y.toFixed(2), +b.position.z.toFixed(1)];
  for (let bi = 0; bi < blds.length; bi++) {
    const o = blds[bi], I = o.info, barn = o.type === 'barn', zf = I.d / 2;
    const top = o.y + I.F0 + K.H;
    const zc = barn ? I.zs + 1.8 : I.zc;
    // waypoints (local x, z, level)
    const wps = barn
      ? [['street', I.xg, zf + 2.6, 0], ['gate', I.xg, zf - 0.3, 0], ['hall', I.xg, zf - 2.5, 0], ['stair foot', I.xa - 0.5, I.zs + 1.2, 0], ['stair foot2', I.xa - 0.5, I.zs, 0], ['stair mid', I.xa + 3, I.zs, 0], ['loft', I.xend + 1.2, I.zs, 1]]
      : [['street', I.xd, zf + 2.6, 0], ['door', I.xd, zf - 0.3, 0], ['hall', I.xd, zc, 0], ['stair foot', I.xa - 0.4, I.zs + 1.2, 0], ['stair foot2', I.xa - 0.4, I.zs, 0], ['stair mid', I.xa + 3, I.zs, 0], ['stair top', I.xend + 0.35, I.zs, 1],
        ['up hall', I.xend + 0.35, zc, 1], ['up door', I.xp, zc, 1], ['up side room', I.xp + 1.3, zc, 1]];
    const nodes = barn ? [['loft', I.xend + 1.5, I.zs, 1]] : [['stair top', I.xend + 0.35, I.zs, 1], ['up side room', I.xp + 1.3, zc, 1], ['down side room', I.xp + 1.3, zc, 0]];
    if (mode !== 'nav') {
      const p0 = o.toWorld(wps[0][1], 0, wps[0][2]);
      const body = { position: new V(p0.x, ph.heightAt(p0.x, p0.z) + 0.05, p0.z), velocity: new V(), radius: 0.4, height: 1.8, onGround: false };
      let fail = null;
      for (const [label, lx, lz, lvl] of wps.slice(1)) {
        const t = o.toWorld(lx, 0, lz);
        let best = Infinity, since = 0;
        for (let s = 0; ; s++) {
          const dx = t.x - body.position.x, dz = t.z - body.position.z, dist = Math.hypot(dx, dz);
          if (dist < 0.35) break;
          if (dist < best - 0.2) { best = dist; since = s; }
          if (s - since > 45 || s > 500) { fail = { b: bi, type: o.type, x: o.x, z: o.z, label, at: fmt(body), dist: +dist.toFixed(2), why: 'stopped' }; break; }
          const sp = Math.min(4.6, dist * 30);
          body.velocity.x = (dx / dist) * sp; body.velocity.z = (dz / dist) * sp; body.velocity.y -= 18 / 30;
          ph.moveBody(body, 1 / 30);
        }
        if (fail) break;
        if (lvl > 0 && Math.abs(body.position.y - (o.y + I.F0 + K.H)) > 0.7) { fail = { b: bi, type: o.type, x: o.x, z: o.z, label, at: fmt(body), why: 'wrong level' }; break; }
      }
      if (fail) bad.push({ part: 'walk', ...fail });
    }
    if (mode !== 'walk') {
      const s0 = o.toWorld(wps[0][1], 0, wps[0][2]);
      for (const [label, lx, lz, lvl] of nodes) {
        const t = o.toWorld(lx, 0, lz), gy = o.y + I.F0 + lvl * K.H;
        let x = s0.x, z = s0.z, y = ph.heightAt(x, z), ok = false, hEnd = 0;
        for (let i = 0; i < 6 && !ok; i++) {
          const p = nav.findPath(x, z, y, t.x, t.z, gy);
          if (!p || p.length < 2) break;
          x = p[p.length - 2]; z = p[p.length - 1]; y = p.h ? p.h[p.h.length - 1] : y; hEnd = y;
          ok = Math.hypot(t.x - x, t.z - z) < 1.6 && Math.abs(y - gy) < 0.7;
          if (!p.partial) break;
        }
        if (!ok) bad.push({ part: 'nav', b: bi, type: o.type, x: o.x, z: o.z, label, endAt: [+x.toFixed(1), +y.toFixed(2), +z.toFixed(1)], want: +gy.toFixed(2), got: +hEnd.toFixed(2) });
      }
    }
  }
  return { n: blds.length, bad };
}

const g = await openGame({ query: `d=medium&t=5&q=low&map=${mapId}&m=frontlinie` });
let code = 0;
try {
  if (!(await g.waitStart())) throw new Error('game did not start: ' + g.errors[0]);
  await g.page.evaluate(() => new Promise((r) => setTimeout(r, 4000)));              // let the nav grid finish its build
  const r = { n: 0, bad: [] };
  for (const m of only === 'both' ? ['nav', 'walk'] : [only]) {                       // separate evaluates: the walkers must not disturb the nav check
    const q = await g.page.evaluate(check, m);
    r.n = q.n; r.bad.push(...q.bad);
  }
  const byPart = {};
  for (const b of r.bad) (byPart[b.part] ||= []).push(b);
  console.log(`buildings: ${r.n}, walk failures: ${(byPart.walk || []).length}, nav failures: ${(byPart.nav || []).length}`);
  for (const b of r.bad.slice(0, maxList)) console.log('  ', JSON.stringify(b));
  if (r.bad.length) code = 1;
  if (g.errors.length) { console.log('console errors:', g.errors.slice(0, 5)); code = 1; }
} catch (e) { console.log('FAILED', e.message); code = 1; } finally { await g.close(); }
process.exit(code);
