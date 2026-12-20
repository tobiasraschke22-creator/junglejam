// Vehicle test of the big battle (Bauplan 19 E11), headless, game logic only (simulate): troop transporter with 6 seats, abandoned / sunk vehicles come
// back to their parking spot (vehicles/pool-return.js), destroyed ones too, far vehicles on the arcade model (vehicles/phys-lod.js) drive like near ones.
// Usage: flock /tmp/browser.lock env NODE_PATH=$(npm root -g) node game/tools/vehicle-test.mjs [--team 32]
// Exit code 1 on any failed check or console error.
import { cli, openGame } from './lib.mjs';

const { opt } = cli();
const g = await openGame({ query: `map=havelheide&m=frontlinie&d=medium&t=${opt('team', '32')}&q=low&bigtest=1&w=sun` });
if (!(await g.waitStart(180000))) { console.log(g.errors.join('\n')); await g.close(); process.exit(1); }
const page = g.page, res = [];
const check = (name, ok, info = '') => { res.push(ok); console.log(`${ok ? 'OK  ' : 'FAIL'} ${name} ${info}`); };

await page.evaluate(() => {
  const G = window.__game, T = window.__T = {};
  T.sim = (sec, fn) => { for (let i = 0; i < Math.round(sec * 30); i++) { for (const b of G.ai.bots) b.vehCd = 1e9;      // no natural crew duty: only the tests drive
    if (fn && fn(i / 30) === 'stop') return i / 30; G.simulate(1 / 30, 1 / 30); } return sec; };
  T.veh = (kind, team, tr = false) => { const l = G.vehicles.list.filter((v) => v.kind === kind && v.team === team && !!v.transporter === tr && !v.dead); return l.find((v) => !v.driver && !v.passenger && !v.reserved) || l[0]; };
  T.count = () => { const o = {}; for (const v of G.vehicles.list) { if (v.isJet) continue; const k = v.kind + (v.transporter ? 'T' : '') + v.team; o[k] = (o[k] || 0) + (v.dead || v.wreck ? 0 : 1); } return o; };
  T.bots = (team, n, near) => {                                     // n bots of the team, teleported next to `near`, on foot, no fight
    const out = [], p = near.body.position;
    for (const b of G.ai.bots) {
      if (out.length >= n) break;
      if (b.team !== team || !b.alive || b.vehicle || b.vehTask) continue;
      const a = out.length * 1.3;
      b.position.set(p.x + Math.cos(a) * 2.4, G.physics.heightAt(p.x + Math.cos(a) * 2.4, p.z + Math.sin(a) * 2.4) + 0.05, p.z + Math.sin(a) * 2.4);
      b.velocity.set(0, 0, 0); b.target = null; b.goalActive = false;
      out.push(b);
    }
    return out;
  };
  T.clearWorld = () => { for (const a of G.match.actors) { if (a.isPlayer) continue; a.protectTimer = 1e9; } };
  T.sim(1);
});

// ---------------------------------------------------------------- 1) transporter: six seats, drive, everybody gets out
const t1 = await page.evaluate(() => {
  const G = __game, tr = __T.veh('jeep', 'A', true), p = tr.body.position, out = { kind: tr.kind, hp: tr.maxHp, seats: tr.cargo.length + 2 };
  tr.crewCd = 1e9;
  const bots = __T.bots('A', 6, tr), driver = bots[0], rid = bots.slice(1);
  const gx = p.x + 120, gz = p.z + 60;
  for (const b of bots) { b.gx = gx; b.gz = gz; b.goalActive = true; }
  out.route = !!G.vehicles.crews.command(driver, tr, gx, gz);
  for (const b of rid) G.vehicles.crews.commandPass(b, tr);
  let maxSeated = 0, errPos = 0;
  __T.sim(40, () => {
    const n = [tr.driver, tr.passenger, ...tr.cargo].filter(Boolean).length;
    maxSeated = Math.max(maxSeated, n);
    for (const b of [tr.driver, tr.passenger, ...tr.cargo]) if (b && b.vehicle === tr) errPos = Math.max(errPos, Math.hypot(b.position.x - p.x, b.position.z - p.z));
  });
  out.maxSeated = maxSeated; out.maxSeatDist = +errPos.toFixed(1);
  out.moved = +Math.hypot(p.x - gx, p.z - gz).toFixed(0);
  __T.sim(30);
  out.left = [tr.driver, tr.passenger, ...tr.cargo].filter(Boolean).length;
  out.botsOut = bots.filter((b) => b.alive && !b.vehicle).length;
  out.stats = { ...G.vehicles.crews.stats };
  out.vis = tr.model.riders.filter((r) => r.visible).length;
  return out;
});
console.log(JSON.stringify(t1));
check('Transporter hat 6 Sitze und 520 HP', t1.seats === 6 && t1.hp === 520);
check('Fahrer + mindestens 4 Mitfahrer sitzen gleichzeitig', t1.maxSeated >= 5, 'max ' + t1.maxSeated);
check('Besatzung sitzt am Sitzplatz (<= 3 m)', t1.maxSeatDist < 3, t1.maxSeatDist + ' m');
check('Transporter fuhr zum Ziel', t1.moved < 40, t1.moved + ' m vom Ziel');
check('alle steigen am Ziel aus', t1.left === 0 && t1.vis === 0 && t1.botsOut >= 5, JSON.stringify({ left: t1.left, out: t1.botsOut }));

