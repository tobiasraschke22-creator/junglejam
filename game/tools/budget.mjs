// Messwerkzeug Leistungsbudget Havelheide (Bauplan 19 E13): 12 feste Messpunkte x Grafikstufe, mit 160 Akteuren (80 gegen 80).
// Meldet je Punkt Zeichenaufrufe und Dreiecke (+ Anteil Bots / Vegetation / Wasser / Rest) gegen die Budgets aus 19.4 und die Zeit bis zum Spielstart (Kartenaufbau).
// SwiftShader: Zeichenaufrufe, Dreiecke und Bauzeit sind belastbar, FPS nicht.
// Usage: flock /tmp/browser.lock env NODE_PATH=$(npm root -g) node game/tools/budget.mjs [--q low|medium|high|ultra] [--team 80] [--sim 12]
//          [--shot out.png --shotPoint 1,2] [--json out.json] [--detail] [--points 0,3] [--crowd 48] [--size 640x360] [--map havelheide]
import fs from 'node:fs';
import { cli, openGame } from './lib.mjs';

const { opt, flag } = cli(['detail']);
const q = opt('q', 'low'), team = opt('team', '80'), simSec = parseFloat(opt('sim', '12')), shot = opt('shot', null), jsonOut = opt('json', null), mapId = opt('map', 'havelheide');
const CROWD = +opt('crowd', '48');
const BUDGET = { low: [230, 400e3], medium: [290, 650e3], high: [380, 1100e3], ultra: [450, 1600e3] }[q] || [230, 400e3];

/** Punkte [Name, Art, x, z, Hoehe ueber Boden, Blickrichtung (Yaw), Nick]. Art: 'g' Boden, 'rts', 'jet', 'heli', 'tank'. */
const POINTS = [
  ['Basis A Boden', 'g', -1150, -30, 1.7, -Math.PI / 2, 0],
  ['Wald Kiefernhoehe', 'g', -720, -560, 1.7, 0.6, 0],
  ['Dorf Sandkrug', 'g', 480, 0, 1.7, Math.PI / 2, 0],
  ['Flugfeld A Rollbahn', 'g', -1330, 0, 1.7, -Math.PI / 2, 0],
  ['Tagebau Rand', 'g', -1000, 1000, 1.7, 0.5, -0.05],
  ['Schlucht Landbruecke', 'g', -400, -1088, 1.7, Math.PI / 2, 0],
  ['Huegelkamm Hirschkamm', 'g', 780, -1110, 1.7, Math.PI, 0],
  ['Front Stuetzpunkt D', 'g', 30, -352, 1.7, 0, 0],
  ['RTS-Ansicht Mitte', 'rts', 0, -100, 0, 0, 0],
  ['Jet-Flug 220 m', 'jet', -200, 100, 220, -Math.PI / 2, -0.08],
  ['Heli 60 m an der Front', 'heli', 30, -300, 60, Math.PI / 2, -0.15],
  ['Panzer an der Front', 'tank', 60, -250, 0, 0, 0],
];

function setup(simS) {   // Bots verteilen lassen (Zeitraffer ohne Zeichnen)
  const G = window.__game; G.player.protectTimer = 1e9; G.simulate(simS);
  return G.ai.bots.length;
}

