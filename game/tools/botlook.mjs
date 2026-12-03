// Bot look test: freezes the game, lines up bots in front of the camera at given distances, saves canvas screenshots
// and reports bot triangles / draw calls. Optionally shoots one bot (ragdoll) and flashes a hit.
//
// Usage: NODE_PATH=$(npm root -g) node game/tools/botlook.mjs --out dir [--map jungle] [--q medium] [--dist 3,8,30,80]
//                                                           [--size 640x360] [--n 6] [--live] [--smoke] [--ragdoll] [--flinch]
// Writes dir/<map>-<q>-d<dist>.png (and -ragdoll / -flinch variants); prints JSON (triangles per bot, calls, errors).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = await import('playwright')); }
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const flag = (n) => args.includes('--' + n);
const out = path.resolve(opt('out', 'botlook-out'));
const map = opt('map', 'jungle'), q = opt('q', 'medium');
const nBots = Number(opt('n', '6'));
const baseYaw = Number(opt('yaw', String(Math.PI)));
const dists = opt('dist', '3,8,30,80').split(',').map(Number);
const [vw, vh] = opt('size', '640x360').split('x').map(Number);
fs.mkdirSync(out, { recursive: true });

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = path.join(root, u === '/' ? 'index.html' : u);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh } })).newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
await page.goto(`http://127.0.0.1:${port}/index.html?test=1&map=${map}&q=${q}&d=medium&t=5&autostart=1`);
await page.waitForFunction(() => window.__game && window.__game.match && window.__game.hud, null, { timeout: 300000 });
await page.waitForTimeout(1500);

