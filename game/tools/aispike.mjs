// KI-Spitzen-Profiler (Bauplan 19 E13): simuliert die Grossschlacht und zerlegt jeden 1/30-s-Tick von ai.update in Eigenzeit je Teilsystem
// (Methoden von S, S.nav, Kachel-Pool, Bot, Koerper, Fahrzeug-Besatzungen werden mit einem Zeit-Stapel umhuellt). Meldet Mittel je Teil, Ticks > Schwelle
// und fuer die schlimmsten Ticks, welcher Teil sie ausgeloest hat. SwiftShader: nur CPU-Zeit zaehlt (belastbar).
// Usage: flock /tmp/browser.lock env NODE_PATH=$(npm root -g) node game/tools/aispike.mjs [--map havelheide] [--team 80] [--seconds 120] [--q medium] [--over 9] [--json out.json]
import fs from 'node:fs';
import { cli, openGame } from './lib.mjs';

const { opt } = cli();
const mapId = opt('map', 'havelheide'), team = opt('team', '80'), seconds = parseFloat(opt('seconds', '120')), q = opt('q', 'medium'), over = parseFloat(opt('over', '9')), jsonOut = opt('json', null);

function install() {
  const G = window.__game, S = G.ai.S, st = window.__sp = { stack: [], tick: {}, ticks: [], sum: {}, n: 0, worst: [] };
  const wrap = (obj, name, label) => {
    const orig = obj[name];
    if (typeof orig !== 'function' || orig.__sp) return;
    const w = function (...a) {
      const t0 = performance.now(), fr = { child: 0 };
      st.stack.push(fr);
      try { return orig.apply(this, a); } finally {
        st.stack.pop();
        const tot = performance.now() - t0, self = tot - fr.child;
        if (st.stack.length) st.stack[st.stack.length - 1].child += tot;
        st.tick[label] = (st.tick[label] || 0) + self;
      }
    };
    w.__sp = true; obj[name] = w;
  };
  const wrapAll = (obj, prefix) => { if (!obj) return; for (const k of Object.keys(obj)) if (typeof obj[k] === 'function') wrap(obj, k, prefix + '.' + k); };
  const proto = (o) => Object.getPrototypeOf(o);
  const wrapProto = (o, prefix) => { const p = proto(o); for (const k of Object.getOwnPropertyNames(p)) { const d = Object.getOwnPropertyDescriptor(p, k); if (k !== 'constructor' && d && typeof d.value === 'function') wrap(p, k, prefix + '.' + k); } };
  for (const k of ['nav', 'posts', 'lod', 'ragdolls', 'hazards', 'objective', 'memory', 'orders', 'unstick', 'botRender', 'paths', 'spatial', 'sense']) if (S[k] && typeof S[k] === 'object') wrapAll(S[k], k);
  if (S.nav && S.nav.pool) wrapAll(S.nav.pool, 'navpool');
  if (S.nav && S.nav.macro) wrapAll(S.nav.macro, 'navmacro');
  wrapAll(S, 'S'); ['lineOfSight', 'raycast', 'overlapSphere', 'moveBody', 'groundAt'].forEach((k) => G.physics[k] && wrap(G.physics, k, 'phys.' + k)); if (G.destruct) wrapAll(G.destruct, 'destruct');
  const b = G.ai.bots[0]; wrapProto(b, 'Bot'); wrapProto(b.body, 'Body');
  if (G.vehicles.crews) wrapAll(G.vehicles.crews, 'crews');
  st.sys = {};   // andere Systeme je Tick (nicht KI): Zeitreihe je Name, fuer p99 / Spitze
  for (const k of ['gameplay', 'vehicles', 'rb', 'weapons', 'destruct', 'match', 'classes', 'levoEvent', 'levolution']) {
    const o = G[k]; if (!o || typeof o.update !== 'function') continue;
    const u = o.update; st.sys[k] = [];
    o.update = function (...a) {
      const keep = st.tick; st.tick = {}; const t0 = performance.now(); const r = u.apply(this, a); const ms = performance.now() - t0; st.sys[k].push(ms);
      if (ms > window.__spOver) (st.sysWorst = st.sysWorst || []).push({ sys: k, t: +G.time.toFixed(1), ms: +ms.toFixed(1), top: Object.entries(st.tick).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([n, v]) => `${n} ${v.toFixed(1)}`) });
      st.tick = keep; return r;
    };
  }
  const V = G.vehicles; for (const k of ['physLod', 'poolRet', 'crews', 'seats', 'warn']) if (V[k]) wrapAll(V[k], 'veh.' + k);
  const seen = new Set(); for (const v of V.list) { const p = proto(v); if (!seen.has(p)) { seen.add(p); wrapProto(v, 'veh.' + (v.kind || 'x') + (v.isJet ? 'Jet' : v.isHeli ? 'Heli' : '')); } }
  const ai = G.ai, orig = ai.update;
  ai.update = function (dt) {
    st.tick = {}; const t0 = performance.now();
    orig.call(this, dt);
    const ms = performance.now() - t0; st.n++;
    st.ticks.push(ms);
    const heap = performance.memory.usedJSHeapSize, gc = st.lastHeap !== undefined && heap < st.lastHeap - 65536; st.lastHeap = heap;   // Heap faellt = GC lief in diesem Tick
    const parts = Object.values(st.tick).reduce((a, b) => a + b, 0);
    if (gc) { st.gcN = (st.gcN || 0) + 1; st.gcMs = (st.gcMs || 0) + ms; if (ms > window.__spOver) st.gcOver = (st.gcOver || 0) + 1; }
    if (ms > window.__spOver) st.unattr = (st.unattr || 0) + (ms - parts);
    if (ms > window.__spOver && !gc) { st.big = st.big || []; st.big.push({ t: +G.time.toFixed(1), ms: +ms.toFixed(1), unattr: +(ms - parts).toFixed(1) }); }
    for (const k in st.tick) st.sum[k] = (st.sum[k] || 0) + st.tick[k];
    if (ms > window.__spOver) { st.worst.push({ t: +G.time.toFixed(1), ms: +ms.toFixed(1), top: Object.entries(st.tick).sort((a, c) => c[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} ${v.toFixed(1)}`) }); }
  };
}

const g = await openGame({ query: `d=medium&t=${team}&q=${q}&map=${mapId}&m=frontlinie&bigtest=1`, viewport: { width: 640, height: 360 }, chromeArgs: ['--enable-precise-memory-info'] });
try {
  if (!(await g.waitStart(300000))) throw new Error('Spiel startete nicht: ' + g.errors[0]);
  await g.page.evaluate((o) => { window.__spOver = o; }, over);
  await g.page.evaluate(install);
  for (let done = 0; done < seconds; done += 20) await g.page.evaluate((s) => window.__game.simulate(s), Math.min(20, seconds - done));
  const r = await g.page.evaluate((o) => {
    const st = window.__sp, a = [...st.ticks].sort((x, y) => x - y), n = a.length, avg = a.reduce((s, x) => s + x, 0) / n;
    const mod = (m) => { const sums = new Array(m).fill(0), cnt = new Array(m).fill(0), ov = new Array(m).fill(0); st.ticks.forEach((x, i) => { if (i < 90) return; sums[i % m] += x; cnt[i % m]++; if (x > o) ov[i % m]++; }); return { mean: sums.map((v, i) => +(v / cnt[i]).toFixed(1)), over: ov }; };
    const sysOut = {}; for (const k in st.sys) { const v = [...st.sys[k]].sort((x, y) => x - y), m = v.length; sysOut[k] = m ? `mean ${(v.reduce((x, y) => x + y, 0) / m).toFixed(2)} p99 ${v[Math.floor(m * 0.99)].toFixed(1)} max ${v[m - 1].toFixed(1)} >9ms ${v.filter((x) => x > 9).length}` : '-'; }
    const cs = window.__game.vehicles.crews.stats;
    return { crewStats: { ...cs }, sysWorst: (st.sysWorst || []).sort((x, y) => y.ms - x.ms).slice(0, 12), sys: sysOut, mod30: mod(30), ticks: n, mean: +avg.toFixed(2), p95: +a[Math.floor(n * 0.95)].toFixed(1), p99: +a[Math.floor(n * 0.99)].toFixed(1), max: +a[n - 1].toFixed(1), over: a.filter((x) => x > o).length,
      parts: Object.entries(st.sum).sort((x, y) => y[1] - x[1]).slice(0, 18).map(([k, v]) => `${k} ${(v / n).toFixed(2)} ms/Tick`), gcTicks: st.gcN || 0, gcOverTicks: st.gcOver || 0, unattrOverMs: +((st.unattr || 0)).toFixed(0), overNoGc: (st.big || []).length, bigNoGc: (st.big || []).sort((x, y) => y.ms - x.ms).slice(0, 8), worst: st.worst.sort((x, y) => y.ms - x.ms).slice(0, 14) };
  }, over);
  console.log(JSON.stringify(r, null, 1));
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(r, null, 1));
} catch (e) { console.log('FEHLER', e.stack || e.message); g.errors.push(e.message); }
if (g.errors.length) console.log('Konsolenfehler:', g.errors.slice(0, 8).join('\n'));
await g.close();
process.exit(g.errors.length ? 1 : 0);
