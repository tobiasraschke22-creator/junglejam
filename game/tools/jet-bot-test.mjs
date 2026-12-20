// Bot jet pilots (Bauplan 19 E10), headless, game logic only: a bot walks to the parked jet, takes off, flies sorties, lands and parks on the
// strip; landing is also tried from random air positions (both fields). Reports states, stats, crashes. Exit code 1 on failed checks / console errors.
// Usage: flock /tmp/browser.lock env NODE_PATH=$(npm root -g) node game/tools/jet-bot-test.mjs [--map havelheide] [--seconds 240] [--landings 6]
import { cli, openGame } from './lib.mjs';

const { opt } = cli();
const map = opt('map', 'havelheide'), seconds = parseInt(opt('seconds', '240'), 10), landings = parseInt(opt('landings', '6'), 10);
const g = await openGame({ query: `map=${map}&m=frontlinie&d=hard&t=32&q=low&bigtest=1&w=sun` });
if (!(await g.waitStart(180000))) { console.log(g.errors.join('\n')); await g.close(); process.exit(1); }
const page = g.page, res = [];
const check = (name, ok, info = '') => { res.push(ok); console.log(`${ok ? 'OK  ' : 'FAIL'} ${name} ${info}`); };

// ---- sortie: bot walks to the jet, flies, lands (landOrder after `seconds`)
const NOENEMY = process.argv.includes('--air'), DEBUG = process.argv.includes('--debug'), DENSE = process.argv.includes('--dense');
const out = await page.evaluate(async ([seconds, DEBUG, NOENEMY]) => {
  const G = window.__game, cr = G.vehicles.crews, T = {};
  const jet = G.vehicles.list.find((v) => v.isJet && v.team === 'A');
  if (!NOENEMY) { cr.releaseAll(); for (const o of G.vehicles.list) if (o.isJet && o !== jet) o.crewCd = 1e9; }   // no dogfight in the sortie / landing tests (--air enables it)
  const bot = G.ai.bots.filter((b) => b.team === 'A' && b.alive && !b.isLeader)[0];
  const jp = jet.body.position;
  bot.position.set(jp.x + 14, G.physics.heightAt(jp.x + 14, jp.z) + 0.1, jp.z + 6); bot.velocity.set(0, 0, 0);
  cr.command(bot, jet, jet.spot.x, jet.spot.z);
  const dmg = []; G.events.on('damage', (e) => { if (e.target === bot) dmg.push(`${G.time.toFixed(0)}s ${e.amount && e.amount.toFixed ? e.amount.toFixed(0) : e.amount} von ${e.attacker && (e.attacker.name || e.attacker.team)} ${JSON.stringify(e.info || {}).slice(0, 80)}`); });
  const log = []; let last = '', seatedAt = -1, airT = -1, ldT = -1, minAgl = 1e9, crashed = false, maxSpeed = 0;
  const jetsAll = G.vehicles.list.filter((v) => v.isJet);
  for (let i = 0; i < seconds * 30 + 30 * 150; i++) {
    G.simulate(1 / 30, 1 / 30);
    const h = bot.drive, st = bot.vehicle ? (h ? h.state : '?') : 'foot';
    const t = i / 30;
    if (DEBUG && i % 150 === 0 && bot.vehicle) log.push(`  t${t.toFixed(0)} ${st} pos ${jp.x.toFixed(0)},${jp.y.toFixed(0)},${jp.z.toFixed(0)} agl ${jet.agl.toFixed(0)} v ${jet.speed.toFixed(0)} need ${bot.drive.need.toFixed(2)} pitch ${jet.pitch.toFixed(2)} bank ${jet.bank.toFixed(2)}`);
    if (st !== last) { log.push(`${t.toFixed(0)}s ${st} agl ${jet.agl.toFixed(0)} v ${jet.speed.toFixed(0)}`); last = st; }
    if (bot.vehicle === jet && seatedAt < 0) seatedAt = t;
    if (!jet.grounded && airT < 0) airT = t;
    if (!jet.grounded && !jet.dead && airT >= 0 && t > airT + 12 && bot.drive && !['return', 'approach'].includes(bot.drive.state)) minAgl = Math.min(minAgl, jet.agl);
    maxSpeed = Math.max(maxSpeed, jet.speed);
    if (jet.dead || jet.wreck) { crashed = true; log.push(`${t.toFixed(0)}s TOT hp ${jet.hp} at ${jet.body.position.x.toFixed(0)},${jet.body.position.y.toFixed(0)},${jet.body.position.z.toFixed(0)} attacker ${jet.lastAttacker ? 'ja' : 'nein'}`); break; }
    if (t > seconds && !jet.landOrder && airT >= 0 && !jet.grounded) jet.landOrder = true;
    if (airT >= 0 && jet.grounded && !bot.vehicle && t > 20) { ldT = t; break; }
  }
  return { dmg: dmg.slice(-4), log, seatedAt, airT, ldT, minAgl, crashed, maxSpeed, stats: cr.jetStats, grounded: jet.grounded, hp: jet.hp, driver: !!jet.driver, a: bot.alive };
}, [seconds, DEBUG, NOENEMY]);
console.log(out.log.join('\n'));
console.log(JSON.stringify({ ...out, log: undefined }));
check('Pilot sitzt im Jet', out.seatedAt > 0, `${out.seatedAt.toFixed(0)} s`);
check('Jet startet', out.airT > 0);
check('kein Absturz, nie unter 12 m ueber Grund', !out.crashed && out.minAgl > 12, `min ${out.minAgl.toFixed(0)} m`);
check('Landung auf der Bahn, Pilot steigt aus', out.ldT > 0 && out.grounded && !out.driver, `${out.ldT.toFixed(0)} s`);

