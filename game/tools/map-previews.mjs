// Vorschaubilder der Karten fürs Hauptmenü (game/img/maps/<id>.jpg), aus dem Spiel selbst aufgenommen. Nach großen Änderungen an einer Karte neu erzeugen.
// Usage: NODE_PATH=$(npm root -g) node game/tools/map-previews.mjs [--maps berlin,jungle] [--out ordner]   (höchstens 3 gleichzeitig starten)
import fs from 'node:fs';
import path from 'node:path';
import { cli, openGame, GAME_ROOT } from './lib.mjs';

/** [x, z, Höhe über Boden, Blick auf x, z, Höhe über Boden dort, Tageszeit]; ohne Eintrag: vom Startplatz auf die Mitte. */
const VIEWS = {
  jungle: [12, -58, 9, 0, 0, 8],
  'jungle-falls': [], 'jungle-village': [], 'jungle-swamp': [], 'jungle-caves': [], insel: [-52, -74, 17, 0, 0, 2], quick: [], uebung: [-1, -54, 6, -2, 0, 1],
  eisenwald: [8, -36, 7, 0, 30, 9],
  kiefernbruch: [0, -44, 6, 0, 10, 3], 'kiefernbruch-herbst': [-6, 40, 7, 0, 0, 3],
  gebirge: [-76, -156, 20, 40, -60, 4],
  berlin: [-14, -100, 5, 10, -40, 9], 'berlin-hof': [], 'berlin-park': [], 'berlin-site': [], 'berlin-winter': [-14, -100, 5, 10, -40, 9], 'berlin-spree': [],
  'urban-altstadt': [], 'urban-industrie': [], 'urban-neon': [-4, -62, 5, 14, 0, 7],
  'frontline-nord': [], havelheide: [-478, -180, 13, -482, -250, 5], 'havelheide-winter': [-478, -160, 14, -482, -250, 5],
};
const { opt } = cli();
const ids = (opt('maps', '') || Object.keys(VIEWS).join()).split(','), out = opt('out', path.join(GAME_ROOT, 'img/maps')), W = 640, H = 360;
fs.mkdirSync(out, { recursive: true });
for (const id of ids) {
  const v = VIEWS[id] || [], fl = /^(havelheide.*|frontline-nord)$/.test(id);
  const g = await openGame({ query: `map=${id}&m=${fl ? 'frontlinie' : 'tdm'}&t=${fl ? 8 : 3}&d=easy&q=high&w=clear&tod=${v[6] || 'day'}&real=off`, viewport: { width: W, height: H } });
  try {
    await g.waitStart(150000);
    const r = await g.page.evaluate(async ([v, W, H]) => {
      const c = window.__game, V3 = c.camera.position.constructor;
      c.paused = true; window.requestAnimationFrame = () => 0;
      await new Promise((ok) => setTimeout(ok, 300));
      c.weapons.debug.vm.setHidden(true);
      for (const b of c.ai.bots) if (b.body?.tag) b.body.tag.visible = false;
      const p = c.player.position, h = (x, z) => Math.max(c.physics.heightAt(x, z), -1.2);
      const [x, z, up, tx, tz, tup] = v.length ? v : [p.x * 0.8, p.z * 0.8, 15, 0, 0, 4];
      const eye = new V3(x, h(x, z) + up, z), at = new V3(tx, h(tx, tz) + tup, tz);
      c.player.position.set(x, h(x, z), z);
      for (let k = 0; k < 40; k++) {
        c.camera.position.copy(eye); c.camera.lookAt(at); c.camera.fov = 62; c.camera.updateProjectionMatrix(); c.camera.updateMatrixWorld(true);
        c.world.update(0.05); if (k > 36) { c.destruct.refresh(); c.ai.refresh(); }
      }
      c.world.farView?.refresh?.();
      c.render.followShadow(eye); c.render.render(); c.render.render();
      const o = document.createElement('canvas'); o.width = W; o.height = H;
      o.getContext('2d').drawImage(c.renderer.domElement, 0, 0, W, H);
      return [o.toDataURL('image/jpeg', 0.74), [x, z].map(Math.round)];
    }, [v, W, H]);
    const buf = Buffer.from(r[0].split(',')[1], 'base64');
    fs.writeFileSync(path.join(out, id + '.jpg'), buf);
    console.log(id, r[1].join(), Math.round(buf.length / 1024) + ' KB', g.errors.slice(0, 2).join(' | '));
  } catch (e) { console.log(id, 'FEHLER', e.message.split('\n')[0]); process.exitCode = 1; }
  await g.close();
}
