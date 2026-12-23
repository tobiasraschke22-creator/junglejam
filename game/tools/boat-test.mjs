// Boote auf Havelheide: Liegeplatz, Schwimmlage, Einsteigen, Fahrt, Lenken, MG, Brücken-Durchfahrt, Aussteigen, Zerstörung und Wiederkehr.
//   node game/tools/boat-test.mjs [--map havelheide|havelheide-winter] [--shot datei.png]
import { openGame } from './lib.mjs';
const opt = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const g = await openGame({ query: `map=${opt('map', 'havelheide')}&m=frontlinie&t=32&d=easy&q=${opt('shot', '') ? 'medium' : 'low'}&w=clear&tod=day`, viewport: { width: 1280, height: 720 } });
let bad = 0;
const check = (n, ok, info = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FEHL', n, info); };
try {
  if (!(await g.waitStart(150000))) throw new Error('Start: ' + g.errors[0]);
  await g.page.evaluate(async () => { window.__riverX = (await import('/js/maps/havelheide/plan.js')).riverX; });
  const r = await g.page.evaluate(() => {
    const c = window.__game, V = c.vehicles, pl = c.player, out = {}, dt = 1 / 60;
    c.paused = true; window.requestAnimationFrame = () => 0;
    const inp = c.input.state;
    const run = (s, keys = {}) => { for (let t = 0; t < s; t += dt) { Object.assign(inp, { moveX: 0, moveY: 0, lookX: 0, lookY: 0, fire: false, aim: false, jump: false, crouch: false, use: false }, keys); pl.health = pl.maxHealth; c.time += dt; c.rb.update(dt); V.update(dt); } };
    const boats = () => V.list.filter((v) => v.isBoat);
    run(3);
    out.berths = boats().map((b) => { const p = b.pos; return { team: b.team, x: Math.round(p.x), z: Math.round(p.z), y: +p.y.toFixed(2), up: +b._upV.y.toFixed(3), depth: +(-1.2 - c.physics.heightAt(p.x, p.z)).toFixed(2) }; });
    const b = boats().find((v) => v.team === pl.team), p0 = b.pos.clone ? { x: b.pos.x, z: b.pos.z } : b.pos;
    pl.position.set(b.pos.x, b.pos.y, b.pos.z); run(dt, { use: true });
    out.inside = pl.vehicle === b; out.hud = V.hudInfo();
    run(4, { moveY: 1 }); out.v4 = +b.speed.toFixed(1); out.dist = Math.round(Math.hypot(b.pos.x - p0.x, b.pos.z - p0.z)); out.up = +b._upV.y.toFixed(2);
    const y0 = b.yaw; run(1.5, { moveY: 0.6, moveX: 1 }); out.turn = +Math.atan2(Math.sin(b.yaw - y0), Math.cos(b.yaw - y0)).toFixed(2);
    run(3, { crouch: true }); out.braked = +b.speed.toFixed(1);
    let shots = 0; const off = c.weapons.fireBullet; c.weapons.fireBullet = (...a) => { if (a[3] === 'tank_mg') shots++; return off(...a); };
    run(1, { fire: true }); out.shots = shots; c.weapons.fireBullet = off;
    // Durchfahrt der Straßenbrücke: von Norden nach Süden dem Fluss nach
    const R = window.__riverX, body = b.body, at = (z) => { body.position.set(R(z), -1.1, z); body.velocity.set(0, 0, 0); body.angularVelocity.set(0, 0, 0); body.quaternion.setFromAxisAngle(new b.C.Vec3(0, 1, 0), Math.PI); };
    at(-60);
    for (let t = 0; t < 14 && b.pos.z < 80; t += 0.1) { const z = b.pos.z + 14, w = Math.atan2(-(R(z) - b.pos.x), -(z - b.pos.z)), e = Math.atan2(Math.sin(w - b.yaw), Math.cos(w - b.yaw)); run(0.1, { moveY: 0.8, moveX: Math.max(-1, Math.min(1, -e * 2)) }); }
    out.bridge = Math.round(b.pos.z); out.bridgeHp = Math.round(b.hp);
    run(dt, { use: true }); out.left = !pl.vehicle; out.exit = [pl.position.x - b.pos.x, pl.position.y - b.pos.y, pl.position.z - b.pos.z].map((v) => +v.toFixed(1));
    const n = boats().length; b.takeDamage(9999, null); run(4); out.wreck = b.wreck; run(6); out.sunk = +(b.pos.y + 1.2).toFixed(1);
    b.deadT = 100; run(0.1); out.back = boats().length === n && !boats().some((v) => v.wreck);
    return out;
  });
  console.log(JSON.stringify(r));
  check('4 Boote schwimmen', r.berths.length === 4 && r.berths.every((b) => b.up > 0.97 && Math.abs(b.y + 1.2) < 0.4 && b.depth > 0.4));
  check('Einsteigen, Anzeige', r.inside && r.hud.name === 'BOOT');
  check('Fahrt', r.v4 > 7 && r.dist > 15 && r.up > 0.9, `${r.v4} m/s`);
  check('Lenken nach rechts', r.turn < -0.4, String(r.turn));
  check('Bremsen', r.braked < 2.5, String(r.braked));
  check('MG', r.shots >= 8, String(r.shots));
  check('unter der Straßenbrücke durch', r.bridge >= 80 && r.bridgeHp > 250, `z ${r.bridge}, ${r.bridgeHp} HP`);
  check('Aussteigen', r.left, r.exit.join());
  check('Wrack und Wiederkehr', r.wreck && r.back, `Lage ${r.sunk} m`);
  if (opt('shot', '')) {
    await g.page.evaluate(() => {
      const c = window.__game, b = c.vehicles.list.find((v) => v.isBoat && v.team === 'A'), p = b.pos; b.setDriver(c.player); c.player.vehicle = b;
      c.weapons.debug.vm.setHidden(true); document.getElementById('hud').style.display = 'none';
      c.camera.position.set(p.x + 5.5, p.y + 2.4, p.z - 5); c.camera.lookAt(p.x, p.y + 0.4, p.z); c.camera.updateMatrixWorld(true);
      for (let i = 0; i < 40; i++) { c.world.farView.refresh(); c.world.update(0.05); }
      c.render.followShadow(c.camera.position); c.render.render();
    });
    await g.page.screenshot({ path: opt('shot', '') });
  }
} catch (e) { bad++; console.log('FEHLER', e.message.slice(0, 600)); }
if (g.errors.length) { bad++; console.log(g.errors.slice(0, 4).join('\n').slice(0, 1200)); }
await g.close();
console.log(bad ? 'BOOT-TEST: ' + bad + ' Fehler' : 'BOOT-TEST OK');
process.exit(bad ? 1 : 0);