// ---- landing trials from random air positions at both fields
for (const team of ['A', 'B']) {
  let ok = 0, fail = [];
  for (let k = 0; k < landings; k++) {
    const r = await page.evaluate(async ([team, k, DENSE]) => {
      const G = window.__game, cr = G.vehicles.crews, V = G.player.position.constructor;
      const { AIRFIELDS } = await import('/js/world/layout.js');
      const { afWorld, afLocal } = await import('/js/maps/airfield.js'); const _al = { a: 0, b: 0 };
      const { newJetDrive } = await import('/js/vehicles/jet/index.js');
      const F = AIRFIELDS.find((f) => f.team === team);
      const jet = G.vehicles.list.find((v) => v.isJet && v.team === team);
      const bot = G.ai.bots.filter((b) => b.team === team && b.alive && !b.isLeader && !b.vehicle)[0];
      if (G.match.over) return { ok: true, skip: 'Runde zu Ende' };
      if (jet.dead || jet.wreck) return { err: 'jet tot' };
      cr.releaseAll(); for (const o of G.vehicles.list) if (o.isJet) o.crewCd = 1e9;
      const ang = Math.random() * Math.PI * 2, rad = 500 + Math.random() * 1000, alt = 110 + Math.random() * 120; const ceil = G.physics.maxTerrain + 150;
      const x = Math.max(-1400, Math.min(1400, F.x + Math.cos(ang) * rad)), z = Math.max(-1400, Math.min(1400, F.z + Math.sin(ang) * rad));
      const yaw = Math.random() * 6.28;
      const gy = G.physics.heightAt(x, z), y = Math.min(gy + alt, ceil);
      jet.body.position.set(x, y, z); jet.prevPos.set(x, y, z); jet.q.setFromAxisAngle(new V(0, 1, 0), yaw);
      jet.speed = 90; jet.grounded = false; jet.sink = 0; jet.power = 0.7; jet.hp = jet.maxHp; jet.dead = false; jet.attitude(); jet.syncQuat();
      bot.position.set(x, y, z);
      const { seatBot } = await import('/js/vehicles/bot/seat.js');
      seatBot(G, jet, bot, 'driver');
      bot.drive = newJetDrive(jet, jet.spot.x, jet.spot.z, G.time);
      bot.drive.state = 'return'; bot.drive.stateT = G.time; bot.drive.t0 = G.time - 999;
      let t = 0, st = '', log = ''; const smp = [], fine = [], ap = [];
      for (let i = 0; i < 30 * 150; i++) {
        G.simulate(1 / 30, 1 / 30); t = i / 30;
        const s = bot.vehicle ? bot.drive.state : 'aus';
        if (DENSE && i % 3 === 0) { fine.push(`${t.toFixed(1)}:${jet.body.position.y.toFixed(0)} fy${jet._fwdV.y.toFixed(2)} v${jet.speed.toFixed(0)} b${jet.bank.toFixed(2)} in${jet.input.pitch.toFixed(2)}/${jet.input.roll.toFixed(2)} ${bot.vehicle ? bot.drive.state : 'aus'} hp${jet.hp | 0}`); if (fine.length > 24) fine.shift(); }
        if ((DENSE ? i % 30 === 0 : i % 150 === 0) && bot.vehicle) smp.push(`${t.toFixed(0)}:${jet.body.position.x.toFixed(0)},${jet.body.position.y.toFixed(0)},${jet.body.position.z.toFixed(0)} agl${jet.agl.toFixed(0)} fy${jet._fwdV.y.toFixed(2)} v${jet.speed.toFixed(0)} n${bot.drive.need.toFixed(2)} p${jet.pitch.toFixed(2)} b${jet.bank.toFixed(2)} in ${jet.input.pitch.toFixed(2)}/${jet.input.roll.toFixed(2)} thr${jet.input.thr.toFixed(2)}`);
        if (DENSE && s === 'approach' && i % 30 === 0) { afLocal(F, jet.body.position.x, jet.body.position.z, _al); ap.push(`${t.toFixed(0)}: a${_al.a | 0} b${_al.b | 0} h${(jet.body.position.y - F.height - 1.3) | 0} v${jet.speed.toFixed(0)} fy${jet._fwdV.y.toFixed(2)} thr${jet.input.thr.toFixed(2)} br${+jet.input.brake}`); if (ap.length > 40) ap.shift(); }
        if (s !== st) { log += `${t.toFixed(0)}:${s}${s === 'return' && cr.jetStats.ga ? '[' + cr.jetStats.ga + ']' : ''} `; st = s; }
        if (jet.dead || jet.wreck) return { ok: false, why: 'tot', st0: [x | 0, y | 0, z | 0, gy | 0], wr: !!jet.wreck, t, log, agl: jet.agl, v: jet.speed, att: jet.lastAttacker ? `${jet.lastAttacker.team}${jet.lastAttacker.vehicle ? ':' + jet.lastAttacker.vehicle.kind : ''}` : 'keiner', fine, smp: smp.slice(-6), at: [jet.body.position.x | 0, jet.body.position.y | 0, jet.body.position.z | 0], near: G.physics.query(jet.body.position.x - 25, jet.body.position.z - 25, jet.body.position.x + 25, jet.body.position.z + 25, []).filter((c) => c.active).map((c) => `${c.kind} ${c.cx | 0},${c.cz | 0} y${(c.kind === 'cyl' ? c.y0 : c.cy - c.hy) | 0}-${(c.kind === 'cyl' ? c.y1 : c.cy + c.hy) | 0} ${JSON.stringify(Object.keys(c.data || {})).slice(0, 60)}`).slice(0, 6) };
        if (!bot.vehicle) return { ok: jet.grounded || G.match.over, t, log, hp: jet.hp, alive: bot.alive, bhp: bot.hp | 0, y: jet.body.position.y | 0, agl: jet.agl | 0, v: jet.speed | 0, over: G.match.over };
      }
      return { ok: G.match.over, why: 'Zeit', ap, t, log, st, agl: jet.agl, smp: smp.slice(-31) };
    }, [team, k, DENSE]);
    if (r.ok) ok++; else fail.push(JSON.stringify(r));
    console.log(`  ${team}#${k}: ${JSON.stringify(r)}`);
    if (!r.ok && process.argv.includes('--stop')) break;
  }
  check(`Landetest ${team}: ${ok}/${landings}`, ok === landings, fail.join(' | ').slice(0, 300));
}
console.log('Konsolenfehler:', g.errors.length, g.errors.slice(0, 5).join('\n'));
await g.close();
process.exit(res.every(Boolean) && !g.errors.length ? 0 : 1);
