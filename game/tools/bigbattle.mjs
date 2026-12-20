// Messwerkzeug Grossschlacht (Bauplan 19 E1): startet Frontlinie mit vielen Bots und misst KI und Zeichnen.
// Meldet: KI-ms je 1/30-s-Tick (Mittel/p95/Spitze), ms je Teilsystem, Zeichenaufrufe, Dreiecke, Starrkoerper,
// JS-Heap, Festhaenger > 20 s, Abschuesse/min, Bots (gesamt/lebendig/Instanzen), FPS (SwiftShader: nicht belastbar), Konsolenfehler.
// Nutzt den Testschalter bigtest=1 (erlaubt t=80 auf frontline-nord) - nur fuer Tests.
// Usage: flock /tmp/browser.lock env NODE_PATH=$(npm root -g) node game/tools/bigbattle.mjs
//          [--map frontline-nord] [--team 80] [--seconds 300] [--q low] [--d medium] [--fpsSeconds 8] [--json out.json] [--extra "&ailod=0"]
// --focus mid: Spieler steht unverwundbar am mittleren Stützpunkt (Nahkampf-Messung: Abschüsse im 120-m-Umkreis).
// E2: zusätzlich p99, Ticks > 9 ms, Abschüsse im 120-m-Umkreis des Spielers (killsNearPerMin) und KI-Stufen (lodTiers nah/Mitte/fern).
// E7: --battle meldet zusaetzlich Grossschlacht-Werte (Rollen/Kommandanten, Stuetzpunkt-Besitzer, Fahrzeug-Nutzung, Fahrzeug-Verluste, Rundenende per
//     --endcheck). Beispiel: --map havelheide --team 80 --seconds 900 --battle --endcheck
// E3: Speicher Navigation (navMB, Kacheln) und Höhenraster (heightMB), Wegsuche-Zähler (navStats); Testkarte: --map bigtest.
import fs from 'node:fs';
import { cli, openGame } from './lib.mjs';

const { opt, flag } = cli(['battle', 'endcheck', 'nojets']);
const mapId = opt('map', 'frontline-nord'), team = opt('team', '80'), seconds = parseFloat(opt('seconds', '300'));
const q = opt('q', 'low'), battle = flag('battle'), endcheck = flag('endcheck'), diff = opt('d', 'medium'), fpsSeconds = parseFloat(opt('fpsSeconds', '8')), jsonOut = opt('json', null), extra = opt('extra', ''), focus = opt('focus', '');

