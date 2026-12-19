// Prüfung Großwelt-Navigation (Bauplan 19 E3) auf der Testkarte bigtest (3 x 3 km):
//  1) Wegsuche über 2,5 km wie im Spiel (Knotenbudget je Tick, gestreckt über Bilder): ms gesamt, Ticks, Länge (Ziel <= 30 ms).
//  2) 40 Bots laufen zu 10 Zielen quer über die Karte (Start jeweils am weitesten entfernten Startpunkt): erreicht, Zeit, Versetzungen.
//  Dazu: Speicher Navigation (MB, Kacheln), Höhenraster (MB), KI-ms je Tick, Konsolenfehler.
// Usage: flock /tmp/browser.lock env NODE_PATH=$(npm root -g) node game/tools/bigtest-nav.mjs [--seconds 900] [--extra "&ailod=1"]
import { cli, openGame } from './lib.mjs';

const { opt } = cli();
const seconds = parseFloat(opt('seconds', '900')), extra = opt('extra', '');

function setup() {
  const g = window.__game, S = g.ai.S, nav = S.nav, T = window.__nt = { arrive: new Map(), ai: [], simT: 0 };
  const P = (x, z) => { const o = { x: 0, z: 0, y: 0 }; return nav.nearestFree(x, z, o, 10) ? [o.x, o.z] : [x, z]; };
  const targets = [[-1050, 350], [-450, -650], [-60, 0], [450, 650], [1050, -350], [-1130, 430], [1130, -430], [-300, -1150], [300, 1150], [1200, 950]].map(([x, z]) => P(x, z));
  const starts = [[-1300, 0], [1300, 0], [-1050, -1150], [1050, 1150], [-1150, 1100], [1150, -1100]];
  // 1) lange Wege mit Tick-Budget (wie PathService: 1000 Knoten je Tick)
  const long = [];
  for (const [a, b] of [[[-1300, 0], [1300, 0]], [[-1050, -1150], [1050, 1150]], [[1150, -1100], [-1150, 1100]], [[-1300, 0], [1050, -350]], [[1200, 950], [-450, -650]]]) {
    const gen = nav.pathGen(a[0], a[1], undefined, b[0], b[1], undefined);
    let r, ms = 0, ticks = 0;
    do { nav.budget = 1000; const t0 = performance.now(); r = gen.next(); ms += performance.now() - t0; ticks++; } while (!r.done);
    const p = r.value; let len = 0;
    if (p) for (let i = 2; i < p.length; i += 2) len += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
    long.push({ from: a, to: b, straight: Math.round(Math.hypot(b[0] - a[0], b[1] - a[1])), len: Math.round(len), ms: +ms.toFixed(1), ticks, partial: !p || p.partial });
  }
  // 2) 40 Bots: Ziel i % 10, Start = entferntester Startpunkt (+ Streuung), eigene Denkfunktion: nur laufen
  const bots = S.bots.slice(0, 40);
  if (g.vehicles && g.vehicles.crews) g.vehicles.crews.step = () => 0;    // keine Fahrzeuge: reine Laufwege
  return import('/js/ai/move.js').then(({ navTo, SPRINT }) => {
    bots.forEach((b, i) => {
      const t = targets[i % 10];
      let s = starts[0];
      for (const c of starts) if (Math.hypot(c[0] - t[0], c[1] - t[1]) > Math.hypot(s[0] - t[0], s[1] - t[1])) s = c;
      const [sx, sz] = P(s[0] + ((i * 37) % 60) - 30, s[1] + ((i * 53) % 60) - 30);
      b.position.set(sx, g.physics.heightAt(sx, sz) + 0.05, sz); b.velocity.set(0, 0, 0);
      b.path = null; b.hasGoal = false; b.pathFail = false;
      b.__t = t; b.__d0 = Math.round(Math.hypot(t[0] - sx, t[1] - sz));
    });
    const think0 = S.think;
    S.think = (bot, dt) => {
      if (!bot.__t) return think0(bot, dt);
      bot.hasLook = false; bot.wantFire = false;
      if (T.arrive.has(bot)) { bot.wantSpeed = 0; bot.usT = 0; return; }   // angekommen: Stehen ist Absicht (unstick.js)
      if (Math.hypot(bot.position.x - bot.__t[0], bot.position.z - bot.__t[1]) < 4) { T.arrive.set(bot, T.simT); bot.wantSpeed = 0; return; }
      navTo(bot, bot.__t[0], bot.__t[1], SPRINT, S, 2.5);
    };
    g.match.applyDamage = () => {};                                     // niemand stirbt (reine Wegprüfung)
    return { long, dists: bots.map((b) => b.__d0) };
  });
}

