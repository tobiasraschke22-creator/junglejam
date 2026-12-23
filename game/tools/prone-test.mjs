// Test Hinlegen: Spieler (Taste, Tempo, Aufstehen), Trefferkörper, alte Tastenbelegung, Haltung der Figur, Bots im Gefecht.
// Usage: NODE_PATH=$(npm root -g) node game/tools/prone-test.mjs [--part player|bots] [--map kiefernbruch] [--m tdm] [--t 8] [--secs 60] [--shots ordner]
import fs from 'node:fs';
import { cli, openGame } from './lib.mjs';
const { opt } = cli([]);
const part = opt('part', 'player'), shots = opt('shots', null);
let bad = 0;
const ok = (n, v, i = '') => { if (!v) bad++; console.log(`${v ? 'OK  ' : 'FEHLER'} ${n}${i ? ' · ' + i : ''}`); };
const init = () => { localStorage.setItem('js-settings', JSON.stringify({ keys: { reload: 'KeyN', jump: 'Space' } })); };
const g = await openGame({ query: `map=${opt('map', 'kiefernbruch')}&m=${opt('m', 'tdm')}&q=${opt('q', 'low')}&d=hard&t=${opt('t', 8)}&w=clear&tod=day`, init: part === 'player' ? init : null, viewport: { width: 1000, height: 560 } });
const { page } = g, shot = async (n) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: `${shots}/${n}.png` }); } };
try {
  await g.waitStart();
  await page.evaluate(() => { const c = window.__game; c.paused = true; c.player.protectTimer = 1e9; c.simulate(0.5); });
  if (part === 'player') {
    const r = await page.evaluate(() => {
      const c = window.__game, p = c.player, I = c.input.state, V = p.position.constructor, out = {};
      out.keys = [c.opts.keys.reload, c.opts.keys.prone];
      const run = (s, o = {}) => { const k = Math.round(s / 0.033); for (let i = 0; i < k; i++) { p.protectTimer = 1e9; Object.assign(I, { moveX: 0, moveY: 0, sprint: false, crouch: false }, o, { jump: i === 0 && !!o.jump, prone: i === 0 && !!o.prone }); p.update(0.033, c); } };
      run(0.5); out.stand = p.height;
      run(1.2, { prone: true }); out.lie = [p.height, p.lying, c.camera.position.y - p.position.y];
      const a = p.position.clone(); run(1, { moveY: 1 }); out.crawl = Math.hypot(p.position.x - a.x, p.position.z - a.z);
      run(1.2, { jump: true }); out.jump = [p.height, p.proneOn];
      run(1.2, { prone: true }); run(1.2, { moveY: 1, sprint: true }); out.sprint = p.height;
      run(1.2, { prone: true }); run(1.2, { crouch: true }); out.crouch = p.height; run(1);
      run(1.2, { prone: true }); run(1.2, { prone: true }); out.toggle = p.height;
      run(0.4, { crouch: true }); { const k = 40; for (let i = 0; i < k; i++) { Object.assign(I, { crouch: true, prone: i === 0, jump: false, sprint: false, moveY: 0 }); p.update(0.033, c); } } out.fromCrouch = p.height; run(0.5); run(1.2, { prone: true }); if (p.proneOn) run(1.2, { prone: true });
      // Trefferkörper: liegende Figur, Blick entlang -z, Beine liegen in +z
      const b = c.ai.bots.find((x) => x.alive); b.position.set(p.position.x, p.position.y + 60, p.position.z); b.yaw = 0; b.leanOffset.x = b.leanOffset.z = 0;
      const ray = (x, y, z) => { const q = c.physics.raycast(new V(b.position.x + x - 6, b.position.y + y, b.position.z + z), new V(1, 0, 0), 12, { terrain: false, colliders: false }); return q && q.actor === b ? q.part : null; };
      b.height = 0.6; out.hitLie = [ray(0, 0.38, 0), ray(0, 0.2, 1.2), ray(0, 1.2, 0), ray(0, 0.2, -0.8)];
      b.height = 1.8; out.hitStand = [ray(0, 1.58, 0), ray(0, 0.8, 0), ray(0, 0.2, 1.2)];
      return out;
    });
    ok('alte Belegung bleibt, neue Taste stört nicht', r.keys[0] === 'KeyN' && r.keys[1] === '', r.keys.join('/'));
    ok('Hinlegen', r.lie[1] && Math.abs(r.lie[0] - 0.6) < 0.01 && r.lie[2] < 0.6, JSON.stringify(r.lie));
    ok('Kriechen langsam', r.crawl > 0.5 && r.crawl < 1.3, r.crawl.toFixed(2) + ' m/s');
    ok('Springen, Sprinten, Taste: aufstehen', r.jump[0] === 1.8 && r.sprint === 1.8 && r.toggle === 1.8 && !r.jump[1], JSON.stringify([r.jump, r.sprint, r.toggle]));
    ok('Hinlegen bei gehaltener Ducken-Taste', r.fromCrouch < 0.65, String(r.fromCrouch));
    ok('Ducken aus dem Liegen', r.crouch === 1.15, String(r.crouch));
    ok('Treffer liegend: Kopf, Beine, darüber und davor nichts', r.hitLie.join() === 'head,body,,', JSON.stringify(r.hitLie));
    ok('Treffer stehend unverändert', r.hitStand.join() === 'head,body,', JSON.stringify(r.hitStand));
    // Haltung von der Seite, von vorn und beim Kriechen
    for (const [n, a, v] of [['seite', 1.35, 0], ['vorn', 0.35, 0], ['kriechen', 1.35, 1]]) {
      await page.evaluate(([a, v]) => {
        const c = window.__game, p = c.player, b = c.ai.bots.find((x) => x.alive); b.vehicle = null;
        const x = p.position.x - 5, z = p.position.z, y = c.physics.heightAt(x, z);
        b.position.set(x, y, z); b.yaw = 0; b.height = 0.6; b.crouching = true; b.onGround = true; b.velocity.set(0, 0, -v); b.pitch = 0; b.aimRaised = 1; b.hasLook = false;
        c.camera.position.set(x + Math.sin(a) * 2.1, y + 0.7, z + 0.5 - Math.cos(a) * 2.1); c.camera.rotation.set(0, 0, 0); c.camera.lookAt(x, y + 0.25, z + 0.5); c.camera.updateMatrixWorld(true);
        for (let i = 0; i < 25; i++) b.body.update(0.04, b, c.camera.position);
        c.weapons.debug.vm.setHidden(true); c.ai.S.botRender.update(); c.ai.refresh();
      }, [a, v]);
      await page.waitForTimeout(500); await shot(n);
    }
  } else {
    const S = +opt('secs', 60), r = { max: 0, sum: 0, n: 0, seen: 0, stuck: 0, who: {} };
    for (let t = 0; t < S; t += 5) {
      const q = await page.evaluate(() => { const c = window.__game; c.player.protectTimer = 1e9; let m = 0, s = 0; const who = []; for (let i = 0; i < 10; i++) { c.simulate(0.5); const l = c.ai.bots.filter((b) => b.alive && b.lying && !b.vehicle); m = Math.max(m, l.length); s += l.length; for (const b of l) if (!who.includes(b.role)) who.push(b.role); } return { m, s, who, k: c.ai.bots.reduce((a, b) => a + b.kills, 0) }; });
      r.max = Math.max(r.max, q.m); r.sum += q.s; r.n += 10; r.kills = q.k; q.who.forEach((w) => { r.who[w] = 1; });
    }
    ok('Bots legen sich hin', r.max > 0, `höchstens ${r.max}, im Mittel ${(r.sum / r.n).toFixed(1)} · ${Object.keys(r.who)} · Abschüsse ${r.kills}`);
  }
  ok('0 Konsolenfehler', !g.errors.length, g.errors.slice(0, 2).join(' | '));
} catch (e) { ok('Ablauf', false, e.message.slice(0, 300)); }
await g.close();
process.exit(bad ? 1 : 0);
