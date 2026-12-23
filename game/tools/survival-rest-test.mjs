// Test Überleben, Sonderfälle: in der Pause gefallen, Zuschauer-Hinweis, keine Gegner in der Luft, wenige Reste halten die Welle nicht auf.
// Usage: NODE_PATH=$(npm root -g) node game/tools/survival-rest-test.mjs [--map gebirge]
import { cli, openGame } from './lib.mjs';
const { opt } = cli([]), map = opt('map', 'gebirge');
let bad = 0;
const ok = (n, v, i = '') => { if (!v) bad++; console.log(`${v ? 'OK  ' : 'FEHLER'} ${map} ${n}${i ? ' · ' + i : ''}`); };
const g = await openGame({ query: `map=${map}&m=survival&q=low&d=medium&t=5&w=clear&tod=day`, viewport: { width: 640, height: 360 } });
try {
  await g.waitStart(100000);
  const r = await g.page.evaluate(() => {
    const c = window.__game, m = c.match, sv = m.survival, h = 1 / 30, p = c.player, out = {};
    c.paused = true;
    const foes = () => m.actors.filter((a) => a.team === 'B' && a.alive);
    const tick = (n, each) => { for (let i = 0; i < n && !m.over; i++) { c.time += h; c.ai.update(h); c.gameplay.update(h); c.vehicles.update(h); m.update(h); each?.(); } };
    const text = () => [...document.querySelectorAll('body *')].some((e) => !e.children.length && e.textContent.startsWith('ZUSCHAUER:'));
    p.alive = false; p.health = 0;                                 // in der ersten Pause gefallen
    tick(60); out.down = !p.alive;
    for (let i = 0; i < 400 && sv.wave < 1; i++) tick(1);
    out.back = [sv.wave, p.alive];
    p.maxHealth = p.health = 1e6;
    let air = 0;
    tick(20 * 30, () => { for (const a of foes()) if (a.vehicle?.isJet || a.vehicle?.isHeli) air++; });
    out.air = air;
    p.alive = false; c.gameplay.spectator.poll?.(); c.player.deathTime = 9; p.update(h, c); c.gameplay.update(h); out.spec = [c.gameplay.spectator.active, text()]; p.alive = true; c.gameplay.spectator.stop();
    sv.left = 0; const keep = foes().slice(0, 1); for (const a of foes()) if (!keep.includes(a)) { a.alive = false; a.health = 0; }
    for (const a of keep) a.health = a.maxHealth = 1e6;
    sv.restT = 0; tick(21 * 30); out.reveal = sv.reveal;
    sv.restT = 149; tick(60); out.done = [sv.cleared, sv.pause > 0, keep[0]?.alive];
    return out;
  });
  ok('In der Pause gefallen: bleibt bis zur Welle liegen', r.down); ok('steht mit der Welle wieder auf', r.back[0] === 1 && r.back[1], r.back.join());
  ok('kein Gegner in Jet oder Hubschrauber', r.air === 0, String(r.air));
  ok('Zuschauer-Hinweis sichtbar', r.spec[0] && r.spec[1], r.spec.join());
  ok('letzter Gegner erscheint auf der Karte', r.reveal); ok('Welle endet trotz eines Rests', r.done[0] === 1 && r.done[1], r.done.join());
} catch (e) { ok('Ablauf', false, e.message.slice(0, 300)); }
ok('0 Konsolenfehler', !g.errors.length, g.errors.slice(0, 3).join(' | ').slice(0, 400));
await g.close(); process.exit(bad ? 1 : 0);