async function measure([pi, p, detail, CROWD]) {
  const THREE = await import('three');
  const G = window.__game, [name, kind, x, z, up, yaw, pitch] = p, info = () => (G.render.composer && G.render.sceneStats) || G.renderer.info.render;
  const pl = G.player;
  if (G.rts && G.rts.active) G.rts.close(true);
  if (pl.vehicle) { try { pl.vehicle.leave(pl); } catch {} pl.vehicle = null; }
  let y = G.physics.heightAt(x, z);
  if (kind === 'g') { pl.position.set(x, y + 0.1, z); pl.yaw = yaw; pl.pitch = pitch; }
  else if (kind === 'rts') { pl.position.set(x, y + 0.1, z); }
  else { pl.position.set(x, y + 0.1, z); pl.yaw = yaw; pl.pitch = pitch; }
  pl.velocity.set(0, 0, 0);
  let note = '';
  if (kind !== 'jet') {   // Gefechts-Szenario: 24 Bots je Seite im Umkreis 12-160 m (vorne), Rest der Bots bleibt wo er ist (Stresstest)
    const A = G.ai.bots.filter((b) => b.alive && !b.vehicle);
    let k = 0; const n = Math.min(A.length, CROWD);
    for (const b of A.sort((a, c) => (a.team === pl.team ? 0 : 1) - (c.team === pl.team ? 0 : 1)).filter((b, i) => i % 2 === 0 || true).slice(0, n)) {
      const a = yaw + (((k * 0.6180339) % 1) - 0.5) * 2.6, d = 12 + ((k * 0.41) % 1) * 150, bx = x - Math.sin(a) * d, bz = z - Math.cos(a) * d;
      b.position.set(bx, G.physics.heightAt(bx, bz) + 0.05, bz); b.velocity.set(0, 0, 0); b.protectTimer = 1e9; b.path = null; k++;
    }
    note = k + ' Bots';
  }
  const air = kind === 'jet' ? G.vehicles.list.find((v) => v.isJet && v.team === pl.team) : kind === 'heli' ? G.vehicles.list.find((v) => v.isHeli && v.team === pl.team) : kind === 'tank' ? G.vehicles.list.find((v) => v.kind === 'tank' && v.team === pl.team) : null;
  if (air) {
    const v = air; v.body.position.set(x, y + up + (kind === 'tank' ? 1.5 : 0), z); v.prevPos && v.prevPos.set(x, y + up, z);
    if (v.body.velocity) v.body.velocity.set(0, 0, 0);
    if (kind === 'jet') { v.grounded = false; v.speed = 120; v.agl = up; }
    if (kind === 'tank') { v.yaw = yaw; }
    try { v.driver = null; pl.position.copy(v.body.position); G.input.state.use = true; G.vehicles.update(1 / 30); G.input.state.use = false; note += pl.vehicle ? ' in ' + v.kind : ' NICHT eingestiegen'; } catch (e) { note = 'enter: ' + e.message; }
    if (kind !== 'tank' && v.body.position.y < y + up - 5) v.body.position.y = y + up;
  } else if (kind === 'jet' || kind === 'heli' || kind === 'tank') note = 'kein Fahrzeug';
  if (kind === 'rts') { try { G.rts.open(); G.rts.update && G.rts.update(0.05); note = 'rts ' + G.rts.active; } catch (e) { note = 'rts: ' + e.message; } }
  G.simulate(1.0);
  for (let i = 0; i < 3; i++) { if (G.world.farView && G.world.farView.refresh) G.world.farView.refresh(); G.world.update(0.016); }
  G.render.render();
  const r = info();
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(); G.camera.updateMatrixWorld(true); pm.multiplyMatrices(G.camera.projectionMatrix, G.camera.matrixWorldInverse); fr.setFromProjectionMatrix(pm);
  let veg = 0, bots = 0, water = 0, ter = 0; const by = {};
  G.scene.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    for (let a = o.parent; a; a = a.parent) if (!a.visible) return;
    const g = o.geometry; if (!g) return;
    if (o.frustumCulled && !o.isInstancedMesh && !fr.intersectsObject(o)) return;
    const full = g.index ? g.index.count : g.attributes.position.count, t = Math.min(full, g.drawRange.count) / 3 * (o.isInstancedMesh ? o.count : 1);
    const nm = o.name || o.type;
    if (/^(veg-|forest-)/.test(nm)) veg += t; else if (/^bots-/.test(nm)) bots += t; else if (/water/.test(nm)) water += t; else if (/terr|far-|chunk/.test(nm)) ter += t;
    if (detail) { const k = nm.replace(/[0-9]+$/, ''); by[k] = by[k] || { n: 0, t: 0 }; by[k].n++; by[k].t += t; }
  });
  const out = { name, calls: r.calls, tris: r.triangles, botTris: Math.round(bots), vegTris: Math.round(veg), waterTris: Math.round(water), terrainTris: Math.round(ter), note, rest: r.triangles - Math.round(bots + veg + water + ter) };
  if (detail) out.top = Object.entries(by).sort((a, b) => b[1].t - a[1].t).slice(0, 8).map(([k, v]) => `${k} x${v.n} ${Math.round(v.t / 1000)}k`);
  return out;
}

const t0 = Date.now();
const g = await openGame({ query: `d=medium&t=${team}&q=${q}&map=${mapId}&m=frontlinie&bigtest=1`, viewport: { width: +opt('size', '640x360').split('x')[0], height: +opt('size', '640x360').split('x')[1] } });
let res = { quality: q, team: +team, budget: { calls: BUDGET[0], tris: BUDGET[1] } };
try {
  if (!(await g.waitStart(300000))) throw new Error('Spiel startete nicht: ' + g.errors[0]);
  res.buildSeconds = +((Date.now() - t0) / 1000).toFixed(1);
  res.bots = await g.page.evaluate(setup, simSec);
  const sel = opt('points', null), list = sel ? sel.split(',').map(Number) : POINTS.map((_, i) => i);
  res.points = [];
  for (const i of list) {
    const o = await g.page.evaluate(measure, [i, POINTS[i], flag('detail'), CROWD]);
    o.ok = o.calls <= BUDGET[0] && o.tris <= BUDGET[1];
    res.points.push(o);
    if (shot && String(opt('shotPoint', '')).split(',').map(Number).includes(i)) {
      const b64 = await g.page.evaluate(() => { const G = window.__game; G.render.render(); return G.renderer.domElement.toDataURL('image/png').split(',')[1]; });
      fs.writeFileSync(shot.replace(/\.png$/, `-${i}.png`), Buffer.from(b64, 'base64'));
    }
  }
  res.worst = { calls: Math.max(...res.points.map((p) => p.calls)), tris: Math.max(...res.points.map((p) => p.tris)) };
  res.heapMB = await g.page.evaluate(() => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1));
  console.log(JSON.stringify(res, null, 1));
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(res, null, 1));
} catch (e) { console.log('FEHLER', e.stack || e.message); g.errors.push(e.message); }
if (g.errors.length) console.log('Konsolenfehler:', g.errors.slice(0, 8).join('\n'));
await g.close();
process.exit(g.errors.length ? 1 : 0);