function sim(sec) {
  const g = window.__game, T = window.__nt, step = 1 / 30, n = Math.round(sec / step), S = g.ai.S;
  for (let i = 0; i < n; i++) {
    g.time += step;
    const t = performance.now(); g.ai.update(step); T.ai.push(performance.now() - t);
    g.input.endFrame(); T.simT += step;
  }
  const nav = S.nav;
  T.navMax = Math.max(T.navMax || 0, nav.memoryMB ? nav.memoryMB() : 0);
  const bots = S.bots.filter((b) => b.__t);
  return { arrived: bots.filter((b) => T.arrive.has(b)).length, total: bots.length, navMB: nav.memoryMB && nav.memoryMB(), tiles: nav.pool && nav.pool.all.filter((x) => x.built).length };
}

function report() {
  const g = window.__game, T = window.__nt, S = g.ai.S, nav = S.nav, bots = S.bots.filter((b) => b.__t);
  const a = [...T.ai].sort((x, y) => x - y), times = [...T.arrive.values()], speed = bots.filter((b) => T.arrive.has(b)).map((b) => b.__d0 / T.arrive.get(b));
  const left = bots.filter((b) => !T.arrive.has(b)).map((b) => ({ at: [Math.round(b.position.x), Math.round(b.position.z)], to: b.__t.map(Math.round), left: Math.round(Math.hypot(b.position.x - b.__t[0], b.position.z - b.__t[1])) }));
  return {
    arrived: T.arrive.size, total: bots.length, meanSec: Math.round(times.reduce((s, x) => s + x, 0) / Math.max(1, times.length)), maxSec: Math.round(Math.max(0, ...times)), meanSpeed: +(speed.reduce((x, y) => x + y, 0) / Math.max(1, speed.length)).toFixed(2), left,
    aiMsMean: +(a.reduce((s, x) => s + x, 0) / a.length).toFixed(2), aiMsP95: +a[Math.floor(a.length * 0.95)].toFixed(2), aiMsMax: +a[a.length - 1].toFixed(1),
    navMBMax: T.navMax, heightMB: +(g.physics.grid.data.byteLength / 1048576).toFixed(1), unstick: S.unstick && S.unstick.count, navStats: nav.stats, macroStats: nav.macro && nav.macro.stats,
    heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1,
  };
}

const g = await openGame({ query: `d=medium&t=21&q=low&map=bigtest&m=tdm&bigtest=1${extra}` });
let ok = false;
try {
  if (!(await g.waitStart(180000))) throw new Error('Spiel startete nicht: ' + g.errors[0]);
  const s = await g.page.evaluate(setup);
  console.log('Lange Wege (Tick-Budget 1000 Knoten):'); for (const l of s.long) console.log(' ', JSON.stringify(l));
  console.log('Startabstände Bots: min', Math.min(...s.dists), 'Mittel', Math.round(s.dists.reduce((x, y) => x + y, 0) / s.dists.length), 'max', Math.max(...s.dists));
  for (let done = 0; done < seconds; done += 30) {
    const r = await g.page.evaluate(sim, Math.min(30, seconds - done));
    console.log(`t=${done + 30}s erreicht ${r.arrived}/${r.total} nav ${r.navMB} MB Kacheln ${r.tiles}`);
    if (r.arrived === r.total) break;
  }
  const rep = await g.page.evaluate(report);
  console.log(JSON.stringify(rep, null, 2));
  ok = rep.arrived === rep.total && s.long.every((l) => l.ms <= 30 && !l.partial) && rep.navMBMax <= 64 && rep.heightMB <= 12;
  console.log(ok ? 'OK' : 'NICHT ERFÜLLT');
} catch (e) { console.log('FEHLER', e.message); g.errors.push(e.message); }
if (g.errors.length) console.log('Konsolenfehler:', g.errors.slice(0, 8).join('\n'));
await g.close();
process.exit(ok && !g.errors.length ? 0 : 1);
