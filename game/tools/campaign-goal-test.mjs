// Kampagne auf Havelheide: Kapitelmenü, Start, Nebenziel zählen und speichern, Sieg, Übertragung des Spielstands (alt und neu).
//   node game/tools/campaign-goal-test.mjs [--chapter 6] [--shot datei.png]
import { openGame } from './lib.mjs';
const opt = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const nr = Number(opt('chapter', '6'));
const g = await openGame({ menu: true, query: 'q=low&d=easy', viewport: { width: 1280, height: 720 }, init: `if (!sessionStorage.getItem('t')) { sessionStorage.setItem('t', '1'); localStorage.setItem('js-campaign-v1', '${nr}'); }` });
let bad = 0;
const check = (n, ok, info = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FEHL', n, info); };
try {
  const p = g.page;
  const codes = await p.evaluate(async () => {
    const T = await import('/js/career/transfer.js'), c = T.pack(), pre = c.slice(0, c.length - btoa(atobSafe(c)).length);
    function atobSafe(s) { for (let i = 0; i < 12; i++) { try { const j = atob(s.slice(i)); JSON.parse(j); return j; } catch { /* Vorspann länger */ } } return ''; }
    const d = JSON.parse(atob(c.slice(pre.length))); delete d.journey.goals; delete d.journey.full; d.journey.chapter = 3;
    const old = T.unpack(pre + btoa(JSON.stringify(d))); d.journey.chapter = 99;
    let threw = false; try { T.unpack(pre + btoa(JSON.stringify(d))); } catch { threw = true; }
    return { chapter: T.unpack(c).journey.chapter, old: old.journey.chapter, threw };
  });
  check('Spielstand-Übertragung: neu, alt, ungültig', codes.chapter === nr && codes.old === 3 && codes.threw, JSON.stringify(codes));
  await p.click('#campaign-open');
  check('11 Kapitel, die richtigen offen', await p.locator('#chapters > button').count() === 11 && await p.locator('#chapters > button:enabled').count() === nr + 1);
  if (opt('shot', '')) { await p.locator('#chapters [aria-current]').scrollIntoViewIfNeeded(); await p.screenshot({ path: opt('shot', '').replace('.png', '-menu.png') }); }
  await p.locator('#chapters > button').nth(nr).click();
  await p.waitForFunction(() => window.__game, null, { timeout: 60000 });
  for (let i = 0; i < 240 && !(await p.evaluate(() => window.__game.flow.is('playing'))); i++) {
    await p.evaluate(() => { document.querySelector('#intro button.go, #intro .go, #intro button:last-of-type')?.click(); document.querySelector('#class-pick button, .cls-card, .cls-go')?.click(); });
    await p.waitForTimeout(250);
  }
  const r = await p.evaluate(() => {
    const c = window.__game, pl = c.player, el = document.getElementById('chapter-goal'), out = { map: c.settings.map, size: c.settings.teamSize, before: el.textContent, saved: localStorage.getItem('js-settings') };
    c.paused = true;
    const f = c.match.frontline.flags[0], foe = c.match.actors.find((a) => a.team !== pl.team), G = c.chapterGoal;
    pl.alive = true; pl.position.set(f.x + 500, 0, f.z); c.events.emit('flagCaptured', { flag: f, team: pl.team }); out.far = el.textContent;
    for (let i = 0; i < 3; i++) { pl.position.set(f.x, 0, f.z); c.events.emit('flagCaptured', { flag: f, team: pl.team }); }
    for (let i = 0; i < 10; i++) c.events.emit('kill', { killer: pl, victim: foe, weapon: 'rifle' });
    const b = c.vehicles.list.find((v) => v.isBoat); pl.vehicle = b; b.speed = 10; for (let i = 0; i < 90; i++) G.update(0.5); pl.vehicle = null;
    for (const v of c.vehicles.list.filter((v) => v.team !== pl.team && !v.isJet).slice(0, 2)) { v.lastAttacker = pl; v.wreck = true; } G.update(1);
    out.after = el.textContent; out.stars = localStorage.getItem('js-campaign-goals');
    return out;
  });
  check('Karte und Teamgröße', r.map.startsWith('havelheide') && r.size >= 32, `${r.map} ${r.size}`);
  check('Nebenziel zählt nur in der Nähe', r.before === r.far, r.before);
  check('Nebenziel geschafft und gespeichert', /geschafft/.test(r.after) && r.stars === `[${nr}]`, `${r.after} ${r.stars}`);
  if (opt('shot', '')) await p.screenshot({ path: opt('shot', '') });
  await p.evaluate(() => { const c = window.__game; c.paused = false; c.match.score[c.player.team] = 5000; c.match.end(); });
  await p.waitForSelector('#btn-again', { state: 'visible' });
  check('Sieg öffnet das nächste Kapitel', await p.evaluate(() => localStorage.getItem('js-campaign-full') + '/' + localStorage.getItem('js-campaign-v1')) === `${nr + 1}/${Math.min(6, nr + 1)}`, await p.textContent('#btn-again'));
} catch (e) { bad++; console.log('FEHLER', e.message.slice(0, 500)); }
if (g.errors.length) { bad++; console.log(g.errors.slice(0, 4).join('\n').slice(0, 1200)); }
await g.close();
console.log(bad ? 'KAMPAGNE: ' + bad + ' Fehler' : 'KAMPAGNE OK');
process.exit(bad ? 1 : 0);
