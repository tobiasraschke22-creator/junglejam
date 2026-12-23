// Test Höhepunkte: Mitschnitt, Auswahl der besten Momente, Abspielen (Figuren, Kamera, Zeitlupe), Beenden, Kosten.
// Usage: NODE_PATH=$(npm root -g) node game/tools/replay-test.mjs [--map berlin] [--m tdm] [--t 5] [--q low] [--shots ordner]
import fs from 'node:fs';
import { cli, openGame } from './lib.mjs';
const { opt } = cli([]), shots = opt('shots', null), map = opt('map', 'berlin');
let bad = 0;
const ok = (n, v, i = '') => { if (!v) bad++; console.log(`${v ? 'OK  ' : 'FEHLER'} ${map} ${n}${i ? ' · ' + i : ''}`); };
const g = await openGame({ query: `map=${map}&m=${opt('m', 'tdm')}&q=${opt('q', 'low')}&d=easy&t=${opt('t', 5)}&w=clear&tod=day`, viewport: { width: 960, height: 540 } }), { page } = g;
try {
  await g.waitStart(120000);
  const r = await page.evaluate(() => {
    const c = window.__game, H = c.gameplay.highlights, p = c.player, V = p.position.constructor, out = {};
    c.paused = true; p.maxHealth = p.health = 1e6; window.requestAnimationFrame = () => 0;
    const run = (s) => { for (let i = 0; i < s * 30; i++) c.simulate(1 / 30); };
    const foes = () => c.ai.bots.filter((b) => b.team !== p.team && b.alive);
    const kill = (n, d, head) => {                                          // Gegner vor den Spieler stellen und wirklich erschießen
      const f = foes().slice(0, n), fw = p.flatForward(new V()), rt = p.flatRight(new V());
      f.forEach((b, i) => { b.position.copy(p.position).addScaledVector(fw, d).addScaledVector(rt, (i - (n - 1) / 2) * 2); b.position.y = c.physics.heightAt(b.position.x, b.position.z); b.protectTimer = 0; });
      run(1 / 30);
      for (const b of f) {
        const e = p.eyePosition(new V()), t = head ? b.headCenter(new V()) : b.position.clone().setY(b.position.y + 1.2), dir = t.sub(e).normalize();
        p.yaw = Math.atan2(-dir.x, -dir.z); p.pitch = Math.asin(dir.y); run(0.3);
        for (let k = 0; k < 8 && b.alive; k++) { const o = p.eyePosition(new V()); const q = (head ? b.headCenter(new V()) : b.position.clone().setY(b.position.y + 1.2)).sub(o).normalize(); c.weapons.fireBullet(p, o, q, 'rifle', o); run(0.1); }
        if (b.alive) c.match.applyDamage(b, 1e4, p, { weapon: 'rifle', headshot: head, dir: p.forward(new V()) });
      }
    };
    run(4); kill(1, 14, false); run(7); kill(3, 12, false); run(7); kill(1, 10, true); run(7);
    const t0 = performance.now(); for (let i = 0; i < 300; i++) H.update(1 / 30); out.cost = (performance.now() - t0) / 300;
    kill(2, 14, true); run(0.2); c.match.end();
    out.clips = H.clips.map((x) => [x.label, +(x.t1 - x.t0).toFixed(1), x.log.filter((e) => e.k === 'shot').length, +x.score.toFixed(1)]);
    out.mb = H.clips.reduce((s, x) => s + x.data.byteLength, 0) / 1e6; return out;
  });
  ok('beste Momente gemerkt', r.clips.length >= 2 && /DREIFACH/.test(r.clips.map((c) => c[0]).join()) && r.clips.every((c) => c[1] > 1.5 && c[1] <= 8), JSON.stringify(r.clips));
  ok('Mitschreiben ist billig', r.cost < 0.4, `${r.cost.toFixed(3)} ms je Bild, ${r.mb.toFixed(1)} MB`);
  ok('Knopf im Schlussbild', await page.waitForFunction(() => { const b = document.getElementById('btn-replay'); return !b.hidden && b.offsetHeight > 0 && /BESTEN/.test(b.textContent); }, null, { polling: 200, timeout: 15000 }).then(() => true, () => false));
  if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: `${shots}/hl-${map}-ende.png`, timeout: 60000 }); }
  const total = await page.evaluate(() => { const c = window.__game; document.getElementById('btn-replay').click(); return c.replay.count(); });
  const seen = [];
  for (let k = 0; k < total; k++) {
    const s = await page.evaluate(() => {
      const c = window.__game, R = c.replay, H = c.gameplay.highlights, i = R.index, o = { i, label: document.querySelector('#replay b').textContent, moved: 0, fell: 0, maxDraw: 0 };
      const z = c.camera.position.clone(), clip = [...H.clips].reverse()[i];
      let n = 0; while (R.active && R.index === i && R.time < clip.last + 0.6 && n++ < 900) R.frame(1 / 30);
      o.fell = H.actors.filter((a) => !a.alive && a.body.root.visible).length; o.cap = document.querySelector('#replay .rp-cap').offsetHeight > 0 && getComputedStyle(document.getElementById('replay')).visibility === 'visible' && document.elementFromPoint(400, 200)?.closest('#replay') !== null; o.kills = clip.log.filter((e) => e.k === 'kill').map((e) => { const a = H.actors[e.i]; return [e.i, +(e.t - clip.t0).toFixed(2), a?.alive, a?.body.root.visible]; }); o.dur = +(clip.t1 - clip.t0).toFixed(2); o.t = +(R.time - clip.t0).toFixed(2); o.moved = c.camera.position.distanceTo(z); o.n = n;
      c.render.render(); o.draw = c.renderer.info.render.calls; return o;
    });
    seen.push(s);
    if (shots) { await page.evaluate(() => window.__game.render.render()); await page.screenshot({ path: `${shots}/hl-${map}-${k}.png`, timeout: 60000 }); }
    await page.evaluate((i) => { const R = window.__game.replay; let n = 0; while (R.active && R.index === i && n++ < 900) R.frame(1 / 30); }, k);
  }
  ok('alle Ausschnitte laufen, Gegner fallen', seen.length === total && seen.every((s) => s.fell >= (/DREI/.test(s.label) ? 3 : /DOPPEL/.test(s.label) ? 2 : 1) && s.cap), JSON.stringify(seen));
  ok('danach wieder das Schlussbild', await page.evaluate(() => !window.__game.replay.active && !document.getElementById('replay') && !document.getElementById('end').classList.contains('hidden')));
  ok('0 Konsolenfehler', !g.errors.length, g.errors.slice(0, 3).join(' | '));
} catch (e) { ok('Ablauf', false, e.message.slice(0, 500)); }
await g.close();
process.exit(bad ? 1 : 0);
