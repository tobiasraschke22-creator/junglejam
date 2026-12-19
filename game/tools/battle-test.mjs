// Test der Grossschlacht-Regeln (Bauplan 19 E7, Karte Havelheide): Menue (Teamgroessen nur auf havelheide, alte js-settings unveraendert,
// Netz-Sperre), Aufbau je Teamgroesse 32/48/64/80 (4 Trupps zu n/4 mit n/16 Feuerteams, 7 Stuetzpunkte, Fahrzeug-Pool, Spawnpunkte, Rundenlimits)
// und Sprung-Wiederkehr in einen eigenen Bot. Langer Lauf (900 s, Besitzerwechsel, KI-ms): bigbattle.mjs --map havelheide --team 80 --battle.
// Usage: flock /tmp/browser.lock env NODE_PATH=$(npm root -g) node game/tools/battle-test.mjs [--sizes 32,48,64,80] [--q low]
import { cli, openGame } from './lib.mjs';

const { opt } = cli();
const sizes = opt('sizes', '32,48,64,80').split(',').map(Number), q = opt('q', 'low');
const results = []; let fails = 0;
const check = (name, ok, info = '') => { results.push(`${ok ? 'OK  ' : 'FAIL'} ${name}${info ? ' · ' + info : ''}`); if (!ok) fails++; };
const POOL = { 32: [2, 1, 1, 1], 48: [3, 1, 2, 1], 64: [4, 2, 2, 2], 80: [4, 2, 3, 2] };      // Jeeps, Transporter, Panzer, Helis je Seite
const OLD = JSON.stringify({ difficulty: 'hard', teamSize: 24, mode: 'frontlinie', map: 'frontline-nord', realism: 'off', weather: 'rain', foo: { bar: [1, 2, 3] }, keys: { fire: 'KeyG' } });
const initOld = `try { if (!localStorage.getItem('js-settings')) localStorage.setItem('js-settings', ${JSON.stringify(OLD)}); } catch (e) {}`;

// ---- 1) Menue: Stufen je Karte, alte Einstellungen
{
  const g = await openGame({ menu: true, init: initOld, query: 'q=low' });
  try {
    await g.page.waitForFunction(() => document.getElementById('opt-teamsize') && document.querySelector('.seg[data-for="opt-teamsize"]'), null, { timeout: 60000 });
    const st = () => g.page.evaluate(() => ({
      size: document.getElementById('opt-teamsize').value, map: document.getElementById('opt-map').value, mode: document.getElementById('opt-mode').value,
      shown: [...document.querySelectorAll('.seg[data-for="opt-teamsize"] button')].filter((b) => !b.hidden).map((b) => b.dataset.v).join(','),
      on: (document.querySelector('.seg[data-for="opt-teamsize"] .on') || {}).dataset?.v, ls: localStorage.getItem('js-settings'),
    }));
    const set = (id, v) => g.page.evaluate(([id, v]) => { const s = document.getElementById(id); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]);
    let s = await st();
    check('alte js-settings: Werte erscheinen im Menue', s.size === '24' && s.map === 'frontline-nord' && s.mode === 'frontlinie' && s.on === '24', JSON.stringify([s.size, s.map, s.mode]));
    check('Frontlinie Nord: Stufen 8/16/24/32', s.shown === '8,16,24,32', s.shown);
    await set('opt-map', 'havelheide'); s = await st();
    check('Havelheide: Stufen 32/48/64/80, Auswahl rastet auf 32', s.shown === '32,48,64,80' && s.size === '32' && s.on === '32', JSON.stringify([s.shown, s.size]));
    const box = await g.page.evaluate(() => { const r = document.querySelector('.seg[data-for="opt-teamsize"]').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), innerWidth]; });
    check('Havelheide: Stufenzeile passt in das Fenster', box[0] >= 0 && box[1] <= box[2], JSON.stringify(box));
    await g.page.click('.seg[data-for="opt-teamsize"] button[data-v="80"]'); s = await st();
    check('Havelheide: 80 waehlbar', s.size === '80' && s.on === '80');
    await set('opt-map', 'gebirge'); s = await st();
    check('anderer Frontlinie-Karte: 80 faellt auf 16 zurueck, Stufen 8-32', s.size === '16' && s.shown === '8,16,24,32', JSON.stringify([s.size, s.shown]));
    await set('opt-map', 'havelheide'); await set('opt-teamsize', '64'); await set('opt-mode', 'tdm'); s = await st();
    check('Modus Teamkampf: Havelheide weg, Teamgroesse normal', s.map !== 'havelheide' && s.size === '5' && s.shown === '3,5,8', JSON.stringify([s.map, s.size, s.shown]));
    check('Menue schreibt js-settings nicht', s.ls === OLD);
    // Netz-Sperre: Raum erstellen, Havelheide + Frontlinie gewaehlt
    await set('opt-mode', 'frontlinie'); await set('opt-map', 'havelheide');
    await g.page.click('#btn-mp'); await g.page.click('#nl-create');
    await g.page.waitForFunction(() => !document.getElementById('nl-room').hidden, null, { timeout: 30000 }).catch(() => {});
    const net = await g.page.evaluate(() => ({ dis: document.getElementById('nl-startgame').disabled, txt: document.getElementById('nl-startgame').textContent }));
    check('Netz-Sperre: Start im Mehrspieler gesperrt', net.dis && /GROSSSCHLACHT/.test(net.txt), net.txt);
  } catch (e) { check('Menue-Test', false, e.message); }
  if (g.errors.length) check('Menue ohne Konsolenfehler', false, g.errors[0]);
  await g.close();
}