/** E7: laeuft IN der Seite (wird als Text eingespielt): Besitzerwechsel/Umkampf der Stuetzpunkte, Kommandanten je Trupp, Fahrzeug-Nutzung und -Verluste. */
function trackBattle(g, S, i) {
  const B = S.bb || (S.bb = { owners: {}, contested: {}, flips: 0, roleSamples: 0, noCmd: 0, deadCmd: 0, gapMax: 0, used: {}, dead: {}, seen: new Set() });
  const fl = g.match.frontline;
  for (const p of fl.posts) {
    const o = (B.owners[p.id] = B.owners[p.id] || new Set([p.owner || '-']));
    if (!o.has(p.owner || '-')) { o.add(p.owner || '-'); B.flips++; }
    if (p.contested) B.contested[p.id] = (B.contested[p.id] || 0) + 1;
  }
  if (i % 30 === 0) {
    B.roleSamples++;
    for (const r of fl.battle.roles.report()) {
      if (!r.commander) B.noCmd++;
      else if (!r.commanderAlive) B.deadCmd++;
      if (r.gap > B.gapMax) B.gapMax = r.gap;
    }
    const ready = {}, full = { n: 0 }; let away = 0;   // E11: einsatzbereite Fahrzeuge je Art und Seite (Verlauf), Fahrzeuge mit voller Physik
    for (const v of g.vehicles.list) {
      const k = v.kind + (v.transporter ? '-T' : '') + v.team;
      B.all = B.all || {}; B.all[v.id] = k;
      if (v.driver || v.passenger || (v.cargo && v.cargo.some(Boolean))) B.used[v.id] = k;
      if (!v.dead && !v.wreck && !v.driver && !v.passenger && !v.isJet && Math.hypot(v.body.position.x - v.spot.x, v.body.position.z - v.spot.z) > 25) away++;   // leer, weit vom Standplatz
      if (!v.dead && !v.wreck) { ready[k] = (ready[k] || 0) + 1; if (!v.isJet && !v.isHeli && !v.kin && !v.frozen) full.n++; }
      const sk = k + '@' + Math.round(v.spot.x / 8) + ',' + Math.round(v.spot.z / 8);   // Standplatz: genutzt mindestens einmal?
      (B.spotsAll = B.spotsAll || {})[sk] = k;
      if (v.driver || v.passenger || (v.cargo && v.cargo.some(Boolean))) (B.spotsUsed = B.spotsUsed || {})[sk] = k;
      if ((v.dead || v.wreck) && !B.seen.has(v)) { B.seen.add(v); B.dead[k] = (B.dead[k] || 0) + 1; const a = v.lastAttacker, ak = a ? (a.vehicle ? a.vehicle.kind + (a.vehicle.transporter ? '-T' : '') : 'Fussvolk') : 'kein Angreifer'; (B.deadBy = B.deadBy || {})[k + ' <- ' + ak] = ((B.deadBy || {})[k + ' <- ' + ak] || 0) + 1; }
      if (v.isJet && (v.dead || v.wreck) && !(B.jetDead = B.jetDead || {})[v.id]) { const a = v.lastAttacker; B.jetDead[v.id] = `${v.team}: ${a ? (a.vehicle ? a.vehicle.kind : 'Fussvolk') + ' ' + a.team : 'Absturz/kein Angreifer'} agl ${v.agl | 0} v ${v.speed | 0} t ${Math.round(g.time)}s Zustand ${v.pilotState} ${v.crashKind || ''} ${v.crashWhat || ''} bei ${v.body.position.x | 0},${v.body.position.y | 0},${v.body.position.z | 0}`; }
      if (v.isJet) {   // E10: pro Jet Sekunden: mit Pilot am Boden fast stehend (ausser Parken/Rollen), in der Luft, ohne Pilot
        const J = (B.jets = B.jets || {})[v.id] = (B.jets || {})[v.id] || { team: v.team, still: 0, stillMax: 0, air: 0, idle: 0, seated: 0 };
        const st = v.driver && v.driver.drive ? v.driver.drive.state : '';
        if (!v.driver) J.idle++; else J.seated++;
        if (!v.grounded) J.air++;
        if (v.driver && v.grounded && v.speed < 1.5 && st !== 'spin' && st !== 'turn') { J.still++; if (J.still > J.stillMax) J.stillMax = J.still; } else J.still = 0;
      }
      if (v.driver && !v.isJet && !v.isHeli && v.speed < 0.8 && v.driver.drive && v.driver.drive.state === 'drive') { const m = (B.stillVeh = B.stillVeh || new Map()); const r = m.get(v) || { n: 0 }; r.n++; m.set(v, r); B.stillMax = Math.max(B.stillMax || 0, r.n); } else if (B.stillVeh) B.stillVeh.delete(v);
    }
    B.fullMax = Math.max(B.fullMax || 0, full.n);
    const tt = Math.round(g.time);
    if (tt % 30 === 0 && B.lastTl !== tt) { B.lastTl = tt; (B.timeline = B.timeline || []).push({ t: tt, ...ready, full: full.n, away }); }   // alle 30 s
  }
}

