// Test sichtbare Fahrzeugschäden: Panzer, Jeep, Hubschrauber mit Treffern, Reparatur, Zeichenaufrufe gleich. Bilder: --shots ordner
// Usage: NODE_PATH=$(npm root -g) node game/tools/damage-test.mjs [--q medium] [--shots ordner]
import fs from 'node:fs';
import { cli, openGame } from './lib.mjs';
const { opt } = cli([]);
const shots = opt('shots', null);
let bad = 0;
const ok = (n, v, i = '') => { if (!v) bad++; console.log(`${v ? 'OK  ' : 'FEHLER'} ${n}${i ? ' · ' + i : ''}`); };
const g = await openGame({ query: `map=${opt('map', 'berlin')}&m=tdm&q=${opt('q', 'medium')}&d=medium&t=3&w=clear&tod=day`, viewport: { width: 900, height: 520 } });
const { page } = g;
try {
  await g.waitStart();
  for (const kind of ['tank', 'jeep']) {
    const r = await page.evaluate((kind) => {
      const c = window.__game, V = c.player.position.constructor; c.paused = true;
      const v = c.vehicles.list.find((x) => x.kind === kind && !x.wreck), p = v.model.root.position, look = (f) => { for (let i = 0; i < 12; i++) f(0.25); };
      const cam = c.camera; let best = null;                             // Kameraplatz mit freier Sicht
      for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, q = new V(p.x + Math.sin(a) * 6, p.y + 2.2, p.z + Math.cos(a) * 7); if (c.physics.lineOfSight(q, new V(p.x, p.y + 2.4, p.z))) { best = q; break; } }
      best = best || new V(p.x + 7, p.y + 3, p.z); cam.position.copy(best); cam.lookAt(p.x, p.y + 0.6, p.z); cam.updateMatrixWorld(true); c.weapons.debug.vm.setHidden(true); v.model.root.visible = true;
      window.__v = v; const foe = c.ai.bots[0]; foe.position.copy(best); v.lastAttacker = foe;
      return { max: v.maxHp };
    }, kind);
    const step = (hp) => page.evaluate((hp) => {                          // Schaden setzen, Anzeige mehrere Male laufen lassen
      const c = window.__game, v = window.__v; v.hp = v.maxHp * hp; c.vehicles.debugLook(0.3); c.vehicles.debugLook(0.3);
      let soot = 0; v.model.root.traverse((o) => { soot += o.userData.hits?.n.value || 0; });
      c.render.render(); return { soot, calls: c.renderer.info.render.calls };
    }, hp);
    const a = await step(1); await page.waitForTimeout(400); if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: `${shots}/${kind}-0.png` }); }
    let b; for (const h of [0.8, 0.6, 0.35]) b = await step(h);
    await page.waitForTimeout(400); if (shots) await page.screenshot({ path: `${shots}/${kind}-1.png` });
    const e = await step(1);
    ok(`${kind}: Ruß und Dellen`, b.soot >= 3 && a.soot === 0, `${a.soot} -> ${b.soot}`);
    ok(`${kind}: gleich viele Zeichenaufrufe`, Math.abs(b.calls - a.calls) <= 3, `${a.calls} / ${b.calls}`);
    ok(`${kind}: Reparatur`, e.soot === 0, String(e.soot));
  }
  ok('0 Konsolenfehler', !g.errors.length, g.errors.slice(0, 2).join(' | '));
} catch (e) { ok('Ablauf', false, e.message.slice(0, 300)); }
await g.close();
process.exit(bad ? 1 : 0);