// ---- 2) Aufbau je Teamgroesse (+ alte Einstellungen bleiben nach dem Start erhalten)
for (const n of sizes) {
  const g = await openGame({ init: n === sizes[sizes.length - 1] ? initOld : null, query: `d=medium&t=${n}&q=${q}&map=havelheide&m=frontlinie` });
  try {
    if (!(await g.waitStart(180000))) throw new Error('Spiel startete nicht: ' + g.errors[0]);
    const r = await g.page.evaluate(() => {
      const G = window.__game, fl = G.match.frontline, cnt = {};
      for (const v of G.vehicles.list) { const k = v.kind + (v.transporter ? 'T' : '') + v.team; cnt[k] = (cnt[k] || 0) + 1; }
      G.simulate(8);
      const roles = fl.battle.roles.report();
      return { layout: fl.layout, posts: fl.posts.length, actorsA: G.match.actors.filter((a) => a.team === 'A').length, actorsB: G.match.actors.filter((a) => a.team === 'B').length,
        squadsA: fl.squads.list.A.length, platoonsA: new Set(fl.squads.list.A.map((s) => s.platoon)).size, roles, pool: G.poolPlaced, cnt,
        limits: [G.match.scoreLimit, Math.round(G.match.timeLeft)], ts: G.settings.teamSize, feld: [fl.battle.feldherr('A'), fl.battle.feldherr('B')].map((f) => f.isPlayer),
        spawns: [G.match.actors.length], ls: localStorage.getItem('js-settings'), over: G.match.over };
    });
    const per = n / 16, p = POOL[n];
    check(`${n}: ${n} gegen ${n}`, r.actorsA === n && r.actorsB === n && r.ts === n, `${r.actorsA}/${r.actorsB}`);
    check(`${n}: 4 Trupps, je ${per} Feuerteams (Trupps zu ${n / 4})`, r.layout.platoons === 4 && r.platoonsA === 4 && r.roles.filter((t) => t.team === 'A').every((t) => t.feuerteams === per && t.members === n / 4), JSON.stringify(r.roles.filter((t) => t.team === 'A').map((t) => [t.feuerteams, t.members])));
    check(`${n}: jeder Trupp hat einen Kommandanten`, r.roles.length === 8 && r.roles.every((t) => t.commander && t.commanderAlive));
    check(`${n}: Feldherr = Spieler (Seite A), KI (Seite B)`, r.feld[0] === true && r.feld[1] === false);
    check(`${n}: 7 Stuetzpunkte`, r.posts === 7);
    check(`${n}: Fahrzeug-Pool je Seite (Jeeps ${p[0]}, Transporter ${p[1]}, Panzer ${p[2]}, Helis ${p[3]}, 1 Jet)`,
      r.pool.jeep === 2 * p[0] && r.pool.transporter === 2 * p[1] && r.pool.tank === 2 * p[2] && r.pool.heli === 2 * p[3] && r.cnt.jetA === 1 && r.cnt.jetB === 1
      && r.cnt.jeepA === p[0] && r.cnt.jeepTA === p[1] && r.cnt.tankA === p[2] && r.cnt.heliA === p[3] && r.cnt.jeepB === p[0] && r.cnt.jeepTB === p[1] && r.cnt.tankB === p[2] && r.cnt.heliB === p[3], JSON.stringify(r.cnt));
    check(`${n}: Rundenlimits Grossschlacht (1000 Punkte, 30 min)`, r.limits[0] === 1000 && r.limits[1] > 1780 && r.limits[1] <= 1800, JSON.stringify(r.limits));
    if (n === sizes[sizes.length - 1]) {
      const o = JSON.parse(OLD), s = JSON.parse(r.ls || '{}');
      check('alte js-settings nach dem Start: unbekannte Felder und Tasten bleiben', JSON.stringify(s.foo) === JSON.stringify(o.foo) && s.keys && s.keys.fire === 'KeyG', JSON.stringify([s.foo, s.keys && s.keys.fire, s.teamSize]));
    }
    if (n === sizes[0]) {   // ---- 3) Sprung-Wiederkehr
      const j = await g.page.evaluate(() => {
        const G = window.__game, p = G.player, ph = G.match.frontline.battle.jump, btn = document.getElementById('battle-jump');
        G.simulate(3); p.protectTimer = 0;
        G.match.kill(p, null, { weapon: 'test', noScore: true });
        G.simulate(0.4);
        const early = !btn.hidden;
        G.simulate(2);
        const t = ph.target;
        return { early, shown: !btn.hidden, tname: t && t.name, tpos: t && [t.position.x, t.position.z], alive: p.alive, txt: btn.textContent.slice(0, 60) };
      });
      check('Sprung-Wiederkehr: Knopf erscheint erst nach kurzer Pause', !j.early && j.shown && !!j.tname, JSON.stringify(j));
      await g.page.keyboard.press('KeyF');
      const k = await g.page.evaluate((t) => {
        const G = window.__game, p = G.player, bot = G.ai.bots.find((b) => b.name === t.tname);
        return { alive: p.alive, at: [p.position.x, p.position.z], moved: bot ? Math.hypot(bot.position.x - p.position.x, bot.position.z - p.position.z) : -1, botAlive: bot && bot.alive, hidden: document.getElementById('battle-jump').hidden, actors: G.match.actors.length };
      }, j);
      check('Sprung-Wiederkehr: Spieler lebt im Koerper des Kameraden, Bot kehrt an der Basis wieder', k.alive && k.hidden && Math.hypot(k.at[0] - j.tpos[0], k.at[1] - j.tpos[1]) < 3 && k.botAlive && k.moved > 20 && k.actors === 2 * n, JSON.stringify(k));
    }
  } catch (e) { check(`${n}: Aufbau`, false, e.message); }
  if (g.errors.length) check(`${n}: ohne Konsolenfehler`, false, g.errors.slice(0, 3).join(' | '));
  await g.close();
}

console.log(results.join('\n'));
console.log(fails ? `\n${fails} FEHLER` : '\nALLES OK');
process.exit(fails ? 1 : 0);
