// Schattenprüfung auf Anhöhen: stellt je Höhenstufe einen 4-m-Pfosten auf ebenen Boden, zeichnet mit und ohne Schattenwurf und zählt die abgedunkelten
// Bildpunkte. Fehlt der Schatten auf einer Höhe, endet das Werkzeug mit Fehler. Prüft auch, dass der Schatten im Flug über dem Boden bleibt.
// Usage: flock /tmp/browser.lock env NODE_PATH=$(npm root -g) node game/tools/shadow-height.mjs [--map havelheide] [--q high] [--tod day] [--shots ordner]
import fs from 'node:fs';
import { cli, openGame } from './lib.mjs';

const { opt } = cli();
const map = opt('map', 'havelheide'), q = opt('q', 'high'), tod = opt('tod', 'day'), shots = opt('shots', null);
const mode = opt('m', ['havelheide', 'frontline-nord'].includes(map) ? 'frontlinie' : 'tdm');   // the big maps only load in this mode
const g = await openGame({ query: `d=easy&t=5&q=${q}&map=${map}&m=${mode}&w=clear&tod=${tod}`, viewport: { width: 640, height: 360 } });
if (!(await g.waitStart(200000))) { console.error('kein Start', g.errors[0]); process.exit(1); }
const r = await g.page.evaluate(async () => {
  const G = window.__game, H = (x, z) => G.physics.heightAt(x, z), T = await import('three'), { MAP } = await import('./js/config.js'), { MAP_VARIANT } = await import('./js/maps/active.js');
  G.paused = true;
  G.weapons.debug?.vm?.setHidden?.(true);
  const half = MAP.size / 2 - 30, step = Math.max(3, MAP.size / 160), bands = new Map();
  // ground below 0.5 m may be under water: only used when a map has nothing higher (flat city maps)
  for (const min of [0.5, -0.5]) if (!bands.size) for (let x = -half; x < half; x += step) for (let z = -half; z < half; z += step) {
    const h = H(x, z), b = Math.round(h / 20) * 20;
    let sl = 0; for (const [a, c] of [[6, 0], [-6, 0], [0, 6], [0, -6], [12, 0], [0, 12], [-12, 0], [0, -12]]) sl = Math.max(sl, Math.abs(H(x + a, z + c) - h));
    if (h < min || sl > 3) continue;
    const l = bands.get(b) || bands.set(b, []).get(b); l.push({ x, z, h, sl });
  }
  const sun = G.render.sun, post = new T.Mesh(new T.BoxGeometry(1, 4, 1), new T.MeshStandardMaterial({ color: 0xb08050 }));
  G.scene.add(post);
  const W = 160, HH = 90, c = document.createElement('canvas'); c.width = W; c.height = HH;
  const cx = c.getContext('2d', { willReadFrequently: true });
  const shot = (cast) => {
    post.castShadow = cast; G.renderer.shadowMap.needsUpdate = true; G.render.render(); cx.drawImage(G.renderer.domElement, 0, 0, W, HH);
    return { d: cx.getImageData(0, 0, W, HH).data, png: cast ? G.renderer.domElement.toDataURL('image/png').split(',')[1] : null };
  };
  const test = (p, lift) => {
    const y = H(p.x, p.z), o = G.render.sunOffset || sun.position.clone().sub(sun.target.position), L = Math.hypot(o.x, o.z) || 1, sx = o.x / L, sz = o.z / L;
    const bx = p.x - sz * 5, bz = p.z + sx * 5;
    post.position.set(bx, H(bx, bz) + 2, bz);
    G.camera.position.set(p.x, y + 3.5, p.z); G.camera.up.set(0, 1, 0); G.camera.lookAt(bx - sx * 3, H(bx, bz), bz - sz * 3); G.camera.updateMatrixWorld(true);
    G.render.followShadow({ x: p.x, y: y + lift, z: p.z });
    for (let i = 0; i < 6; i++) G.world.update?.(0);
    const a = shot(true), b = shot(false); let n = 0;
    for (let i = 0; i < a.d.length; i += 4) if (b.d[i] + b.d[i + 1] + b.d[i + 2] - a.d[i] - a.d[i + 1] - a.d[i + 2] > 24) n++;
    return { pct: +(n / (W * HH) * 100).toFixed(2), png: a.png };
  };
  const out = [];
  for (const [b, l] of [...bands].sort((u, v) => u[0] - v[0])) {
    // up to 4 spots per height band: a spot under trees or behind a wall may be in the shade anyway, the best one counts
    l.sort((u, v) => u.sl - v.sl); let best = null;
    for (let i = 0; i < 4 && i * 7 < l.length; i++) { const p = l[i * 7], t = test(p, 0); if (!best || t.pct > best.pct) best = { ...t, p }; if (best.pct > 1) break; }
    out.push({ band: b, h: Math.round(best.p.h), pct: best.pct, air: test(best.p, 400).pct, png: best.png });
  }
  return { cast: sun.castShadow, variant: MAP_VARIANT, out };
});
let bad = g.errors.length;
if (!r.out.length) { console.error('keine Messstelle gefunden'); process.exit(1); }
if (r.variant !== map) { console.error(`falsche Karte geladen: ${r.variant} statt ${map}`); process.exit(1); }
for (const o of r.out) {
  const ok = o.pct > 0.15 && o.air > 0.15;   // missing = 0; steep sun (urban-altstadt) = short shadow, about 0.28
  if (!ok) bad++;
  console.log(`${map} ${q} ${tod} Höhe ${o.h} m: Schatten ${o.pct} % (Spieler 400 m darüber: ${o.air} %) ${ok ? 'OK' : 'FEHLT'}`);
  if (shots) { fs.mkdirSync(shots, { recursive: true }); fs.writeFileSync(`${shots}/${map}-${q}-${tod}-${o.h}m.png`, Buffer.from(o.png, 'base64')); }
}
console.log(r.cast ? '' : 'Hinweis: Stufe ohne Sonnenschatten', 'Konsolenfehler', g.errors.length, g.errors[0] || '');
process.exit(bad ? 1 : 0);
