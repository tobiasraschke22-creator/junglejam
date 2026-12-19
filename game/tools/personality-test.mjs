// Test Persönlichkeiten + KI-Kommandanten (Bauplan 19 E8). Frontlinie mit vielen Bots, simuliert ohne Rendern (wie bigbattle.mjs).
// Prüft: (1) Draufgänger halten im Mittel >= 25 % kleineren Feindabstand als Vorsichtige, Vorsichtige >= 25 % mehr Zeit in Deckung;
// (2) jeder KI-Trupp-Kommandant gibt in der Testzeit >= 6 eigene Befehle; (3) die Einheiten einer Seite verteilen sich auf >= 3 Sektoren;
// (4) gleiche Persönlichkeiten bei gleichem Rundenstart (zweiter Seitenstart); (5) KI-ms je Tick, 0 Konsolenfehler.
// Usage: flock /tmp/browser.lock env NODE_PATH=$(npm root -g) node game/tools/personality-test.mjs
//          [--map frontline-nord] [--team 32] [--seconds 600] [--d hard] [--extra "&pers=0"] [--json out.json] [--nodeterm]
// Mit --extra "&pers=0" laufen Persönlichkeiten + Kommandanten aus (Vergleichsmessung KI-ms); die Prüfungen 1-4 entfallen dann.
import fs from 'node:fs';
import { cli, openGame } from './lib.mjs';

const { opt, flag } = cli(['nodeterm']);
const mapId = opt('map', 'frontline-nord'), team = opt('team', '32'), seconds = parseFloat(opt('seconds', '600')), diff = opt('d', 'hard'), extra = opt('extra', ''), jsonOut = opt('json', null);
const off = /pers=0/.test(extra);

function chunk(sec) {
  const g = window.__game, step = 1 / 30, n = Math.round(sec / step);
  const T = window.__pt || (window.__pt = { ai: [], types: {}, sect: [], simT: 0, kills: 0 });
  if (!T.hooked) { T.hooked = true; g.events.on('kill', () => { T.kills++; }); }
  for (let i = 0; i < n && !g.match.over; i++) {
    g.time += step;
    g.player.protectTimer = 1;
    g.player.update(step, g);
    let t = performance.now();
    g.ai.update(step); T.ai.push(performance.now() - t);
    g.weapons.update(step); g.classes.update(step); g.gameplay?.update(step); g.destruct.update(step); g.rb.update(step);
    g.levolution?.update(step); g.levoEvent?.update(step); g.vehicles.update(step); g.match.update(step); g.input.endFrame();
    T.simT += step;
    if (i % 3 === 0) {            // 10 Hz abtasten
      const now = g.ai.S.time;
      for (const b of g.ai.bots) {
        if (!b.alive || b.role !== 'rifle' || b.vehicle) continue;   // Scharfschützen und Fahrzeugbesatzungen sind kein Vergleichsmaßstab
        const k = b.persona ? b.persona.id : 'none', r = T.types[k] || (T.types[k] = { n: 0, cover: 0, dn: 0, dsum: 0, bots: new Set() });
        r.n++; r.bots.add(b.id);
        if (b.cs > 0 || b.retreatUntil > now) r.cover++;
        if (b.lastFiredAt > (b._lf || 0) && b.target && b.target.alive) {   // Gefechtsabstand = Entfernung zum Ziel bei der Schussabgabe
          r.dn++; r.dsum += Math.hypot(b.target.position.x - b.position.x, b.target.position.z - b.position.z);
        }
        b._lf = b.lastFiredAt;
      }
    }
    if (i % 30 === 0 && g.match.frontline && g.match.frontline.commanders) {   // 1 Hz: Sektoren je Seite
      const gr = g.match.frontline.commanders.groups, row = {};
      for (const tm of ['A', 'B']) row[tm] = { units: gr[tm].length, sectors: new Set(gr[tm].filter((u) => u.sector >= 0).map((u) => u.sector)).size };
      if (T.simT > 20) T.sect.push(row);
    }
  }
  const fl = g.match.frontline;
  return { simT: T.simT, over: g.match.over, report: fl && fl.commanders ? fl.commanders.report() : [] };
}

