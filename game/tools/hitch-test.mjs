// Ruckler-Suche: simuliert Gefecht ohne Bild und misst je Teilsystem Mittel, 99-%-Wert, Spitze und Zahl der Aussetzer (> 8 ms).
// Usage: NODE_PATH=$(npm root -g) node game/tools/hitch-test.mjs [--map berlin] [--m tdm] [--t 8] [--secs 40]
import { cli, openGame } from './lib.mjs';
const { opt } = cli([]);
const g = await openGame({ query: `map=${opt('map', 'berlin')}&m=${opt('m', 'tdm')}&q=${opt('q', 'low')}&d=hard&t=${opt('t', '8')}&tod=day&w=clear` });
let bad = 0;
try {
  await g.waitStart(120000);
  await g.page.evaluate(() => {
    const c = window.__game; c.paused = true; const T = window.__T = {}, S = c.ai.S;
    window.__wrap = (o, k, n) => { const f = o[k]; if (!f) return; o[k] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { const d = performance.now() - t; (T[n] ||= []).push(d); const K = window.__tick; K[n] = (K[n] || 0) + d; } }; }; window.__tick = {}; window.__slow = [];
    const w = window.__wrap;
    w(S.paths, 'update', 'ai.paths'); w(S.posts, 'update', 'ai.posts'); w(S.ragdolls, 'update', 'ai.ragdolls'); w(S.ragdolls, 'start', 'ai.ragdollStart'); w(S.hazards, 'update', 'ai.hazards');
    w(S.botRender, 'update', 'ai.botRender'); w(S.unstick, 'step', 'ai.unstick'); w(S, 'think', 'ai.think'); w(S.lod, 'update', 'ai.lod'); if (S.objective) w(S.objective, 'update', 'ai.objective');
    const B = Object.getPrototypeOf(c.ai.bots[0]); w(B, 'moveStep', 'ai.move'); w(Object.getPrototypeOf(c.ai.bots[0].body), 'update', 'ai.body');
    for (const k of ['rebuildRect', 'updateRect', 'refresh', 'updateRegion', 'bake', 'step', 'flush', 'findPath']) w(S.nav, k, 'nav.' + k);
    if (S.navQueue) w(S.navQueue, 'flush', 'ai.navQueue');
  });
  for (let done = 0; done < Number(opt('secs', '40')); done += 10) await g.page.evaluate(() => {
    const c = window.__game, h = 1 / 30, T = window.__T, m = (n, f) => { const t = performance.now(); f(); (T[n] ||= []).push(performance.now() - t); };
    for (let i = 0; i < 300 && !c.match.over; i++) {
      c.time += h; c.player.protectTimer = 1; c.player.health = 100;
      window.__tick = {}; m('KI', () => c.ai.update(h)); { const d = T.KI.at(-1); if (d > 8) window.__slow.push([i, d, window.__tick]); } m('Waffen', () => c.weapons.update(h)); m('Klassen', () => c.classes.update(h)); m('Zerstörung', () => c.destruct.update(h)); m('Physik', () => c.rb.update(h));
      m('Fahrzeuge', () => c.vehicles.update(h)); m('Spiel', () => c.match.update(h)); m('Welt', () => c.world.update(h)); c.levoEvent?.update(h);
    }
  });
  const r = await g.page.evaluate(() => Object.entries(window.__T).map(([k, a]) => { const s = [...a].sort((x, y) => x - y); return [k, s.reduce((x, y) => x + y, 0) / s.length, s[Math.floor(s.length * 0.99)], s.at(-1), s.filter((x) => x > 8).length, s.length]; }).sort((a, b) => b[3] - a[3]));
  console.log('Teil'.padEnd(18), 'Mittel   99%  Spitze  >8ms  Aufrufe');
  for (const [k, a, b, m, n, c] of r) console.log(k.padEnd(18), a.toFixed(2).padStart(6), b.toFixed(1).padStart(6), m.toFixed(1).padStart(6), String(n).padStart(5), String(c).padStart(7));
  const slow = await g.page.evaluate(() => window.__slow.sort((a, b) => b[1] - a[1]).slice(0, 12).map(([i, d, t]) => `Bild ${i}: KI ${d.toFixed(1)} = ` + Object.entries(t).filter((e) => e[1] > 0.7).sort((a, b) => b[1] - a[1]).map((e) => e[0] + ' ' + e[1].toFixed(1)).join(', ')));
  console.log('Langsamste KI-Bilder:\n' + slow.join('\n'));
  if (g.errors.length) { bad = 1; console.log('FEHLER', g.errors.slice(0, 2).join(' | ')); }
} catch (e) { bad = 1; console.log('FEHLER', e.message.slice(0, 300)); }
await g.close();
process.exit(bad);
