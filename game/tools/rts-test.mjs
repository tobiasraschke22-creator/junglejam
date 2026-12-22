// Test der RTS-Draufsicht (Bauplan 19 E12): Umschalten 20x, Auswahlrahmen, Befehle (Bewegen / Erobern), Übernahme + Rücksprung 10x,
// Kommandokarte M unverändert, Zeichenaufrufe Ego vs. Draufsicht, optionaler Screenshot.
// Usage: flock /tmp/browser.lock env NODE_PATH=$(npm root -g) node game/tools/rts-test.mjs [--map frontline-nord] [--team 16] [--q low] [--shot bild.png] [--big]
//   --big = Testschalter bigtest=1 (erlaubt t=80, 160 Akteure). Sprung/Befehl-Tests laufen mit Zeitraffer (ctx.simulate), Umschalten mit echten Tastendrücken.
import { cli, openGame } from './lib.mjs';

const { opt, flag } = cli(['big']);
const mapId = opt('map', 'frontline-nord'), team = opt('team', flag('big') ? '80' : '28'), q = opt('q', 'low'), shot = opt('shot', null);
const g = await openGame({ query: `d=medium&t=${team}&q=${q}&map=${mapId}&m=frontlinie${flag('big') ? '&bigtest=1' : ''}`, viewport: { width: 1280, height: 720 } });
const results = []; let fails = 0;
const check = (name, ok, info = '') => { results.push(`${ok ? 'OK  ' : 'FAIL'} ${name}${info ? ' · ' + info : ''}`); if (!ok) fails++; };
const page = g.page;
const frames = (n = 2) => page.evaluate((n) => new Promise((r) => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);

try {
  if (!(await g.waitStart(180000))) throw new Error('Spiel startete nicht: ' + g.errors[0]);
  await page.waitForFunction(() => window.__game.rts && window.__game.flow.is('playing'), null, { timeout: 60000 });
  await page.evaluate(() => { const G = window.__game; G.player.protectTimer = 9999; G.simulate(2); });
  check('rts angelegt', await page.evaluate(() => !!window.__game.rts && !!window.__game.match.frontline));

  // 1) Umschalten 20x mit echten Tastendrücken
  let ok = true;
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab'); await frames(2);
    const on = await page.evaluate(() => [window.__game.rts.active, document.body.classList.contains('rts-on'), window.__game.paused, window.__game.input.state === window.__game.input.state]);
    await page.keyboard.press('Tab'); await frames(1);
    const off = await page.evaluate(() => [window.__game.rts.active, document.body.classList.contains('rts-on'), window.__game.paused]);
    if (!(on[0] && on[1] && !on[2] && !off[0] && !off[1] && !off[2])) { ok = false; results.push('  Umschalten Durchlauf ' + i + ': ' + JSON.stringify([on, off])); }
  }
  check('Umschalten 20x (Tab, Spiel läuft weiter, keine Pause)', ok);

  // 2) Draufsicht öffnen, Gruppe in der Mitte aufstellen
  await page.keyboard.press('Tab'); await frames(3);
  await page.mouse.move(640, 360);                                 // Mitte: kein Randscrollen
  const setup = await page.evaluate(async () => {
    const G = window.__game, R = G.rts, p = G.player, t = p.team;
    const bots = G.ai.bots.filter((b) => b.team === t && b.alive && !b.vehicle && b.role !== 'sniper').slice(0, 16);
    const px = p.position.x, pz = p.position.z;
    bots.forEach((b, i) => { const x = px + 10 + (i % 4) * 7, z = pz + 6 + Math.floor(i / 4) * 7; b.position.set(x, G.physics.heightAt(x, z) + 0.05, z); b.velocity.set(0, 0, 0); b.protectTimer = 99999; b.path = null; b.hasGoal = false; b.holdT = 5; });
    R.cam.reset(px + 20, pz + 16, 0); R.cam.T.dist = R.cam.C.dist = 70; R.cam.place();
    return { n: bots.length, ids: bots.map((b) => b.id) };
  });
  await frames(3);

  // 3) Auswahlrahmen: Menge = Bots, deren Brennpunkt im Rechteck liegt (unabhängig mit THREE projiziert)
  const rect = await page.evaluate(async (ids) => {
    const THREE = await import('three'), G = window.__game, cam = G.camera, W = innerWidth, H = innerHeight;
    cam.updateMatrixWorld(true);
    const pr = ids.map((id) => { const b = G.match.actors.find((a) => a.id === id); const v = new THREE.Vector3(b.position.x, b.position.y + 1, b.position.z).project(cam); return { id, x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H }; });
    const col = (k, f) => f(...pr.filter((p, i) => i % 4 === k).map((p) => p.x)), ys = pr.map((p) => p.y).sort((a, b) => a - b);
    const x0 = (col(0, Math.max) + col(1, Math.min)) / 2, x1 = (col(2, Math.max) + col(3, Math.min)) / 2, y0 = ys[0] - 30, y1 = ys[ys.length - 1] + 30;
    return { x0, x1, y0, y1, expect: pr.filter((p) => p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1).map((p) => p.id).sort((a, b) => a - b), all: pr.length };
  }, setup.ids);
  await page.mouse.move(rect.x0, rect.y0); await page.mouse.down(); await page.mouse.move((rect.x0 + rect.x1) / 2, (rect.y0 + rect.y1) / 2, { steps: 4 }); await page.mouse.move(rect.x1, rect.y1, { steps: 4 }); await page.mouse.up(); await frames(2);
  const got = await page.evaluate(async (m) => {          // Bots deutlich im Rahmen müssen gewählt sein, deutlich außerhalb nicht (15 px Toleranz, Bots laufen ein wenig)
    const THREE = await import('three'), G = window.__game, cam = G.camera, W = innerWidth, H = innerHeight; cam.updateMatrixWorld(true);
    const sel = new Set(G.rts.sel.list.map((b) => b.id)), T = 15, bad = [];
    for (const id of m.ids) {
      const b = G.match.actors.find((a) => a.id === id), v = new THREE.Vector3(b.position.x, b.position.y + 1, b.position.z).project(cam), x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H;
      const inner = x > m.x0 + T && x < m.x1 - T && y > m.y0 + T && y < m.y1 - T, outer = x < m.x0 - T || x > m.x1 + T || y < m.y0 - T || y > m.y1 + T;
      if ((inner && !sel.has(id)) || (outer && sel.has(id))) bad.push(id);
    }
    return { n: sel.size, bad };
  }, { ids: setup.ids, ...rect });
  check('Auswahlrahmen wählt genau die Bots im Rechteck', got.bad.length === 0 && got.n >= 1, `gewählt ${got.n}, falsch ${JSON.stringify(got.bad)}`);

  // 4) Befehl Bewegen per Rechtsklick auf ein Geländeziel, danach Zeitraffer
  const mv = await page.evaluate(async () => {
    const THREE = await import('three'), G = window.__game, R = G.rts, cam = G.camera, W = innerWidth, H = innerHeight;
    const sel = R.sel.list, c = R.sel.centroid(), tx = c.x + 14, tz = c.z - 12, ty = G.physics.heightAt(tx, tz);
    const v = new THREE.Vector3(tx, ty, tz).project(cam);
    const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H, el = document.elementFromPoint(sx, sy);
    return { sx, sy, el: el && (el.id || el.className), tx, tz, n: sel.length, ids: sel.map((b) => b.id), d0: sel.map((b) => Math.hypot(b.position.x - tx, b.position.z - tz)) };
  });
  await page.mouse.click(mv.sx, mv.sy, { button: 'right' }); await frames(2);
  const ord = await page.evaluate((m) => {
    const G = window.__game, bots = m.ids.map((id) => G.match.actors.find((a) => a.id === id));
    const has = bots.filter((b) => b.rtsOrder && b.rtsOrder.kind === 'cover').length;
    const mind = bots.map((b) => 1e9);
    for (let k = 0; k < 18; k++) { G.simulate(1); bots.forEach((b, i) => { mind[i] = Math.min(mind[i], Math.hypot(b.position.x - m.tx, b.position.z - m.tz)); }); }
    const started = bots.filter((b, i) => mind[i] < m.d0[i] - 8 || mind[i] < 14).length;
    return { has, started, n: bots.length };
  }, mv);
  check('Befehl Bewegen: alle gewählten Bots erhalten ihn', ord.has === ord.n && ord.n >= 1, `${ord.has}/${ord.n} Klick auf ${mv.el}`);
  check('Befehl Bewegen: >= 90 % laufen los (18 s)', ord.started >= Math.ceil(ord.n * 0.9), `${ord.started}/${ord.n}`);

  // 5) Erobern: Rechtsklick auf einen Stützpunkt, Bots 70 m entfernt
  const ca = await page.evaluate(async () => {
    const THREE = await import('three'), G = window.__game, R = G.rts, fl = G.match.frontline, t = G.player.team;
    const post = fl.posts.find((p) => p.owner !== t) || fl.posts[0];
    const bots = G.ai.bots.filter((b) => b.team === t && b.alive && !b.vehicle && b.role !== 'sniper').slice(0, 12);
    bots.forEach((b, i) => { const x = post.x - 70 + (i % 4) * 5, z = post.z + (Math.floor(i / 4) - 1) * 5; b.position.set(x, G.physics.heightAt(x, z) + 0.05, z); b.velocity.set(0, 0, 0); b.path = null; b.hasGoal = false; b.protectTimer = 99999; });
    R.sel.set(bots); R.cam.reset(post.x - 30, post.z, 0); R.cam.T.dist = R.cam.C.dist = 110; R.cam.place();
    const v = new THREE.Vector3(post.x, G.physics.heightAt(post.x, post.z), post.z).project(G.camera);
    return { sx: (v.x * 0.5 + 0.5) * innerWidth, sy: (-v.y * 0.5 + 0.5) * innerHeight, px: post.x, pz: post.z, ids: bots.map((b) => b.id), d0: bots.map((b) => Math.hypot(b.position.x - post.x, b.position.z - post.z)), owner: post.owner };
  });
  await frames(2);
  await page.mouse.click(ca.sx, ca.sy, { button: 'right' }); await frames(2);
  const cr = await page.evaluate((m) => {
    const G = window.__game, bots = m.ids.map((id) => G.match.actors.find((a) => a.id === id));
    const has = bots.filter((b) => b.rtsOrder && b.rtsOrder.kind === 'attack' && b.rtsOrder.post).length;
    const mind = bots.map((b) => 1e9);
    for (let k = 0; k < 25; k++) { G.simulate(1); bots.forEach((b, i) => { mind[i] = Math.min(mind[i], Math.hypot(b.position.x - m.px, b.position.z - m.pz)); }); }   // Mindestabstand: nach Ankunft ziehen sie weiter
    const started = bots.filter((b, i) => !b.alive || mind[i] < m.d0[i] - 15).length;
    return { has, started, n: bots.length };
  }, ca);
  check('Befehl Erobern (Rechtsklick auf Stützpunkt): Angriffsbefehl mit Ziel', cr.has === cr.n, `${cr.has}/${cr.n}`);
  check('Befehl Erobern: >= 80 % laufen los (25 s)', cr.started >= Math.ceil(cr.n * 0.8), `${cr.started}/${cr.n}`);
  if (shot) {
    await page.evaluate(() => { const G = window.__game, R = G.rts; R.cam.reset(G.player.position.x, G.player.position.z, G.player.yaw); R.cam.T.dist = R.cam.C.dist = 190; });
    await frames(4); await page.screenshot({ path: shot });
  }

  // 6) Übernahme + Rücksprung 10x (Taste F, Tab)
  let take = true;
  for (let i = 0; i < 10; i++) {
    const pre = await page.evaluate((i) => {
      const G = window.__game, R = G.rts, p = G.player;
      if (!R.active) return null;
      const bot = G.ai.bots.find((b) => b.team === p.team && b.alive && !b.vehicle && b.id !== p.id && Math.hypot(b.position.x - p.position.x, b.position.z - p.position.z) > 5);
      if (!bot) return { none: true };
      bot.health = 40 + i * 5; p.health = 77; bot.protectTimer = 99999; p.protectTimer = 99999;
      R.sel.set([bot]);
      return { id: bot.id, hp: bot.health, weapon: bot.weapon, mag: bot.mags[bot.weapon], bx: bot.position.x, by: bot.position.y, bz: bot.position.z, px: p.position.x, pz: p.position.z };
    }, i);
    if (!pre || pre.none) { take = false; results.push('  Übernahme ' + i + ': kein Bot / nicht in Draufsicht'); break; }
    await page.keyboard.press('KeyF'); await frames(2);
    const post = await page.evaluate((m) => {
      const G = window.__game, p = G.player, bot = G.match.actors.find((a) => a.id === m.id);
      const hud = G.weapons.hudInfo();
      const r = { active: G.rts.active, ppos: Math.hypot(p.position.x - m.bx, p.position.z - m.bz), php: Math.round(p.health), pweapon: hud.weaponId, pmag: hud.ammo,
        bpos: Math.hypot(bot.position.x - m.px, bot.position.z - m.pz), balive: bot.alive, bhp: Math.round(bot.health), palive: p.alive, bx0: bot.position.x, bz0: bot.position.z, vmok: !!G.weapons.debug.vm.models[m.weapon] };
      G.simulate(4);
      r.moved = Math.hypot(bot.position.x - r.bx0, bot.position.z - r.bz0); r.bgoal = !!bot.hasGoal || bot.holdT > 0 || !!bot.target;
      return r;
    }, pre);
    const good = !post.active && post.ppos < 2.5 && post.php >= pre.hp - 1 && post.palive && post.bpos < 10 && post.balive && post.bhp >= 77 && (!post.vmok || (post.pweapon === pre.weapon && post.pmag >= pre.mag - 4));
    if (!good) { take = false; results.push('  Übernahme ' + i + ': ' + JSON.stringify({ pre, post })); }
    await page.keyboard.press('Tab'); await frames(2);
    if (!(await page.evaluate(() => window.__game.rts.active))) { take = false; results.push('  Rücksprung in die Draufsicht ' + i + ' fehlgeschlagen'); }
  }
  check('Übernahme + Rücksprung 10x (Körper, Leben, Waffe/Magazin übernommen, alter Körper mit KI)', take);

  // 7) Übernahme im gefallenen Zustand (Sprung statt Wiederkehr)
  const dead = await page.evaluate(() => {
    const G = window.__game, p = G.player; G.rts.close(); p.protectTimer = 0; G.match.applyDamage(p, 9999, null, { weapon: 'test' }); return !p.alive;
  });
  await page.keyboard.press('Tab'); await frames(2);
  const dj = await page.evaluate(() => {
    const G = window.__game, p = G.player, bot = G.ai.bots.find((b) => b.team === p.team && b.alive && !b.vehicle);
    G.rts.sel.set([bot]); return { id: bot.id, x: bot.position.x, z: bot.position.z, active: G.rts.active };
  });
  await page.keyboard.press('KeyF'); await frames(2);
  const dj2 = await page.evaluate((m) => { const G = window.__game, p = G.player; return { alive: p.alive, d: Math.hypot(p.position.x - m.x, p.position.z - m.z), active: G.rts.active }; }, dj);
  check('Sprung nach eigenem Tod (RTS bei Tod öffnen, in Bot springen)', dead && dj.active && dj2.alive && dj2.d < 2.5 && !dj2.active, JSON.stringify(dj2));

  // 8) Kommandokarte M unverändert; in der Draufsicht öffnet M sie nicht
  await page.evaluate(() => { const G = window.__game; G.player.protectTimer = 9999; });
  await page.keyboard.press('KeyM'); await frames(2);
  const m1 = await page.evaluate(() => ({ shown: window.__game.cmdMap.shown, paused: window.__game.paused }));
  await page.keyboard.press('Escape'); await frames(2);
  const m2 = await page.evaluate(() => ({ shown: window.__game.cmdMap.shown, paused: window.__game.paused }));
  await page.keyboard.press('Tab'); await frames(2);
  await page.keyboard.press('KeyM'); await frames(2);
  const m3 = await page.evaluate(() => ({ shown: window.__game.cmdMap.shown, rts: window.__game.rts.active }));
  await page.keyboard.press('Tab'); await frames(2);
  check('Kommandokarte M unverändert (öffnet, pausiert, schließt; in der Draufsicht gesperrt)', m1.shown && m1.paused && !m2.shown && !m2.paused && !m3.shown && m3.rts, JSON.stringify([m1, m2, m3]));

  // 9) Zeichenlast Ego vs. Draufsicht
  const draw = await page.evaluate(async () => {
    const G = window.__game, r = G.renderer, out = {};
    const one = async (k) => { await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))); const i = r.info.render; out[k] = { calls: i.calls, tris: i.triangles }; };
    G.rts.close(); await one('ego');
    G.rts.open(); G.rts.cam.reset(G.player.position.x, G.player.position.z, G.player.yaw); await one('rts_150'); G.rts.cam.zoom(100); G.rts.cam.C.dist = G.rts.cam.T.dist; out.maxDist = G.rts.cam.T.dist; await one('rts_max'); G.rts.close();
    return out;
  });
  results.push('INFO Zeichenlast: ' + JSON.stringify(draw));
} catch (e) { check('Testlauf', false, e.message); }
finally {
  const errs = g.errors.filter((e) => !/favicon/i.test(e));
  check('0 Konsolenfehler', errs.length === 0, errs.slice(0, 4).join(' | '));
  console.log(results.join('\n'));
  console.log(fails ? `\n${fails} FEHLER` : '\nALLES OK');
  await g.close();
  process.exit(fails ? 1 : 0);
}