const roster = () => window.__game.ai.bots.map((b) => b.name + ':' + (b.persona ? b.persona.id : '-') + ':' + b.team).join('|');
const g = await openGame({ query: `d=${diff}&t=${team}&q=low&map=${mapId}&m=frontlinie&bigtest=1${extra}` });
let out = {}, fails = [];
try {
  if (!(await g.waitStart(180000))) throw new Error('Spiel startete nicht: ' + g.errors[0]);
  const rosterA = await g.page.evaluate(roster);
  let last = null;
  for (let done = 0; done < seconds; done += 10) {
    last = await g.page.evaluate(chunk, Math.min(10, seconds - done));
    if (last.over) break;
  }
  const res = await g.page.evaluate(() => {
    const T = window.__pt;
    const types = Object.fromEntries(Object.entries(T.types).map(([k, r]) => [k, { bots: r.bots.size, samples: r.n, coverShare: r.cover / Math.max(1, r.n), enemyDist: r.dsum / Math.max(1, r.dn), distSamples: r.dn }]));
    return { types, sect: T.sect, ai: T.ai, kills: T.kills, simT: T.simT };
  });
  const a = [...res.ai].sort((x, y) => x - y), avg = (v) => v.reduce((s, x) => s + x, 0) / Math.max(1, v.length), f1 = (v) => Math.round(v * 10) / 10, f2 = (v) => Math.round(v * 100) / 100;
  out = { map: mapId, team: +team, difficulty: diff, extra, simSeconds: f1(res.simT), killsPerMin: f1(res.kills / (res.simT / 60)), aiMsMean: f1(avg(a)), aiMsP95: f1(a[Math.floor(a.length * 0.95)] || 0), aiMsMax: f1(a[a.length - 1] || 0) };
  if (!off) {
    const t = res.types, d = t.daredevil, c = t.cautious;
    out.types = Object.fromEntries(Object.entries(t).map(([k, r]) => [k, { bots: r.bots, coverPct: f1(r.coverShare * 100), enemyDistM: f1(r.enemyDist) }]));
    if (d && c) {
      out.distRatio = f2(d.enemyDist / c.enemyDist); out.coverRatio = f2(c.coverShare / Math.max(1e-6, d.coverShare));
      if (!(out.distRatio <= 0.75)) fails.push(`Feindabstand Draufgänger/Vorsichtige ${out.distRatio} > 0,75`);
      if (!(out.coverRatio >= 1.25)) fails.push(`Deckungszeit Vorsichtige/Draufgänger ${out.coverRatio} < 1,25`);
    } else fails.push('Draufgänger oder Vorsichtige fehlen in der Stichprobe');
    out.commanders = last.report.map((r) => ({ team: r.team, platoon: r.platoon, name: r.name, style: r.style, orders: r.orders, ordersPer600s: f1(r.orders * 600 / res.simT), kinds: r.kinds, smokes: r.smokes, sectors: r.sectors }));
    for (const r of out.commanders) if (r.ordersPer600s < 6) fails.push(`${r.name} (${r.team}${r.platoon}) nur ${r.orders} Befehle in ${f1(res.simT)} s`);
    const sec = { A: res.sect.map((r) => r.A.sectors), B: res.sect.map((r) => r.B.sectors) };
    out.sectors = { units: res.sect.length ? res.sect[res.sect.length - 1] : null, minA: Math.min(...sec.A), minB: Math.min(...sec.B), meanA: f1(avg(sec.A)), meanB: f1(avg(sec.B)) };
    if (!(out.sectors.minA >= 3 && out.sectors.minB >= 3)) fails.push(`Sektoren je Seite: min A ${out.sectors.minA}, B ${out.sectors.minB} (< 3)`);
  }
  await g.close();
  // (4) Gleicher Rundenstart = gleiche Persönlichkeiten: zweiter Seitenstart, Rangliste vergleichen
  if (!off && !flag('nodeterm')) {
    const g2 = await openGame({ query: `d=${diff}&t=${team}&q=low&map=${mapId}&m=frontlinie&bigtest=1${extra}` });
    if (await g2.waitStart(180000)) { const rosterB = await g2.page.evaluate(roster); out.sameRoster = rosterA === rosterB; if (!out.sameRoster) fails.push('Persönlichkeiten unterscheiden sich zwischen zwei Rundenstarts'); }
    else fails.push('zweiter Start fehlgeschlagen');
    for (const e of g2.errors) g.errors.push(e);
    await g2.close();
  }
  out.errors = g.errors.length; out.fails = fails;
  console.log(JSON.stringify(out, null, 2));
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out, null, 2));
} catch (e) { console.log('FEHLER', e.message); g.errors.push(e.message); try { await g.close(); } catch { /* schon zu */ } }
if (g.errors.length) console.log('Konsolenfehler:', g.errors.slice(0, 8).join('\n'));
console.log(fails.length ? 'FEHLGESCHLAGEN:\n' + fails.join('\n') : 'ALLES OK');
process.exit(g.errors.length || fails.length ? 1 : 0);
