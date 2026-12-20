// Bot jets on a collision course (Bauplan 19 E10): both teams' jets fly straight at each other (state egress, same height); the traffic break must keep them apart.
// Usage: flock /tmp/browser.lock env NODE_PATH=$(npm root -g) node game/tools/jet-head-test.mjs [--map havelheide] [--dz 0] [--attack]   (dz = height offset in m)
import { cli, openGame } from './lib.mjs';

const { opt } = cli();
const g = await openGame({ query: `map=${opt('map', 'havelheide')}&m=frontlinie&d=hard&t=32&q=low&bigtest=1&w=sun` });
if (!(await g.waitStart(180000))) { console.log(g.errors.join('\n')); await g.close(); process.exit(1); }
const r = await g.page.evaluate(async ([dy, ATT]) => {
  const G = window.__game, cr = G.vehicles.crews, V = G.player.position.constructor;
  const { newJetDrive } = await import('/js/vehicles/jet/index.js');
  const { seatBot } = await import('/js/vehicles/bot/seat.js');
  cr.releaseAll();
  const jets = ['A', 'B'].map((t) => G.vehicles.list.find((v) => v.isJet && v.team === t));
  for (const o of jets) o.crewCd = 1e9;
  const out = [];
  for (let k = 0; k < 2; k++) {
    const jet = jets[k], team = k ? 'B' : 'A';
    const bot = G.ai.bots.filter((b) => b.team === team && b.alive && !b.isLeader && !b.vehicle)[0];
    const x = 0, z = k ? 600 : -600, y = G.physics.heightAt(0, 0) + 160 + (k ? dy : 0), yaw = k ? 0 : Math.PI;   // A flies +z (yaw pi), B flies -z (yaw 0)
    jet.body.position.set(x, y, z); jet.prevPos.set(x, y, z); jet.q.setFromAxisAngle(new V(0, 1, 0), yaw);
    jet.speed = 100; jet.grounded = false; jet.sink = 0; jet.power = 0.7; jet.hp = jet.maxHp; jet.dead = false; jet.attitude(); jet.syncQuat();
    bot.position.set(x, y, z); seatBot(G, jet, bot, 'driver');
    bot.drive = newJetDrive(jet, jet.spot.x, jet.spot.z, G.time);
    Object.assign(bot.drive, ATT ? { state: 'attack', gnd: { x: 0, y: G.physics.heightAt(0, 0), z: 0, key: 'c' }, passT: G.time, t0: G.time, sortie: 999 } : { state: 'egress', egressUntil: G.time + 999, t0: G.time, sortie: 999 });
  }
  let minD = 1e9, dead = 0, t = 0;
  for (let i = 0; i < 30 * 14; i++) {
    G.simulate(1 / 30, 1 / 30); t = i / 30;
    for (const o of jets) o.crewCd = 1e9;
    minD = Math.min(minD, jets[0].body.position.distanceTo(jets[1].body.position));
    if (jets.some((o) => o.dead || o.wreck)) { dead = 1; break; }
  }
  return { minD: minD | 0, dead, t, states: jets.map((o) => o.pilotState) };
}, [parseFloat(opt('dz', '0')), process.argv.includes('--attack')]);
console.log(JSON.stringify(r));
const ok = !r.dead && r.minD > 25 && !g.errors.length;
console.log(`${ok ? 'OK  ' : 'FAIL'} Gegenkurs: kleinster Abstand ${r.minD} m, ${r.dead ? 'Absturz' : 'kein Absturz'}, Konsolenfehler ${g.errors.length}`);
await g.close();
process.exit(ok ? 0 : 1);
