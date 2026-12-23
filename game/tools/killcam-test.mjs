// Test der Todeskamera: Bot erwischt den Spieler auf Entfernung; Kamera muss zum Schützen, Karte muss stimmen, danach Zuschauer/Einsatz.
// Usage: NODE_PATH=$(npm root -g) node game/tools/killcam-test.mjs [--map berlin] [--q low] [--shots ordner]
import fs from 'node:fs';
import { cli, openGame } from './lib.mjs';
const { opt } = cli([]);
const shots = opt('shots', null);
let bad = 0;
const ok = (n, v, i = '') => { if (!v) bad++; console.log(`${v ? 'OK  ' : 'FEHLER'} ${n}${i ? ' · ' + i : ''}`); };
const g = await openGame({ query: `map=${opt('map', 'berlin')}&m=tdm&q=${opt('q', 'low')}&d=medium&t=5`, viewport: { width: 1000, height: 600 } });
const { page } = g, shot = async (n) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: `${shots}/${n}.png` }); } };
/** Tod auslösen und die Todeskamera von Hand bis `t` Sekunden weiterdrehen (hier laufen nur 2 bis 3 Bilder je Sekunde). */
const die = (t, on) => page.evaluate(([t, on]) => {
  const c = window.__game, p = c.player, b = c.ai.bots.find((x) => x.team !== p.team && x.alive);
  c.paused = true; c.opts.killCam = on;
  if (!p.alive) c.match.respawn(p);
  p.protectTimer = 0;
  b.position.set(p.position.x + 9, p.position.y, p.position.z + 6);
  for (let i = 0; i < 3 && p.alive; i++) c.match.applyDamage(p, 60, b, { weapon: 'rifle', headshot: i === 1 });
  c.input.state.fire = false;
  const at = b.position.clone(); c.ai.update(0.02); c.weapons.update(0.02); b.position.copy(at); c.ai.update(0.001);   // Figur steht an der neuen Stelle, eigene Waffe weg
  for (let s = 0; s < t; s += 0.05) { p.updateDeathCam(0.05, c); p.respawnTimer = Math.max(0.3, p.respawnTimer - 0.05); }
  c.hud.update(0.05);
  const d = document.querySelector('.h-death');
  return { active: c.gameplay.killcam.active, toKiller: c.camera.position.distanceTo(b.position), how: d.querySelector('.d-how').textContent, mark: d.querySelector('.d-mark').style.display, cls: d.className };
}, [t, on]);
try {
  await g.waitStart();
  const a = await die(1.6, true);
  await page.waitForTimeout(900);
  await shot('killcam');
  ok('Kamera beim Schützen', a.active && a.toKiller < 5, JSON.stringify(a));
  ok('Karte: Waffe, Entfernung, Restleben', /Sturmgewehr/.test(a.how) && /\d+ m/.test(a.how) && /hat noch \d+ Leben/.test(a.how));
  ok('Marke an deiner Stelle', a.mark === 'block');
  const b = await die(1.6, false);
  ok('abschaltbar', !b.active);
  const c = await page.evaluate(() => { const c = window.__game; c.opts.killCam = true; c.match.respawn(c.player); c.hud.update(0.05); return { active: c.gameplay.killcam.active, on: document.querySelector('.h-death').classList.contains('on') }; });
  ok('nach dem Einsatz alles weg', !c.active && !c.on);
} catch (e) { ok('Ablauf', false, e.message.split('\n')[0]); }
ok('0 Konsolenfehler', !g.errors.length, g.errors.slice(0, 3).join(' | '));
await g.close();
process.exit(bad ? 1 : 0);