// Freeze the game and place 4 bots (2 per team) in a row at distance d, camera at eye height looking at them.
const place = (d, opts = {}) => page.evaluate(({ d, opts, nBots, baseYaw }) => {
  const g = window.__game, S = g.ai.S, bots = S.bots;
  g.paused = true;
  const cx = g.player.position.x, cz = g.player.position.z;
  const yaw = 0.0;                                         // camera looks along -z
  const list = bots.slice(0, nBots);
  const b0p = list[0].position;
  const sp = d < 4 ? (nBots < 5 ? 0.8 : 0.62) : Math.max(0.9, d * 0.22);
  list.forEach((b, i) => {
    if (S.ragdolls) S.ragdolls.stop(b);
    b.alive = true; b.health = 100; b.protectTimer = 0; b.body.reset();
    const x = cx + (i - (list.length - 1) / 2) * sp, z = cz - d;
    b.position.set(x, g.physics.heightAt(x, z), z);
    b.velocity.set(0, 0, 0);
    b.yaw = baseYaw + (i - 2.5) * 0.12; b.pitch = 0; b.aimRaised = i % 2 ? 1 : 0;   // face the camera, some aiming
    b.body.setWeapon(i === 4 ? 'sniper' : i === 5 ? 'pistol' : 'rifle');
    b.body.root.visible = true;
  });
  const gy = g.physics.heightAt(cx, cz - d);
  g.camera.position.set(cx, gy + 1.6, cz);
  g.camera.rotation.set(-Math.atan2(0.0, d), 0, 0, 'YXZ');
  g.camera.lookAt(cx, gy + 1.2, cz - d);
  window.__pin = () => { g.camera.position.set(cx, gy + 1.6, cz); g.camera.lookAt(cx, gy + 1.2, cz - d); g.camera.updateMatrixWorld(true); };
  window.__list = list;
  if (opts.flinchIdx != null) { const b = list[opts.flinchIdx]; b.body.doFlinch(b, { x: cx, y: gy + 1.5, z: cz }); }
  for (let k = 0; k < 6; k++) for (const b of list) b.body.update(opts.flinchIdx != null ? 0.01 : 0.1, b, g.camera.position);
  if (opts.shoot != null) {
    const b = list[opts.shoot];
    b.health = 0; b.alive = false; b.die({ dir: { x: 0, y: 0, z: -1 }, attacker: g.player, weapon: 'rifle', headshot: false });
    for (let k = 0; k < 25; k++) { g.rb.update(1 / 30); S.ragdolls.update(1 / 30); }
  }
  S.botRender.update();
  g.render.render();
  let rag = null;
  if (opts.shoot != null) { const hb = list[opts.shoot].body; hb.hips.updateMatrixWorld(true); const hp = hb.hips.getWorldPosition(new b0p.constructor()); rag = { hips: hp.toArray().map((v) => +v.toFixed(2)), ground: +g.physics.heightAt(hp.x, hp.z).toFixed(2), root: hb.root.visible }; }
  const m = S.botRender.meshes; let tris = 0, botCalls = 0;
  for (const k in m) if (m[k].visible) botCalls++;
  for (const k in m) if (m[k].visible) tris += (m[k].geometry.index ? m[k].geometry.index.count : m[k].geometry.attributes.position.count) / 3 * m[k].count;
  const b0 = list[0], mz = new b0.body.root.position.constructor(); b0.body.muzzleWorld(mz);
  return { rag, dbg: { yaw: b0.yaw, rootY: b0.body.root.rotation.y, bot: b0.position.toArray(), muzzle: mz.toArray().map((v) => +v.toFixed(2)), cam: g.camera.position.toArray().map((v) => +v.toFixed(2)) }, botCalls, tris: Math.round(tris), perBot: Math.round(tris / list.length), calls: g.renderer.info.render.calls, ragdoll: !!(opts.shoot != null && list[opts.shoot].body.ragdollMode) };
}, { d, opts, nBots, baseYaw });
const grab = async (file) => {
  const b64 = await page.evaluate(() => { const g = window.__game; g.render.render(); return g.renderer.domElement.toDataURL('image/png').split(',')[1]; });
  fs.writeFileSync(path.join(out, file), Buffer.from(b64, 'base64'));
};
const step = async (name, file, d, opts) => {
  try {
    const r = await place(d, opts);
    await grab(file);
    console.log(JSON.stringify({ step: name, ...r }));
  } catch (e) { console.log(JSON.stringify({ step: name, error: String(e.message).split('\n')[0] })); errors.push('STEP ' + name); }
};
for (const d of dists) await step('d' + d, `${map}-${q}-d${d}.png`, d, {});
if (flag('flinch')) await step('flinch', `${map}-${q}-flinch.png`, 4, { flinchIdx: 1 });
if (flag('ragdoll')) await step('ragdoll', `${map}-${q}-ragdoll.png`, 5, { shoot: 1 });
if (flag('smoke')) {   // soft particles: dust + smoke on the ground in front of the camera and one puff right at the lens
  try {
    await place(8, {});
    const r = await page.evaluate(() => {
      const g = window.__game, fx = g.weapons.fx, c = g.camera.position, gy = g.physics.heightAt(c.x, c.z - 8);
      const P = (x, y, z) => ({ x, y, z });
      for (let i = 0; i < 22; i++) fx.dust(P(c.x + (i % 7 - 3) * 0.9, gy, c.z - 6 - (i % 3)), 0, 0, 3.2);
      for (let i = 0; i < 10; i++) fx.smoke(P(c.x + (i % 5 - 2) * 1.2, gy + 0.1, c.z - 5), 2.4, 0.6);
      const f = new c.constructor(0, 0, -1).applyQuaternion(g.camera.quaternion).multiplyScalar(0.9).add(c);
      for (let i = 0; i < 3; i++) fx.smoke(P(f.x, f.y - 0.1, f.z), 1.4, 0.2);
      for (let k = 0; k < 14; k++) fx.update(0.05);
      g.render.render();
      return { calls: g.renderer.info.render.calls };
    });
    await grab(`${map}-${q}-smoke.png`);
    console.log(JSON.stringify({ step: 'smoke', ...r }));
  } catch (e) { console.log(JSON.stringify({ step: 'smoke', error: String(e.message).split('\n')[0] })); errors.push('STEP smoke'); }
}
if (flag('live')) {   // real game loop: unpause, kill bot 1 with a rifle hit, let the ragdoll fall for 2.5 s, freeze, shoot
  try {
    await place(4, {});
    await page.evaluate(() => { const g = window.__game, b = window.__list[1]; g.paused = false; const foe = g.ai.S.bots.find((x) => x.team !== b.team && x.alive) || g.player; g.match.applyDamage(b, 999, foe, { weapon: 'rifle', dir: { x: 0, y: 0, z: -1 }, headshot: false }); });
    await page.waitForTimeout(2500);
    const r = await page.evaluate(() => { const g = window.__game, b = window.__list[1]; g.paused = true; window.__pin(); b.body.hips.updateMatrixWorld(true); g.ai.S.botRender.update(); g.render.render(); const hp = b.body.hips.getWorldPosition(b.position.clone()); return { alive: b.alive, ragdollMode: b.body.ragdollMode, hips: hp.toArray().map((v) => +v.toFixed(2)), ground: +g.physics.heightAt(hp.x, hp.z).toFixed(2), calls: g.renderer.info.render.calls }; });
    await grab(`${map}-${q}-live-ragdoll.png`);
    console.log(JSON.stringify({ step: 'live', ...r }));
  } catch (e) { console.log(JSON.stringify({ step: 'live', error: String(e.message).split('\n')[0] })); errors.push('STEP live'); }
}
console.log(JSON.stringify({ map, q, errors }));
await browser.close();
server.close();
process.exit(errors.length ? 1 : 0);
