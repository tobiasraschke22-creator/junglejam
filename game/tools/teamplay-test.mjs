// Test Zusammenspiel der Bots: Niederhalten und Flankieren kommen vor, keine doppelte Deckung, KI-Zeit je Tick, Festhänger.
// Usage: NODE_PATH=$(npm root -g) node game/tools/teamplay-test.mjs [--map berlin] [--m tdm] [--t 8] [--secs 90] [--d hard]
import { cli, openGame } from './lib.mjs';
const { opt } = cli([]);
let bad = 0;
const ok = (n, v, i = '') => { if (!v) bad++; console.log(`${v ? 'OK  ' : 'FEHLER'} ${n}${i ? ' · ' + i : ''}`); };
const g = await openGame({ query: `map=${opt('map', 'berlin')}&m=${opt('m', 'tdm')}&q=low&d=${opt('d', 'hard')}&t=${opt('t', '8')}&tod=day&w=clear` });
try {
  await g.waitStart(120000);
  await g.page.evaluate(() => { const c = window.__game; c.paused = true; window.__k = { n: 0, flank: 0, ai: 0, max: 0, ticks: 0, dup: 0, shots: 0 }; c.events.on('kill', (e) => { window.__k.n++; const k = e.killer || e.attacker; if (k && k.job && k.job.kind === 'flank') window.__k.flank++; }); });
  let r;
  for (let done = 0; done < Number(opt('secs', '90')); done += 10) r = await g.page.evaluate(() => {
    const c = window.__game, K = window.__k, h = 1 / 30;
    for (let i = 0; i < 300 && !c.match.over; i++) {
      c.time += h; c.player.protectTimer = 1; c.player.health = 100;
      const t = performance.now(); c.ai.update(h); const d = performance.now() - t; K.ai += d; K.max = Math.max(K.max, d); K.ticks++;
      c.weapons.update(h); c.classes.update(h); c.destruct.update(h); c.rb.update(h); c.vehicles.update(h); c.match.update(h);
      if (i % 15 === 0) { const b = c.ai.bots.filter((q) => q.alive && q.cs > 0); for (let x = 0; x < b.length; x++) for (let y = 0; y < x; y++) if (b[x].team === b[y].team && Math.hypot(b[x].cx - b[y].cx, b[x].cz - b[y].cz) < 1) K.dup++; }
    }
    return { ...K, flank0: K.flank, ...c.ai.S.team.count, stuck: c.ai.S.unstick.count };
  });
  ok('Niederhalten und Flankieren', r.support + r.flank > 0, `${r.support}x niederhalten, ${r.flank}x Seite, Abschüsse ${r.n}, davon ${r.flank0} von der Seite`);
  ok('keine doppelte Deckung', r.dup === 0, String(r.dup));
  ok('KI-Zeit', r.ai / r.ticks < 9, `${(r.ai / r.ticks).toFixed(2)} ms, Spitze ${r.max.toFixed(0)} ms, Festhänger ${r.stuck}`);
  ok('0 Konsolenfehler', !g.errors.length, g.errors.slice(0, 2).join(' | '));
} catch (e) { ok('Ablauf', false, e.message.slice(0, 300)); }
await g.close();
process.exit(bad ? 1 : 0);
