// Test Überleben: Wellen, Pause mit Nachschub, Wiederkommen, Bots suchen den Spieler, Ende bei Niederlage und Sieg, Bestwert.
// Usage: NODE_PATH=$(npm root -g) node game/tools/survival-test.mjs [--map jungle] [--q low] [--sim 45] [--shots ordner]
import fs from 'node:fs';
import { cli, openGame } from './lib.mjs';
const { opt } = cli([]), shots = opt('shots', null), map = opt('map', 'jungle');
let bad = 0;
const ok = (n, v, i = '') => { if (!v) bad++; console.log(`${v ? 'OK  ' : 'FEHLER'} ${map} ${n}${i ? ' · ' + i : ''}`); };
const g = await openGame({ query: `map=${map}&m=survival&q=${opt('q', 'low')}&d=medium&t=5&w=clear&tod=day`, viewport: { width: 1000, height: 562 } });
const { page } = g, snap = async (n) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.waitForTimeout(400); await page.screenshot({ path: `${shots}/survival-${map}-${n}.png` }); } };
try {
  await g.waitStart(120000);
  const r = await page.evaluate((sim) => {
    const c = window.__game, m = c.match, sv = m.survival, h = 1 / 30, out = {}, B = () => m.actors.filter((a) => a.team === 'B'), A = () => m.actors.filter((a) => a.team === 'A');
    c.paused = true;
    const tick = (n) => { for (let i = 0; i < n && !m.over; i++) { c.time += h; c.ai.update(h); c.weapons.update(h); c.classes.update(h); c.gameplay.update(h); c.vehicles.update(h); m.update(h); } };
    window.__t = { tick, A, B, h };
    out.start = [A().length, A().every((a) => a.alive), B().length, B().filter((a) => a.alive).length];
    const p = c.player; p.maxHealth = p.health = 1e6;
    let guard = 0; while (sv.wave < 1 && guard++ < 400) tick(1);
    out.wave1 = [sv.wave, sv.left + B().filter((a) => a.alive).length];
    const d0 = [], near = () => Math.min(...B().filter((a) => a.alive).flatMap((b) => A().filter((a) => a.alive).map((a) => Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z))));
    let min = 1e9, up = 0; for (let i = 0; i < sim; i++) { tick(30); up = Math.max(up, B().filter((a) => a.alive).length); const n = near(); if (n < min) min = n; if (i % 9 === 0) d0.push(Math.round(n)); }
    out.near = min; out.path = d0; out.up = up; out.kills = m.actors.reduce((s, a) => s + a.kills, 0); out.wave = sv.wave;
    return out;
  }, Number(opt('sim', 45)));
  ok('Start: Kameraden stehen, Gegner warten', r.start[0] === 4 && r.start[1] && r.start[2] === 12 && r.start[3] === 0, r.start.join());
  ok('Welle 1 mit 5 Gegnern', r.wave1[0] === 1 && r.wave1[1] === 5, r.wave1.join());
  ok('Gegner suchen das Gefecht', r.near < 40 && r.kills > 0, `kleinster Abstand ${r.near.toFixed(0)} m, Verlauf ${r.path}, Abschüsse ${r.kills}, Welle ${r.wave}`);
  await snap('welle');
  const e = await page.evaluate(() => {
    const c = window.__game, m = c.match, sv = m.survival, { tick, A, B } = window.__t, p = c.player, out = {};
    const wipe = () => { let k = 0; const w = sv.cleared; while (sv.cleared === w && k++ < 3000 && !m.over) { for (const b of B()) if (b.alive) { b.protectTimer = 0; m.applyDamage(b, 1e6, p, { weapon: 'rifle' }); } tick(3); } };
    if (sv.pause > 0) while (sv.pause > 0) tick(1);
    const mate = A().find((a) => !a.isPlayer && a.alive) || A()[1]; if (mate.alive) { mate.protectTimer = 0; m.applyDamage(mate, 1e6, B()[0], { weapon: 'rifle' }); }
    tick(200); out.stays = !mate.alive || mate.revived; p.grenades = 0;
    wipe(); out.back = mate.alive; out.gren = p.grenades; out.pause = sv.pause; out.wave = sv.wave; out.chip = sv.cleared;
    tick(5); return out;
  });
  ok('Gefallene warten auf die nächste Welle', e.back && e.pause > 10 && e.gren > 0, JSON.stringify(e));
  await snap('pause');
  const f = await page.evaluate(() => {
    const c = window.__game, m = c.match, sv = m.survival, { tick, A, B } = window.__t, out = {};
    const end = new Promise((r) => c.events.on('matchEnd', r));
    sv.wave = 11; sv.cleared = 11; sv.pause = 0.01; tick(2); out.last = [sv.wave, sv.left + B().filter((b) => b.alive).length]; out.hp = B()[0].maxHealth;
    let k = 0, max = 0; while (!m.over && k++ < 4000) { max = Math.max(max, B().filter((b) => b.alive).length); if (k % 40 === 0) for (const b of B()) if (b.alive) { b.protectTimer = 0; m.applyDamage(b, 1e6, c.player, { weapon: 'rifle' }); } tick(2); }
    return end.then((x) => ({ ...out, max, winner: x.winner, rec: sv.record, best: localStorage.getItem('js-ueberleben') }));
  });
  ok('Letzte Welle, Sieg und Bestwert', f.last[0] === 12 && f.last[1] === 27 && f.max <= 12 && f.winner === 'A' && f.rec && /12/.test(f.best), JSON.stringify(f));
  await page.waitForTimeout(1600); await snap('ende');
  ok('Schlussbild', /überstanden/.test(await page.textContent('#end-title')) && /12 Wellen/.test(await page.textContent('#end-score')));
  const l = await page.evaluate(() => {                                    // Niederlage: Regelwerk noch einmal frisch
    const c = window.__game, m = c.match, sv = m.survival; m.over = false; sv.wave = 3; sv.cleared = 2; sv.pause = 0; sv.left = 4;
    for (const a of window.__t.A()) a.alive = false; let w = null; c.events.on('matchEnd', (x) => { w = x.winner; }); m.update(0.03); return { w, over: m.over, best: localStorage.getItem('js-ueberleben') };
  });
  ok('Alle am Boden: Niederlage, Bestwert bleibt', l.w === 'B' && l.over && /12/.test(l.best), JSON.stringify(l));
  ok('0 Konsolenfehler', !g.errors.length, g.errors.slice(0, 2).join(' | '));
} catch (e) { ok('Ablauf', false, e.message.slice(0, 400)); }
await g.close();
process.exit(bad ? 1 : 0);
