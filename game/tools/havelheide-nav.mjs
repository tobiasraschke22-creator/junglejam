// Prüfung Karte Havelheide (Bauplan 19 E5): Erreichbarkeit von beiden Basen aus, zu Fuß (Navigation) und per Fahrzeug (Jeep + Panzer, Routenplaner der Bots).
// Ziele: 7 Stützpunkte, alle Brücken/Furten/Schleuse, beide Flugfelder (Start + Ende der Rollbahn). Dazu: Rollbahn-Gefälle (< 1 %), Höhenraster/Navigationsspeicher.
// Usage: flock /tmp/browser.lock env NODE_PATH=$(npm root -g) node game/tools/havelheide-nav.mjs [--extra "&foo=1"]
import { cli, openGame } from './lib.mjs';

const { opt } = cli();
const extra = opt('extra', '');

async function run() {
  const g = window.__game, nav = g.ai.S.nav, ph = g.physics;
  const plan = await import('/js/maps/havelheide/plan.js'), af = await import('/js/maps/airfield.js');
  const terr = await import('/js/maps/havelheide/terrain.js'), route = await import('/js/vehicles/bot/route.js');
  const P = (x, z) => { const o = { x: 0, z: 0, y: 0 }; return nav.nearestFree(x, z, o, 12) ? [o.x, o.z] : [x, z]; };
  const targets = [];
  for (const f of plan.FLAGS) targets.push({ kind: 'Flagge', id: f.id + ' ' + f.name, x: f.x, z: f.z });
  for (const c of plan.CROSSINGS) targets.push({ kind: 'Querung', id: c.id, x: c.x, z: c.z });
  for (const F of terr.AIRFIELDS) for (const a of [-F.len / 2 + 20, F.len / 2 - 20]) { const w = af.afWorld(F, a, 0); targets.push({ kind: 'Flugfeld', id: F.id + (a < 0 ? ' Anfang' : ' Ende'), x: w.x, z: w.z }); }
  const bases = [['A', plan.BASES.A], ['B', plan.BASES.B]];
  const foot = (a, b) => {
    const gen = nav.pathGen(a[0], a[1], undefined, b[0], b[1], undefined);
    let r, ms = 0;
    do { nav.budget = 4000; const t0 = performance.now(); r = gen.next(); ms += performance.now() - t0; } while (!r.done);
    const p = r.value; let len = 0;
    if (p) for (let i = 2; i < p.length; i += 2) len += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
    return { ok: !!p && !p.partial, len: Math.round(len), ms: +ms.toFixed(0) };
  };
  const veh = (kind, a, b) => {
    const t0 = performance.now(), w = route.findRoute(g, kind, a[0], a[1], b[0], b[1]);
    let len = 0, p = a;
    if (w) for (const q of w) { len += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; }
    const end = w && w[w.length - 1];
    return { ok: !!w && Math.hypot(end[0] - b[0], end[1] - b[1]) < 30, len: Math.round(len), ms: +(performance.now() - t0).toFixed(0) };
  };
  const rows = [];
  for (const t of targets) for (const [bn, B] of bases) {
    const s = P(B.x, B.z), d = P(t.x, t.z);
    rows.push({ kind: t.kind, id: t.id, base: bn, straight: Math.round(Math.hypot(t.x - B.x, t.z - B.z)), foot: foot(s, d), jeep: veh('jeep', [B.x, B.z], [t.x, t.z]), tank: veh('tank', [B.x, B.z], [t.x, t.z]) });
  }
  // Rollbahn: Gefälle längs (alle 20 m) und quer (Breite), maximal in %
  const runway = terr.AIRFIELDS.map((F) => {
    let along = 0, across = 0, lo = 1e9, hi = -1e9;
    for (let a = -F.len / 2; a <= F.len / 2; a += 10) for (let b = -F.width / 2; b <= F.width / 2; b += F.width / 2) {
      const w = af.afWorld(F, a, b), w2 = af.afWorld(F, a + 10, b), w3 = af.afWorld(F, a, b + F.width / 2);
      const h = ph.heightAt(w.x, w.z); lo = Math.min(lo, h); hi = Math.max(hi, h);
      if (a + 10 <= F.len / 2) along = Math.max(along, Math.abs(ph.heightAt(w2.x, w2.z) - h) / 10 * 100);
      if (b + F.width / 2 <= F.width / 2) across = Math.max(across, Math.abs(ph.heightAt(w3.x, w3.z) - h) / (F.width / 2) * 100);
    }
    return { id: F.id, alongPct: +along.toFixed(2), acrossPct: +across.toFixed(2), range: +(hi - lo).toFixed(2) };
  });
  return { rows, runway, navMB: nav.memoryMB && +nav.memoryMB().toFixed(1), heightMB: +(ph.grid.data.byteLength / 1048576).toFixed(1) };
}

const g = await openGame({ query: `d=medium&t=16&q=low&map=havelheide&m=frontlinie${extra}` });
let ok = false;
try {
  if (!(await g.waitStart(180000))) throw new Error('Spiel startete nicht: ' + g.errors[0]);
  const r = await g.page.evaluate(run);
  const f = (x) => (x.ok ? `${x.len} m/${x.ms} ms` : 'NEIN');
  for (const w of r.rows) console.log(`${w.kind.padEnd(8)} ${w.id.padEnd(28)} von ${w.base} (${String(w.straight).padStart(4)} m)  Fuß ${f(w.foot).padEnd(14)} Jeep ${f(w.jeep).padEnd(14)} Panzer ${f(w.tank)}`);
  console.log('Rollbahnen:', JSON.stringify(r.runway), 'Navigation MB', r.navMB, 'Höhenraster MB', r.heightMB);
  const bad = r.rows.filter((w) => !w.foot.ok || !w.jeep.ok || !w.tank.ok);
  const rwBad = r.runway.filter((w) => w.alongPct >= 1 || w.acrossPct >= 1);
  console.log(`Ziele: ${r.rows.length} Wege, nicht erreichbar: ${bad.length}; Rollbahn >= 1 %: ${rwBad.length}`);
  ok = !bad.length && !rwBad.length;
  console.log(ok ? 'OK' : 'NICHT ERFÜLLT');
} catch (e) { console.log('FEHLER', e.message); g.errors.push(e.message); }
if (g.errors.length) console.log('Konsolenfehler:', g.errors.slice(0, 8).join('\n'));
await g.close();
process.exit(ok && !g.errors.length ? 0 : 1);
