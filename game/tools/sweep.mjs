// Corner sweep: places a test player at a grid of points (default every 12 m over the playable area) on both maps and checks
//   - heightAt / normalAt are finite and in a sane range
//   - the standing capsule does not overlap a collider (physics volume test, steps up to PLAYER.stepHeight are walkable)
//   - settle test: a resting capsule is not shoved > 0.45 m (deep overlap) and does not fall through the terrain
// Note: grid points that land on a prop (crate, wall, hut, building) are reported as "inside <material>" - expected for
// a blind grid; the list is a candidate list for a human, the counts per material show where to look first.
// Lists problem points. Sandbox mode (no bots), quality low.
//
// Usage: node game/tools/sweep.mjs [--step 12] [--map jungle|berlin|berlin-hof|berlin-park|berlin-site|berlin-winter|berlin-spree|both] [--max 20] [--json file]
// Exit code 1 when problem points exist.
import fs from 'node:fs';
import { cli, openGame } from './lib.mjs';

const { opt } = cli();
const step = parseFloat(opt('step', '12'));
const maps = opt('map', 'both') === 'both' ? ['jungle', 'berlin'] : [opt('map')];
const maxList = parseInt(opt('max', '20'), 10);

/** Runs inside the page. */
function sweepInPage(step) {
  const g = window.__game, ph = g.physics;
  const R = Math.floor(g.physics.limit);                  // playable half size (114 on 240 m maps, 234 on the Gebirge)
  const P = { radius: 0.4, height: 1.8, step: 0.45 };
  const out = [], total = { points: 0 };
  const cand = [], V = g.player.position.constructor;   // THREE.Vector3
  const insideCollider = (x, y, z) => {
    const lo = y + P.step + 0.02, hi = y + P.height;     // anything lower than a step is walked over
    ph.query(x - 1, z - 1, x + 1, z + 1, cand);
    for (const c of cand) {
      if (c.active === false) continue;
      if (c.kind === 'cyl') {
        if (c.y1 <= lo || c.y0 >= hi) continue;
        if (Math.hypot(x - c.cx, z - c.cz) < c.r + P.radius * 0.8) return c;
      } else {
        if (c.cy + c.hy <= lo || c.cy - c.hy >= hi) continue;
        const dx = x - c.cx, dz = z - c.cz;
        const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
        if (Math.abs(lx) < c.hx + P.radius * 0.8 && Math.abs(lz) < c.hz + P.radius * 0.8) {
          // deep inside the box (centre of the capsule within the box itself) counts as wedged, the rim as "touching"
          if (Math.abs(lx) < c.hx && Math.abs(lz) < c.hz) return c;
        }
      }
    }
    return null;
  };
  const tag = (c) => (c.data && (c.data.material || c.data.kind || (c.data.obj && c.data.obj.type) || (c.data.destructible && c.data.destructible.type))) || 'collider';
  for (let x = -R; x <= R + 0.01; x += step) {
    for (let z = -R; z <= R + 0.01; z += step) {
      total.points++;
      const y = ph.heightAt(x, z);
      if (!Number.isFinite(y) || y < -20 || y > 80) { out.push({ x, z, why: 'bad heightAt ' + y }); continue; }
      const n = ph.normalAt(x, z);
      if (!n || !Number.isFinite(n.x + n.y + n.z)) { out.push({ x, z, y, why: 'bad normalAt' }); continue; }
      const c = insideCollider(x, y, z);
      if (c) { const w = c.kind === 'cyl' ? `cyl r${c.r.toFixed(1)} h${(c.y1 - c.y0).toFixed(1)}` : `box ${(c.hx * 2).toFixed(1)}x${(c.hy * 2).toFixed(1)}x${(c.hz * 2).toFixed(1)}`; out.push({ x, z, y: +y.toFixed(2), kind: 'inside ' + tag(c), why: `inside ${tag(c)} (${w} @ ${(c.cx).toFixed(0)},${(c.cz).toFixed(0)})` }); continue; }
      // settle test: a standing capsule must not be shoved far away (deep overlap) and must not fall through the terrain
      const body = { position: new V(x, y + 0.02, z), velocity: new V(0, 0, 0), radius: P.radius, height: P.height, onGround: true };
      ph.moveBody(body, 1 / 30);
      const moved = Math.hypot(body.position.x - x, body.position.z - z);
      if (moved > 0.45) { out.push({ x, z, y: +y.toFixed(2), why: `deep overlap, pushed ${moved.toFixed(2)} m` }); continue; }
      for (let i = 0; i < 30; i++) { body.velocity.y -= 18 / 30; ph.moveBody(body, 1 / 30); }
      const gy = ph.heightAt(body.position.x, body.position.z);
      if (body.position.y < gy - 0.3) out.push({ x, z, y: +y.toFixed(2), why: `falls through terrain (${(gy - body.position.y).toFixed(1)} m)` });
    }
  }
  return { points: total.points, problems: out };
}

const summary = [];
let bad = 0;
const all = {};
for (const map of maps) {
  const g = await openGame({ query: `d=medium&t=3&q=low&map=${map}&m=sandbox` });
  if (!(await g.waitStart())) { summary.push(`${map}: game did not start: ${g.errors[0]}`); bad++; await g.close(); continue; }
  await g.page.evaluate(() => { window.__game.paused = true; });
  const r = await g.page.evaluate(`(${sweepInPage.toString()})(${step})`);
  all[map] = r;
  bad += r.problems.length;
  const byWhy = {};
  for (const p of r.problems) { const k = p.kind || p.why.replace(/[\d.]+ ?m?\)?$/, '').trim(); byWhy[k] = (byWhy[k] || 0) + 1; }
  summary.push(`${map}: ${r.points} points (step ${step} m), ${r.problems.length} problem(s)${r.problems.length ? ' ' + JSON.stringify(byWhy) : ''}${g.errors.length ? ', page errors: ' + g.errors.length : ''}`);
  for (const p of r.problems.slice(0, maxList)) summary.push(`  ${map} (${p.x}, ${p.z})${p.y !== undefined ? ' y=' + p.y : ''}: ${p.why}`);
  if (g.errors.length) bad += g.errors.length;
  await g.close();
}
if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(all, null, 1));
console.log(`SWEEP ${bad ? 'PROBLEMS ' + bad : 'OK'}\n` + summary.join('\n'));
process.exit(bad ? 1 : 0);
