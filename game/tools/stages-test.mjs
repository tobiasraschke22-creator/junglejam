// Test Zerstörung in Etappen: Mauerteil beschießen (Risse, Abplatzer, Durchbruch), Zeichenaufrufe gleich, Staubwolke nach Einsturz.
// Usage: NODE_PATH=$(npm root -g) node game/tools/stages-test.mjs [--map berlin] [--q medium] [--shots ordner]
import fs from 'node:fs';
import { cli, openGame } from './lib.mjs';
const { opt } = cli([]);
const shots = opt('shots', null);
let bad = 0;
const ok = (n, v, i = '') => { if (!v) bad++; console.log(`${v ? 'OK  ' : 'FEHLER'} ${n}${i ? ' · ' + i : ''}`); };
const g = await openGame({ query: `map=${opt('map', 'berlin')}&m=tdm&q=${opt('q', 'medium')}&d=medium&t=3&w=clear&tod=day`, viewport: { width: 900, height: 520 } });
const { page } = g;
if (shots) fs.mkdirSync(shots, { recursive: true });
const snap = async (n) => { if (shots) { await page.waitForTimeout(300); await page.screenshot({ path: `${shots}/st-${n}.png` }); } };
try {
  await g.waitStart();
  const t = await page.evaluate(() => {
    const c = window.__game, S = c.destruct._core, V = c.player.position.constructor; c.paused = true;
    c.weapons.debug.vm.setHidden(true);
    let best = null;                                                    // größtes freistehendes Mauerteil mit freier Sicht in Augenhöhe
    for (const o of S.objs) for (const p of o.parts) {
      if (!['stone', 'concrete', 'adobe'].includes(p.mat) || !p.alive || p.hide || !p.cell || p.cell.handler || p.maxHp > 1e4) continue;
      const gy = c.physics.heightAt(p.pos.x, p.pos.z), a = Math.max(p.size.x, p.size.z) * p.size.y;
      if (p.pos.y - gy > 3 || p.pos.y - gy < 0.3 || a < 0.5 || a > 14) continue;
      const n = p.size.x < p.size.z ? new V(1, 0, 0) : new V(0, 0, 1); n.applyQuaternion(p.quat);
      for (const s of [1, -1]) {
        const e = p.pos.clone().addScaledVector(n, s * 4.2); e.y = p.pos.y + 0.6;
        const h = c.physics.raycast(e, p.pos.clone().sub(e).normalize(), 6, { actors: false });
        if (h && h.collider === p.cell.collider && (!best || a > best.a)) best = { a, p, e, n: n.clone().multiplyScalar(-s) };
      }
    }
    if (!best) return null;
    window.__t = best; const m = c.camera; m.position.copy(best.e); m.lookAt(best.p.pos); m.updateMatrixWorld(true);
    c.destruct.refresh(); c.render.render();
    return { mat: best.p.mat, size: best.p.size.toArray().map((x) => +x.toFixed(2)), calls: c.renderer.info.render.calls };
  });
  ok('Mauerteil gefunden', t, JSON.stringify(t));
  await snap(0);
  const hit = (f, sec) => page.evaluate(([f, sec]) => {
    const c = window.__game, S = c.destruct._core, { p, n } = window.__t, pool = S.pools[p.poolName], parts = p.cell.parts.filter((q) => q.alive);
    for (const q of parts) S.hurtPart(q, q.hp - q.maxHp * f, n, null, q.pos);
    for (let i = 0; i < sec * 30; i++) { c.rb.update(1 / 30); c.destruct.update(1 / 30); }
    c.render.render();
    return { alive: p.alive, dmg: p.idx >= 0 && pool.dmg ? +pool.dmg.array[p.idx].toFixed(2) : null, calls: c.renderer.info.render.calls, col: p.cell.collider.active !== false && !p.cell.dead };
  }, [f, sec]);
  const a = await hit(0.6, 0.3); await snap(1);
  const b = await hit(0.2, 0.3); await snap(2);
  const d = await hit(0, 0.6); await snap(3);
  if (opt('q', 'medium') !== 'low') ok('Risse wachsen', a.dmg > 0.3 && b.dmg > a.dmg, `${a.dmg} -> ${b.dmg}`);
  ok('steht noch, dann Durchbruch', a.alive && b.alive && b.col && !d.alive && !d.col);
  ok('gleich viele Zeichenaufrufe', Math.abs(b.calls - t.calls) <= 3, `${t.calls} / ${b.calls}`);
  ok('0 Konsolenfehler', !g.errors.length, g.errors.slice(0, 2).join(' | '));
} catch (e) { ok('Ablauf', false, e.message.slice(0, 300)); }
await g.close();
process.exit(bad ? 1 : 0);