/** In der Seite: simuliert `sec` Sekunden in Schritten von 1/30 s und misst je System. */
function simChunk([sec, focus, bb]) {
  const state = window.__st || (window.__st = {});
  state.bbOn = !!bb;
  const g = window.__game, step = 1 / 30, n = Math.round(sec / step);
  const S = state.S || (state.S = { ai: [], sys: {}, kills: 0, near: 0, stuck: new Map(), simT: 0, maxStuck: 0, draw: [], bots: 0 });
  if (!state.hooked) {
    state.hooked = true;
    g.events.on('kill', (e) => { S.kills++; const kv = e && e.killer && e.killer.vehicle, kk = kv ? kv.kind + (kv.transporter ? '-T' : '') : 'Fussvolk'; (S.killsBy = S.killsBy || {})[kk] = ((S.killsBy || {})[kk] || 0) + 1; const v = e && e.victim, p = g.player; if (v && p && Math.hypot(v.position.x - p.position.x, v.position.z - p.position.z) < 120) S.near++; });
  }
  const T = (k, t0) => { const t = performance.now(); S.sys[k] = (S.sys[k] || 0) + t - t0; return t; };
  if (!state.losWrapped) {   // E10: Sichtstrahlen (physics.lineOfSight) je Tick zaehlen (KI-Spitzen der Panzer-/Heli-Zielsuche)
    state.losWrapped = true;
    const P = g.physics, orig = P.lineOfSight.bind(P);
    S.los = { tick: 0, sum: 0, max: 0, ticks: 0, over100: 0 };
    P.lineOfSight = (...a) => { S.los.tick++; return orig(...a); };
  }
  if (focus && !state.focused && g.match.frontline) {   // Spieler an den mittleren Stützpunkt (einmal)
    state.focused = true;
    const ps = g.match.frontline.posts, p = ps[Math.floor(ps.length / 2)];
    g.player.position.set(p.x + 4, g.physics.heightAt(p.x + 4, p.z) + 0.1, p.z); g.player.velocity.set(0, 0, 0);
  }
  for (let i = 0; i < n && !g.match.over; i++) {
    g.time += step;
    if (focus) g.player.protectTimer = 1;
    let t = performance.now();
    g.player.update(step, g); t = T('player', t);
    g.ai.update(step); const aiMs = performance.now() - t; S.ai.push(aiMs); S.sys.ai = (S.sys.ai || 0) + aiMs; t = performance.now();
    g.weapons.update(step); t = T('weapons', t);
    g.classes.update(step); g.gameplay?.update(step); t = T('gameplay', t);
    g.destruct.update(step); t = T('destruct', t);
    g.rb.update(step); t = T('rb', t);
    g.levolution?.update(step); g.levoEvent?.update(step); t = T('levo', t);
    g.vehicles.update(step); t = T('vehicles', t);
    g.match.update(step); t = T('match', t);
    g.input.endFrame();
    S.simT += step;
    if (S.los) { const L = S.los; L.sum += L.tick; L.ticks++; if (L.tick > L.max) L.max = L.tick; if (L.tick > 100) L.over100++; L.tick = 0; }
    if (state.bbOn) window.__trackBattle(g, S, i);
    if (i % 30 === 0) {   // einmal je Sekunde: Festhaenger pruefen
      for (const b of g.ai.bots) {
        if (!b.alive) { S.stuck.delete(b); continue; }
        const r = S.stuck.get(b), p = b.position;
        if (!r || Math.hypot(p.x - r.x, p.z - r.z) > 1.5) S.stuck.set(b, { x: p.x, z: p.z, t: S.simT });
        else if (S.simT - r.t > S.maxStuck) S.maxStuck = S.simT - r.t;
      }
    }
  }
  g.render.render();
  const r = g.render.composer && g.render.sceneStats || g.renderer.info.render;
  S.draw.push({ calls: r.calls, tris: r.triangles });
  let far = 0, pelvis = 0;
  const m = g.ai.S.botRender?.meshes; if (m) { far = m.far.count; pelvis = m.pelvis.count; }
  const nav = g.ai.S.nav, navMB = nav.memoryMB ? nav.memoryMB() : +(['gh', 'sn', 'sh', 'sx', 'sz', 'sc', 'sg', 'edge', 'reach', 'cells', 'g', 'parent', 'stamp', 'closed', 'heapN', 'heapK', 'dirtyFlag', 'pairFlag'].reduce((b, k) => b + (nav[k] ? nav[k].byteLength : 0), 0) / 1048576).toFixed(1);
  S.navMax = Math.max(S.navMax || 0, navMB);
  return { navMB, navMax: S.navMax, tiles: nav.pool ? nav.pool.all.filter((t) => t.built).length : -1, navStats: nav.stats, heightMB: +(g.physics.grid.data.byteLength / 1048576).toFixed(1), lod: g.ai.S.lod && g.ai.S.lod.active ? g.ai.S.lod.counts.join('/') : 'aus', bodies: g.rb?.world?.bodies?.length ?? -1, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1, far, pelvis };
}

