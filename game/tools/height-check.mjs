// Höhenfeld-Regression (Bauplan 19 E3): backt das Höhenraster jeder Karte (ohne Browser) und nimmt physics.heightAt/normalAt-Stichproben.
// Ausgabe je Karte: Raster-Schritt, Rasterpunkte, Speicher (MB) und eine Prüfsumme über die Float32-Bits der Stichproben.
// Bit-gleich = gleiche Prüfsumme vor und nach einer Änderung. --save datei schreibt die Summen, --compare datei vergleicht.
// Usage: node game/tools/height-check.mjs [--maps jungle,berlin,...] [--save out.json] [--compare base.json]
import fs from 'node:fs';
import { registerHooks } from 'node:module';
registerHooks({ resolve(id, ctx, next) {
  if (id.startsWith('three/addons/')) return { url: new URL('../vendor/three/examples/jsm/' + id.slice(13), import.meta.url).href, shortCircuit: true };
  if (id === 'three') return { url: new URL('../vendor/three/build/three.module.min.js', import.meta.url).href, shortCircuit: true };
  if (id === 'cannon-es') return { url: new URL('../vendor/cannon-es/cannon-es.js', import.meta.url).href, shortCircuit: true };
  return next(id, ctx);
} });
const noop = () => {}, g2 = new Proxy({ createRadialGradient: () => ({ addColorStop: noop }), createLinearGradient: () => ({ addColorStop: noop }), getImageData: () => ({ data: new Uint8ClampedArray(4) }), createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }, { get: (t, k) => t[k] || noop });
globalThis.document ??= { createElement: () => ({ getContext: () => g2, style: {} }), getElementById: () => null };
globalThis.location ??= { search: '', href: 'http://x/' };
globalThis.localStorage ??= { getItem: () => null, setItem: noop };

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const ALL = ['jungle', 'jungle-falls', 'jungle-village', 'jungle-swamp', 'jungle-caves', 'insel', 'quick', 'uebung', 'gebirge', 'frontline-nord', 'kiefernbruch', 'kiefernbruch-herbst', 'eisenwald',
  'berlin', 'berlin-hof', 'berlin-park', 'berlin-site', 'berlin-winter', 'berlin-spree', 'urban-altstadt', 'urban-industrie', 'urban-neon'];
const maps = (arg('maps', '') || ALL.join(',')).split(',');
const { loadMap } = await import('../js/maps/index.js');
const { applyMap } = await import('../js/maps/active.js');
const { buildHeightGrid } = await import('../js/world/terrain-height.js');
const { Physics } = await import('../js/core/physics.js');
const { MAP } = await import('../js/config.js');

const out = {};
for (const id of maps) {
  const def = await loadMap(id);
  applyMap(def);
  const t0 = performance.now(), grid = buildHeightGrid(), ms = performance.now() - t0;
  const ph = new Physics(grid), half = MAP.size / 2;
  let seed = 12345, h1 = 2166136261 >>> 0;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  const f = new Float32Array(1), u = new Uint32Array(f.buffer);
  const mix = (v) => { f[0] = v; h1 = Math.imul(h1 ^ u[0], 16777619) >>> 0; };
  for (let i = 0; i < 4000; i++) {
    const x = (rnd() * 2 - 1) * (half + 4), z = (rnd() * 2 - 1) * (half + 4);
    mix(ph.heightAt(x, z));
    if (i % 4 === 0) { const n = ph.normalAt(x, z); mix(n.x); mix(n.y); mix(n.z); }
  }
  out[id] = { step: grid.step || 1, n: grid.n, mb: +(grid.data.byteLength / 1048576).toFixed(1), bakeMs: Math.round(ms), hash: h1.toString(16) };
  console.log(id.padEnd(20), JSON.stringify(out[id]));
}
if (arg('save')) fs.writeFileSync(arg('save'), JSON.stringify(out, null, 1));
if (arg('compare')) {
  const base = JSON.parse(fs.readFileSync(arg('compare'), 'utf8'));
  let bad = 0;
  for (const id of Object.keys(out)) if (base[id] && base[id].hash !== out[id].hash) { bad++; console.log('ABWEICHUNG', id, base[id].hash, '->', out[id].hash); }
  console.log(bad ? `FEHLER: ${bad} Karten weichen ab` : 'OK: alle verglichenen Karten bit-gleich');
  process.exit(bad ? 1 : 0);
}
