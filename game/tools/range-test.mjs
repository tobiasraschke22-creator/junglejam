// Test Übungsgelände: Ziele treffen, umfallen und aufstehen, Trefferzähler, bewegliches Ziel, Parcours mit Hindernissen, keine Erfahrungspunkte.
// Usage: NODE_PATH=$(npm root -g) node game/tools/range-test.mjs [--q medium] [--shots ordner]
import fs from 'node:fs';
import { cli, openGame } from './lib.mjs';
const { opt } = cli([]), shots = opt('shots', null);
let bad = 0;
const ok = (n, v, i = '') => { if (!v) bad++; console.log(`${v ? 'OK  ' : 'FEHLER'} ${n}${i ? ' · ' + i : ''}`); };
const g = await openGame({ query: `map=uebung&m=tdm&q=${opt('q', 'medium')}&d=medium&t=3&w=clear&tod=day`, viewport: { width: 1100, height: 620 } });
const { page } = g;
const snap = async (n) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.waitForTimeout(300); await page.screenshot({ path: `${shots}/range-${n}.png` }); } };
try {
  await g.waitStart(120000); await snap(0);
  const r = await page.evaluate(() => {
    const c = window.__game, R = c.gameplay.range, p = c.player, V = p.position.constructor, h = 1 / 30, out = { mode: c.settings.mode, bots: c.ai.bots.length, veh: c.vehicles.list.map((v) => v.kind + v.team) };
    c.paused = true;
    const tick = (n) => { for (let i = 0; i < n; i++) { c.time += h; c.weapons.update(h); c.gameplay.update(h); c.destruct.update(h); } };
    const shoot = (t, y) => { const o = p.eyePosition(new V()), d = new V(t.x, t.y + y, t.z).sub(o).normalize(); c.events.emit('weaponFired', { weapon: 'rifle' }); c.weapons.fireBullet(p, o, d, 'rifle', o); };
    tick(5); const s = [0, 2, 4].map((i) => R.list[i]);
    p.position.set(-7.5, p.position.y, -46);
    for (const t of s) { let n = 0; while (t.up && n < 12) { shoot(t, 1.0); n++; } (out.need ||= []).push(n); }
    tick(1); out.fallen = s.filter((t) => !t.up).length; tick(20); out.fall = +s[0].fall.toFixed(2);
    tick(90); out.again = s.every((t) => t.up); shoot(s[0], 1.55); out.stat = { ...R.stat };
    const m = R.list[8], x = m.x; tick(30); out.moves = Math.abs(m.x - x); out.col = Math.abs(m.cols[0].cx - m.x);
    shoot(m, 1.0); out.moveHit = R.stat.hits;
    c.render.render(); out.calls = c.renderer.info.render.calls; out.tris = c.renderer.info.render.triangles; return out;
  });
  ok('immer Sandkasten ohne Bots', r.mode === 'sandbox' && r.bots === 0, JSON.stringify(r.veh));
  ok('Ziele fallen nach 5 Körpertreffern und stehen wieder auf', r.need.every((n) => n >= 4 && n <= 6) && r.fallen === 3 && r.fall > 0.9 && r.again, `Schüsse ${r.need}`);
  ok('Trefferzähler mit Kopftreffer', r.stat.hits === r.stat.shots && r.stat.heads === 1, JSON.stringify(r.stat));
  ok('bewegliches Ziel', r.moves > 0.5 && r.col < 0.001 && r.moveHit === r.stat.hits + 1, r.moves.toFixed(2) + ' m');
  await snap(1);
  const q = await page.evaluate(() => {
    const c = window.__game, R = c.gameplay.range, p = c.player, I = c.input.state, h = 1 / 30, out = { z: [] };
    p.position.set(33, c.physics.heightAt(33, -42.5) + 0.05, -42.5); p.yaw = Math.PI; p.velocity.set(0, 0, 0);
    let last = -99, stuck = 0, x = 33;
    for (let i = 0; i < 1800 && !(R.run.best && !R.run.on); i++) {
      const z = p.position.z;                                             // einfache Steuerung: je Hindernis die passende Haltung
      const low = z > -14.8 && z < -7.5, duck = z > -24.2 && z < -19.6, jump = [[-32.4, -31.3], [-29.4, -28.3], [-1.6, -0.4], [-0.4, 0.6]].some(([a, b]) => z > a && z < b);
      x = z > 4.5 && z < 7 ? 33.9 : z >= 7 && z < 9 ? 32 : z >= 9 && z < 11.5 ? 34.2 : 33;
      const dx = x - p.position.x;
      Object.assign(I, { moveY: 1, moveX: Math.max(-1, Math.min(1, -dx * 1.5)), sprint: false, crouch: duck, jump: jump && p.onGround, prone: low !== !!p.proneOn && i % 4 === 0, lookX: 0, lookY: 0 });
      c.time += h; p.update(h, c); c.gameplay.update(h); I.jump = I.prone = false;
      if (i % 30 === 0) { out.z.push(+z.toFixed(1)); if (Math.abs(z - last) < 0.05) stuck++; last = z; }
    }
    return { ...out, best: R.run.best, on: R.run.on, stuck, next: R.run.next, h: p.height };
  });
  ok('Parcours schaffbar', q.best > 5 && !q.on, `Zeit ${q.best}, Weg ${q.z.slice(0, 60)}`);
  await snap(2);
  if (shots) for (const [i, v] of [[3, [20, 9, -52, 33, 1, -10]], [4, [-14, 10, -14, -40, 1, 14]], [5, [-1, 12, -66, -3, 0, 10]]]) {
    await page.evaluate((v) => { const c = window.__game; c.camera.position.set(v[0], v[1] + 2, v[2]); c.camera.lookAt(v[3], v[4] + 2, v[5]); c.camera.updateMatrixWorld(true); c.weapons.debug.vm.setHidden(true); c.destruct.refresh(); }, v); await snap(i);
  }
  ok('Zeichenaufrufe', r.calls < 230, `${r.calls}, ${Math.round(r.tris / 1000)}k Dreiecke`);
  ok('0 Konsolenfehler', !g.errors.length, g.errors.slice(0, 2).join(' | '));
} catch (e) { ok('Ablauf', false, e.message.slice(0, 400)); }
await g.close();
process.exit(bad ? 1 : 0);