const g = await openGame({ query: `d=${diff}&t=${team}&q=${q}&map=${mapId}&m=frontlinie&bigtest=1${extra}` });
let out = {};
try {
  if (!(await g.waitStart(180000))) throw new Error('Spiel startete nicht: ' + g.errors[0]);
  const info = await g.page.evaluate(() => { const G = window.__game; return { actors: G.match.actors.length, bots: G.ai.bots.length, teamSize: G.settings.teamSize, map: G.settings.map, mode: G.settings.mode }; });
  console.log('Start:', JSON.stringify(info));
  if (flag('nojets')) await g.page.evaluate(() => { for (const v of window.__game.vehicles.list) if (v.isJet) v.crewCd = 1e9; });   // Vergleichslauf ohne Jet-Piloten
  if (battle) await g.page.evaluate(`window.__trackBattle = ${trackBattle.toString()}`);
  // 1) Echtzeit-FPS (Hauptschleife laeuft normal, SwiftShader)
  await g.page.evaluate(() => { window.__f = 0; const f = () => { window.__f++; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await g.page.waitForTimeout(fpsSeconds * 1000);
  const fps = await g.page.evaluate((s) => window.__f / s, fpsSeconds);
  // 2) Simulation in Abschnitten
  let mem = [], last = null;
  for (let done = 0; done < seconds; done += 10) {
    last = await g.page.evaluate(simChunk, [Math.min(10, seconds - done), focus, battle]).catch(async (e) => { console.log('chunk-Fehler', e.message); return null; });
    if (!last) break;
    mem.push(last.heapMB);
  }
  const res = await g.page.evaluate(() => {
    const G = window.__game, S = window.__st && window.__st.S;
    return { S: S && { los: S.los, ai: S.ai, sys: S.sys, kills: S.kills, near: S.near, simT: S.simT, maxStuck: S.maxStuck, draw: S.draw }, alive: G.ai.bots.filter((b) => b.alive).length, total: G.ai.bots.length, score: G.match.score, over: G.match.over };
  });
  let bb = null;
  if (battle) bb = await g.page.evaluate((endcheck) => {
    const G = window.__game, B = window.__st.S.bb, fl = G.match.frontline, cnt = (o) => Object.values(o).reduce((m, k) => (m[k] = (m[k] || 0) + 1, m), {});
    const r = {
      layout: fl.layout, posts: fl.posts.map((p) => ({ id: p.id, name: p.name, owners: [...B.owners[p.id]].join(''), contestedS: Math.round((B.contested[p.id] || 0) / 30), now: p.owner || '-' })),
      flips: B.flips, trupps: fl.battle.roles.report().map((t) => `${t.team}${t.trupp} ${t.style} ${t.commander} (${t.alive}/${t.members}, ${t.feuerteams} FT, Luecke ${t.gap}s, Wechsel ${t.changes})`),
      roleSamples: B.roleSamples, samplesWithoutCommander: B.noCmd, samplesCommanderDead: B.deadCmd, longestNoCommanderS: B.gapMax,
      vehicles: { seen: cnt(B.all || {}), used: cnt(B.used), destroyed: B.dead, destroyedBy: B.deadBy || {}, spotsUsed: Object.keys(B.spotsUsed || {}).length + '/' + Object.keys(B.spotsAll || {}).length, spotsUnused: Object.keys(B.spotsAll || {}).filter((k) => !(B.spotsUsed || {})[k]), fullPhysicsMax: B.fullMax, stillDriverMaxS: B.stillMax || 0, timeline: B.timeline || [], killsBy: window.__st.S.killsBy || {} }, feldherr: ['A', 'B'].map((t) => fl.battle.feldherr(t).name),
      jets: { stats: { ...G.vehicles.crews.jetStats }, scan: { ...G.vehicles.crews.scanStats }, deaths: Object.values(B.jetDead || {}), perJet: Object.values(B.jets || {}).map((j) => `${j.team}: Pilot ${j.seated}s, leer ${j.idle}s, Luft ${j.air}s, laengster Stillstand am Boden ${j.stillMax}s`) },
      spawns: [G.match.actors.length], timeLeft: Math.round(G.match.timeLeft), score: { ...G.match.score },
    };
    if (endcheck) {   // Rundenende regulaer: Zeit auf 3 s stellen und 5 s weiterspielen
      const g = G; g.match.timeLeft = 3;
      for (let i = 0; i < 150 && !g.match.over; i++) { g.time += 1 / 30; g.ai.update(1 / 30); g.match.update(1 / 30); }
      r.end = { over: g.match.over, winner: g.match.winner, score: { ...g.match.score } };
    }
    return r;
  }, endcheck);
  const S = res.S, a = [...S.ai].sort((x, y) => x - y), avg = (v) => v.reduce((s, x) => s + x, 0) / Math.max(1, v.length);
  const f1 = (v) => Math.round(v * 10) / 10;
  out = {
    map: mapId, team: +team, focus: focus || 'basis', extra, quality: q, difficulty: diff, simSeconds: f1(S.simT), ticks: a.length,
    aiMsMean: f1(avg(a)), aiMsP95: f1(a[Math.floor(a.length * 0.95)] || 0), aiMsMax: f1(a[a.length - 1] || 0), aiMsP99: f1(a[Math.floor(a.length * 0.99)] || 0), ticksOver9ms: a.filter((x) => x > 9).length,
    msPerSystemPerTick: Object.fromEntries(Object.entries(S.sys).map(([k, v]) => [k, f1(v / a.length)])),
    drawCalls: { mean: Math.round(avg(S.draw.map((d) => d.calls))), max: Math.max(...S.draw.map((d) => d.calls)) },
    triangles: { mean: Math.round(avg(S.draw.map((d) => d.tris))), max: Math.max(...S.draw.map((d) => d.tris)) },
    bodies: last && last.bodies, heapMB: { start: mem[0], end: mem[mem.length - 1], max: Math.max(...mem) },
    stuckOver20s: S.maxStuck > 20, maxStillSeconds: f1(S.maxStuck),
    kills: S.kills, killsPerMin: f1(S.kills / (S.simT / 60)), killsNear120: S.near, killsNearPerMin: f1(S.near / (S.simT / 60)), lodTiers: last && last.lod, score: res.score, matchOver: res.over,
    botsTotal: res.total, botsAlive: res.alive, actors: info.actors, instancesDetail: last && last.pelvis, instancesFar: last && last.far,
    navMB: last && last.navMB, navMBMax: last && last.navMax, navTiles: last && last.tiles, heightMB: last && last.heightMB, navStats: last && last.navStats,
    losPerTick: S.los && { mean: f1(S.los.sum / Math.max(1, S.los.ticks)), max: S.los.max, ticksOver100: S.los.over100 },
    fpsSwiftShader: f1(fps), errors: g.errors.length,
  };
  if (bb) out.battle = bb;
  console.log(JSON.stringify(out, null, 2));
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out, null, 2));
} catch (e) { console.log('FEHLER', e.message); g.errors.push(e.message); }
if (g.errors.length) console.log('Konsolenfehler:', g.errors.slice(0, 8).join('\n'));
await g.close();
process.exit(g.errors.length ? 1 : 0);