// ---------------------------------------------------------------- 2) explosion kills / ejects the riders
const t2 = await page.evaluate(() => {
  const G = __game, tr = __T.veh('jeep', 'B', true), bots = __T.bots('B', 6, tr);
  tr.crewCd = 1e9;
  tr.setDriver(bots[0]); bots[0].vehicle = tr; bots[0].vehRole = 'driver';
  for (const b of bots.slice(1)) { tr.setPassenger(b); b.vehicle = tr; b.vehRole = 'pass'; }
  const seated = [tr.driver, tr.passenger, ...tr.cargo].filter(Boolean).length;
  tr.takeDamage(99999, null);
  __T.sim(6);
  return { seated, wreck: tr.wreck, still: bots.filter((b) => b.vehicle === tr).length, alive: bots.filter((b) => b.alive).length };
});
console.log(JSON.stringify(t2));
check('6 Sitze belegt, Wrack wirft alle raus', t2.seated === 6 && t2.wreck && t2.still === 0, JSON.stringify(t2));

// ---------------------------------------------------------------- 3) abandoned vehicle returns, count stays
const t3 = await page.evaluate(() => {
  const G = __game;
  __T.sim(100);                                                     // lets the abandoned test-1 transporter be recalled and come back first
  const j = __T.veh('jeep', 'A'), before = __T.count(), sp = { x: j.spot.x, z: j.spot.z }, ab0 = G.vehicles.poolRet.stats.abandoned, rt0 = G.vehicles.poolRet.stats.returned;
  j.crewCd = 1e9;
  const far = { x: -1100, z: 1300 };                                // empty corner of the map: nobody of the team there
  j.body.position.set(far.x, G.physics.heightAt(far.x, far.z) + 1, far.z); j.body.velocity.set(0, 0, 0);
  const n0 = G.vehicles.list.length;
  let recalled = -1;
  __T.sim(150, (t) => { if (recalled < 0 && G.vehicles.poolRet.stats.abandoned > ab0) recalled = t; });
  const st = G.vehicles.poolRet.stats;
  return { before, after: __T.count(), recalled, stats: { abandoned: st.abandoned - ab0, returned: st.returned - rt0 }, n0, n1: G.vehicles.list.length, pending: G.vehicles.poolRet.pending.length, sp };
});
console.log(JSON.stringify(t3));
check('verlassenes Fahrzeug nach ca. 60 s zurueckgerufen', t3.stats.abandoned === 1 && t3.recalled > 55 && t3.recalled < 75, 'bei ' + Math.round(t3.recalled) + ' s');
check('Fahrzeug kehrt zurueck, Menge je Seite stabil', t3.stats.returned === 1 && t3.pending === 0 && JSON.stringify(t3.before) === JSON.stringify(t3.after) && t3.n0 === t3.n1, JSON.stringify(t3.after));

// ---------------------------------------------------------------- 4) sunk vehicle returns
const t4 = await page.evaluate(() => {
  const G = __game, P = G.physics, j = __T.veh('jeep', 'B');
  j.crewCd = 1e9;
  let spot = null;
  for (let x = -1400; x < 1400 && !spot; x += 40) for (let z = -1400; z < 1400 && !spot; z += 40) if (P.heightAt(x, z) < -3.2) spot = { x, z, h: P.heightAt(x, z) };
  if (!spot) return { noWater: true };
  const before = __T.count();
  j.body.position.set(spot.x, spot.h + 0.6, spot.z); j.body.velocity.set(0, 0, 0);
  let t0 = -1;
  __T.sim(20, (t) => { if (t0 < 0 && G.vehicles.poolRet.stats.sunk > 0) { t0 = t; return 'stop'; } });
  __T.sim(40);
  return { spot, sunkAt: t0, stats: { ...G.vehicles.poolRet.stats }, before, after: __T.count() };
});
console.log(JSON.stringify(t4));
check('versunkenes Fahrzeug nach ca. 6 s zurueckgerufen und ersetzt', t4.noWater ? true : t4.stats.sunk === 1 && t4.sunkAt > 4 && t4.sunkAt < 12 && JSON.stringify(t4.before) === JSON.stringify(t4.after), t4.noWater ? 'kein tiefes Wasser gefunden' : 'bei ' + t4.sunkAt + ' s');

// ---------------------------------------------------------------- 5) destroyed vehicles come back (all kinds), numbers stable
const t5 = await page.evaluate(() => {
  const G = __game, before = __T.count();
  for (const v of [...G.vehicles.list]) if (!v.isJet && !v.dead) v.takeDamage(99999, null);
  const mid = (__T.sim(8), __T.count());
  const back = {};
  __T.sim(200, (t) => { const c = __T.count(); for (const k in before) if (c[k] === before[k] && back[k] === undefined) back[k] = Math.round(t) + 8; });
  return { before, mid, back, after: __T.count() };
});
console.log(JSON.stringify(t5));
check('alle zerstoerten Fahrzeuge kehren zurueck', JSON.stringify(t5.before) === JSON.stringify(t5.after), JSON.stringify(t5.back));

