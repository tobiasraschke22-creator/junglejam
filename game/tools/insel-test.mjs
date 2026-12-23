// Koralleninsel: Wege zu allen Punkten, Treppen des Frachters, Boote, Leuchtturm-Einsturz, Zerstörung des Schiffs und ein Bot-Durchlauf.
//   NODE_PATH=$(npm root -g) node game/tools/insel-test.mjs [--part wege|boote|bots] [--m conquest] [--seconds 150]
import { cli, openGame } from './lib.mjs';
const { opt } = cli(), part = opt('part', 'wege'), seconds = +opt('seconds', '150');
const g = await openGame({ query: `map=insel&m=${opt('m', 'conquest')}&t=${opt('t', '8')}&d=medium&q=low&w=clear&tod=day` });
let bad = 0;
const check = (n, ok, info = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FEHL', n, info); };
try {
  if (!(await g.waitStart(100000))) throw new Error('Start: ' + g.errors[0]);
  await g.page.evaluate(async () => { const c = window.__game; c.paused = true; window.requestAnimationFrame = () => 0; c.__layout = await import('/js/world/layout.js'); });
  if (part === 'wege') {
    const r = await g.page.evaluate(() => {
      const c = window.__game, nav = c.ai.S.nav, { BASES, FLAGS, WAYPOINTS } = c.__layout, out = { bad: [], len: [], wet: 0, up: {} };
      const route = (from, t) => {
        let { x, z } = from, y = from.y ?? c.physics.heightAt(x, z), len = 0;
        for (let k = 0; k < 40; k++) {
          const p = nav.findPath(x, z, y, t.x, t.z, t.y);
          if (!p || p.length < 2) return [false, len, y];
          for (let i = 0; i < p.length; i += 2) { len += Math.hypot(p[i] - x, p[i + 1] - z); x = p[i]; z = p[i + 1]; if (c.physics.heightAt(x, z) < -2.35) out.wet++; }
          y = p.h ? p.h[p.h.length - 1] : c.physics.heightAt(x, z);
          if (Math.hypot(t.x - x, t.z - z) < 3 && (t.y === undefined || Math.abs(y - t.y) < 1)) return [true, len, y];
        }
        return [false, len, y];
      };
      for (const k of ['A', 'B']) for (const t of [...FLAGS, ...WAYPOINTS]) { const [ok, l] = route(BASES[k], t); (ok ? out.len : out.bad).push(`${k}>${t.name || t.id} ${Math.round(l)}`); }
      const S = c.destruct._core;
      out.obj = S.objs.filter((o) => ['frachter', 'silo', 'container', 'coastgun'].includes(o.type)).map((o) => `${o.type}:${o.parts.length}`).join(' ');
      for (const [n, x, z] of [['Bug', -16, 0], ['Heck', 13.5, 0]]) {
        const [ok, , y] = route({ x: -6, z: 0 }, { x, z, y: 3.65 }), b = { position: c.player.position.clone(), velocity: c.player.velocity.clone(), radius: 0.4, height: 1.8, onGround: true };
        b.position.set(x - 10, -0.8, 0); for (let i = 0; i < 200; i++) { b.velocity.x = 4; b.velocity.z = 0; b.velocity.y -= 18 / 60; c.physics.moveBody(b, 1 / 60); }
        out.up[n] = [ok, +y.toFixed(1), +b.position.x.toFixed(1), +b.position.y.toFixed(2)];
      }
      return out;
    });
    console.log(r.obj); console.log(r.len.join(' | '));
    check('alle Punkte erreichbar', !r.bad.length, r.bad.join(' | '));
    check('Wege meiden tiefes Wasser', r.wet < 8, String(r.wet));
    for (const k in r.up) check('Treppe ' + k, r.up[k][0] && r.up[k][3] > 3.4, r.up[k].join());
  } else if (part === 'boote') {
    const r = await g.page.evaluate(() => {
      const c = window.__game, out = {}, dt = 1 / 60, S = c.destruct._core, V = c.vehicles, boats = V.list.filter((v) => v.isBoat), pl = c.player, inp = c.input.state;
      const run = (s, keys = {}) => { for (let t = 0; t < s; t += dt) { Object.assign(inp, { moveX: 0, moveY: 0, lookX: 0, lookY: 0, fire: false, use: false, crouch: false, jump: false }, keys); pl.health = pl.maxHealth ?? 100; c.simulate(dt, dt); } };
      run(2);
      out.boats = boats.map((b) => [b.team, Math.round(b.pos.x), Math.round(b.pos.z), +(b.pos.y + 1.2).toFixed(2), +b._upV.y.toFixed(2)].join());
      const b = boats.find((v) => v.team === pl.team); pl.position.set(b.pos.x, b.pos.y, b.pos.z); run(dt, { use: true });
      out.inside = pl.vehicle === b; const x0 = b.pos.x, z0 = b.pos.z; run(3, { moveY: 1 }); out.dist = Math.round(Math.hypot(b.pos.x - x0, b.pos.z - z0)); out.up = +b._upV.y.toFixed(2);
      if (pl.vehicle) V.eject(pl, true);
      const wreck = boats.find((v) => v !== b); wreck.takeDamage(9999, null); run(6); wreck.deadT = 100; run(1);
      out.back = V.list.filter((v) => v.isBoat && !v.wreck).length;
      const alive = (t) => S.objs.filter((o) => o.type === t).flatMap((o) => o.parts).filter((p) => p.alive).length;
      out.ship0 = alive('frachter'); for (const x of [-20, -14, 8, 14]) for (const z of [-5, 5]) c.destruct.explode(pl.position.clone().set(x, 1.5, z), 6, 900, null);
      out.tower0 = alive('silo'); c.levoEvent.trigger(); run(14);
      out.ship1 = alive('frachter'); out.tower1 = alive('silo'); out.event = c.levoEvent.phase; 
      const ship = S.objs.find((o) => o.type === 'frachter');                      // alle unteren Platten weg: nichts darf schweben
      for (const p of ship.parts) if (p.alive && p.local.y < 1.1 && p.kind !== 'step') S.destroyPart(p, {});
      run(8); out.floating = ship.parts.filter((p) => p.alive).length;
      return out;
    });
    console.log(JSON.stringify(r));
    check('4 Boote schwimmen', r.boats.length === 4 && r.boats.every((b) => +b.split(',')[4] > 0.97 && Math.abs(+b.split(',')[3]) < 0.4), r.boats.join(' | '));
    check('Boot fährt', r.inside && r.dist > 12 && r.up > 0.9, r.dist + ' m');
    check('Boot kommt wieder', r.back === 4, String(r.back)); check('Ohne Unterbau stürzt alles ein', r.floating === 0, String(r.floating));
    check('Schiff ist zerstörbar', r.ship1 < r.ship0 - 15, `${r.ship0} > ${r.ship1}`);
    check('Leuchtturm stürzt ein', r.tower1 < r.tower0 / 2 && r.event === 'done', `${r.tower0} > ${r.tower1} ${r.event}`);
  } else {
    const r = await g.page.evaluate((sec) => {
      const c = window.__game, still = new Map(), last = new Map(), near = {}; let wet = 0, n = 0, deck = 0, own = {};
      const P = c.__layout.FLAGS;
      for (let s = 0; s < sec; s += 3) {
        c.simulate(3);
        for (const a of c.match.actors) {
          if (!a.alive || a.isPlayer) continue;
          n++; const p = a.position, l = last.get(a);
          if (p.y < -2.35) wet++;
          if (p.y > 3 && Math.abs(p.z) < 6 && Math.abs(p.x) < 41) deck++;
          for (const f of P) if (Math.hypot(p.x - f.x, p.z - f.z) < 14) (near[f.name] ||= new Set()).add(a.name);
          if (l && Math.hypot(l[0] - p.x, l[1] - p.z) < 0.6) still.set(a, (still.get(a) || 0) + 1); else still.set(a, 0);
          if (still.get(a) >= 8) own[`${a.name} ${p.x.toFixed(0)},${p.z.toFixed(0)}`] = still.get(a) * 3;
          last.set(a, [p.x, p.z]);
        }
      }
      return { near: Object.fromEntries(Object.entries(near).map(([k, v]) => [k, v.size])), wet: +(wet / n * 100).toFixed(1), deck: +(deck / n * 100).toFixed(1), stuck: own, score: c.match.score, kills: c.match.actors.reduce((s, a) => s + (a.kills || 0), 0) };
    }, seconds);
    console.log(JSON.stringify(r));
    check('Bots spielen', r.kills > 8, r.kills + ' Abschüsse'); check('kaum im tiefen Wasser', r.wet < 4, r.wet + ' %'); check('niemand hängt', Object.keys(r.stuck).length < 3, JSON.stringify(r.stuck));
  }
} catch (e) { bad++; console.log('FEHLER', e.message.slice(0, 700)); }
if (g.errors.length) { bad++; console.log(g.errors.slice(0, 4).join('\n').slice(0, 1200)); }
await g.close();
console.log(bad ? `INSEL-TEST ${part}: ${bad} Fehler` : `INSEL-TEST ${part} OK`);
process.exitCode = bad ? 1 : 0;