// ---------------------------------------------------------------- 6) far (kinematic) vehicles drive like near ones; switching has no jump
const t6 = await page.evaluate(() => {
  const G = __game, jeeps = G.vehicles.list.filter((v) => v.kind === 'jeep' && !v.transporter && !v.dead && v.team === 'A');
  const a = jeeps.find((v) => !v.driver && !v.reserved), b = jeeps.find((v) => v !== a && !v.driver && !v.reserved), out = {};
  a.crewCd = b.crewCd = 1e9;
  a.kinForce = true; b.kinForce = false; __T.sim(2);
  out.kin = [a.kin, b.kin];
  const run = (v, bot, gx, gz) => { bot.gx = gx; bot.gz = gz; bot.goalActive = true; return G.vehicles.crews.command(bot, v, gx, gz); };
  const two = __T.bots('A', 2, a), ba = two[0], bb = two[1], pb = b.body.position;
  bb.position.set(pb.x + 2.4, G.physics.heightAt(pb.x + 2.4, pb.z) + 0.05, pb.z);
  const gx = a.body.position.x + 160, gz = a.body.position.z + 20, gx2 = b.body.position.x + 160, gz2 = b.body.position.z + 20;
  out.routes = [!!run(a, ba, gx, gz), !!run(b, bb, gx2, gz2)];
  const d0 = [a.body.position.clone(), b.body.position.clone()], arr = [-1, -1];
  __T.sim(60, (t) => { for (const [i, v, x, z] of [[0, a, gx, gz], [1, b, gx2, gz2]]) if (arr[i] < 0 && Math.hypot(v.body.position.x - x, v.body.position.z - z) < 16) arr[i] = t; });
  out.dist = [a, b].map((v, i) => Math.round(Math.hypot(v.body.position.x - [gx, gx2][i], v.body.position.z - [gz, gz2][i])));
  out.drv = [!!a.driver, !!b.driver];
  out.arrive = arr.map((t) => +t.toFixed(1));
  out.kinStill = a.kin;
  const p1 = a.body.position.clone(); a.kinForce = false; __T.sim(0.2); const jump = Math.hypot(a.body.position.x - p1.x, a.body.position.z - p1.z), dy = Math.abs(a.body.position.y - p1.y);
  out.switchJump = +jump.toFixed(2); out.switchDy = +dy.toFixed(2); out.fullAgain = !a.kin;
  __T.sim(3); out.settleY = +(a.body.position.y - G.physics.heightAt(a.body.position.x, a.body.position.z)).toFixed(2);
  a.kinForce = undefined;
  return out;
});
console.log(JSON.stringify(t6));
check('ferner Jeep (kinematisch) erreicht das Ziel wie der nahe', t6.kin[0] === true && !t6.kin[1] && t6.arrive[0] > 0 && t6.arrive[1] > 0 && Math.abs(t6.arrive[0] - t6.arrive[1]) < 14, JSON.stringify(t6.arrive));
check('Umschalten fern -> nah ohne Sprung', t6.switchJump < 0.8 && t6.switchDy < 0.6 && t6.fullAgain && t6.settleY > 0.1 && t6.settleY < 1.6, JSON.stringify({ j: t6.switchJump, dy: t6.switchDy, y: t6.settleY }));

// ---------------------------------------------------------------- 7) far tank: drives, shot to pieces -> normal wreck, no errors
const t7 = await page.evaluate(() => {
  const G = __game, tk = __T.veh('tank', 'B'), out = {};
  tk.kinForce = true; __T.sim(2);
  const bot = __T.bots('B', 1, tk)[0], gx = tk.body.position.x - 140, gz = tk.body.position.z + 30;
  bot.gx = gx; bot.gz = gz; bot.goalActive = true;
  out.route = !!G.vehicles.crews.command(bot, tk, gx, gz);
  const p0 = tk.body.position.clone(); let kinSeen = false;
  __T.sim(40, () => { if (tk.kin) kinSeen = true; });
  out.moved = +Math.hypot(tk.body.position.x - p0.x, tk.body.position.z - p0.z).toFixed(0); out.kinSeen = kinSeen;
  tk.takeDamage(99999, null);
  __T.sim(4);
  out.wreck = tk.wreck; out.kinAfter = !!tk.kin; out.type = tk.body.type;
  return out;
});
console.log(JSON.stringify(t7));
check('ferner Panzer faehrt und explodiert normal', t7.route && t7.moved > 30 && t7.kinSeen && t7.wreck && !t7.kinAfter, JSON.stringify(t7));

check('keine Konsolenfehler', g.errors.length === 0, g.errors.slice(0, 4).join(' | '));
await g.close();
console.log(res.every(Boolean) && g.errors.length === 0 ? 'ALLES OK' : 'FEHLER');
process.exit(res.every(Boolean) && g.errors.length === 0 ? 0 : 1);
