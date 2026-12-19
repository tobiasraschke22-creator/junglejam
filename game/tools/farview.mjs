// Messwerkzeug Fernsicht (Bauplan 19 E4): Testkarte bigtest, feste Kamerapunkte am Boden und in der Luft, dann eine Kamerafahrt mit 250 m/s.
// Meldet je Punkt Zeichenaufrufe / Dreiecke (Budget Niedrig: <= 230 / <= 400k), Zustand des Streamings (Gelände-Kacheln, Wald, Wasser,
// Fahrzeuge), bei der Fahrt die längste CPU-Zeit eines Bildes durch Nachladen (Welt-update) und den Speicher. Optional ein Bild der Fernsicht.
// SwiftShader: Zeichenaufrufe, Dreiecke, CPU-ms und Speicher sind belastbar, FPS nicht.
// Usage: flock /tmp/browser.lock env NODE_PATH=$(npm root -g) node game/tools/farview.mjs [--q low] [--team 8] [--shot out.png] [--fly 12] [--json out.json]
//   --team n: Akteure je Seite (80 = Großschlacht, braucht länger), --fly s: Sekunden der Kamerafahrt (0 = aus), --shot: Bilder von den Messpunkten --shotPoint (Liste, Standard 8).
import fs from 'node:fs';
import { cli, openGame } from './lib.mjs';

const { opt } = cli();
const q = opt('q', 'low'), team = opt('team', '8'), shot = opt('shot', null), fly = parseFloat(opt('fly', '12')), jsonOut = opt('json', null);

/** Camera points [name, x, z, height above ground, yaw, pitch]: ground = eye height 1.7 m. */
const POINTS = [
  ['Basis West nach Osten', -1300, 0, 1.7, -Math.PI / 2, 0], ['Basis Ost nach Westen', 1300, 0, 1.7, Math.PI / 2, 0],
  ['Flussfurt nach Norden', -60, 0, 1.7, 0, 0], ['Westdorf Mitte', -1130, 430, 1.7, -Math.PI / 2, 0],
  ['Bergkamm West nach Osten', -720, 100, 1.7, -Math.PI / 2, 0], ['Nordhang nach Süden', -450, -650, 1.7, Math.PI, 0],
  ['Ostdorf nach Westen', 1130, -430, 1.7, Math.PI / 2, 0], ['Südhang nach Norden', 450, 650, 1.7, 0, 0],
  ['Luft 200 m Kartenmitte nach Osten', 0, 0, 200, -Math.PI / 2, -0.12], ['Luft 200 m Westen nach Osten', -1300, 0, 200, -Math.PI / 2, -0.12],
  ['Luft 200 m Nordost nach Südwest', 1000, -1000, 200, Math.PI * 0.75, -0.18], ['Luft 600 m Kartenmitte nach unten', 0, 0, 600, 0, -0.9],
];

function measure(P) {
  const G = window.__game, out = [];
  const info = () => (G.render.composer && G.render.sceneStats) || G.renderer.info.render;
  for (const [name, x, z, up, yaw, pitch] of P) {
    G.camera.position.set(x, G.physics.heightAt(x, z) + up, z);
    G.camera.rotation.set(pitch, yaw, 0, 'YXZ'); G.camera.updateMatrixWorld(true);
    const t0 = performance.now();
    const F = G.world.farView; F.refresh();
    const refreshMs = performance.now() - t0;
    G.world.update(0.016);
    G.render.render();
    const r = info();
    let vc = 0, vt = 0, bt = 0;   // vegetation (veg-* / forest-*) calls + triangles, bots triangles (not map work)
    G.scene.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const t = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);
      if (/^(veg-|forest-)/.test(o.name)) { vc++; vt += t; } else if (/^bots-/.test(o.name)) bt += t;
    });
    out.push({
      name, calls: r.calls, tris: r.triangles, vegCalls: vc, vegTris: Math.round(vt), botTris: Math.round(bt), mapTris: r.triangles - Math.round(bt), refreshMs: +refreshMs.toFixed(1),
      chunks: F.terrain.stats.chunks, full: F.terrain.stats.full, farTris: Math.round(F.terrain.farTris()),
      treesNear: F.forest ? F.forest.stats.near : 0, treesFar: F.forest ? F.forest.stats.far : 0,
      water: F.water ? F.water.stats.fine + '/' + F.water.stats.coarse : '-', vehFar: F.vehicles ? F.vehicles.stats.far : 0,
    });
  }
  return out;
}

/** Straight flight over the map; per frame only world.update runs (the cost of streaming); every 90th frame a render for the draw counts. */
function flight([sec, speed, height]) {
  const G = window.__game, F = G.world.farView, dt = 1 / 60, n = Math.round(sec / dt);
  const info = () => (G.render.composer && G.render.sceneStats) || G.renderer.info.render;
  let worst = 0, worstAt = 0, over50 = 0, maxCalls = 0, maxTris = 0, sum = 0;
  const x0 = -1450, z0 = -900;
  for (let i = 0; i < n; i++) {
    const x = x0 + speed * dt * i, z = z0 + 0.45 * speed * dt * i;
    G.camera.position.set(x, G.physics.heightAt(x, z) + height, z);
    G.camera.rotation.set(-0.08, -Math.PI / 2 - 0.42, 0, 'YXZ'); G.camera.updateMatrixWorld(true);
    const t0 = performance.now();
    G.world.update(dt);
    const ms = performance.now() - t0;
    sum += ms;
    if (ms > worst) { worst = ms; worstAt = i; }
    if (ms > 50) over50++;
    if (i % 90 === 0) { G.render.render(); const r = info(); maxCalls = Math.max(maxCalls, r.calls); maxTris = Math.max(maxTris, r.triangles); }
  }
  const s = F.terrain.stats;
  return {
    frames: n, meters: Math.round(speed * sec), worstFrameMs: +worst.toFixed(1), worstFrame: worstAt, framesOver50ms: over50, meanMs: +(sum / n).toFixed(2),
    maxCalls, maxTris, terrainPassMsMax: +s.passMsMax.toFixed(1), terrainRebuilds: s.rebuilds,
    tilesBuilt: F.forest ? F.forest.stats.built : 0, tileBuildMsMax: F.forest ? +F.forest.stats.buildMsMax.toFixed(1) : 0,
  };
}

const g = await openGame({ query: `d=medium&t=${team}&q=${q}&map=${opt('map','bigtest')}&m=frontlinie${opt('map','bigtest')==='bigtest'?'&bigtest=1':''}` });
let res = {};
try {
  if (!(await g.waitStart(240000))) throw new Error('Spiel startete nicht: ' + g.errors[0]);
  await g.page.waitForTimeout(1500);
  res.points = await g.page.evaluate(measure, POINTS);
  if (shot) {   // --shotPoint 8,3: one image per point (name.png -> name-8.png), index into the point list above
    const list = String(opt('shotPoint', '8')).split(',').map(Number);
    for (const pi of list) {
      const b64 = await g.page.evaluate(([name, x, z, up, yaw, pitch]) => {
        const G = window.__game;
        G.camera.position.set(x, G.physics.heightAt(x, z) + up, z); G.camera.rotation.set(pitch, yaw, 0, 'YXZ'); G.camera.updateMatrixWorld(true);
        G.world.farView.refresh(); G.world.update(0.016); G.render.render();
        return G.renderer.domElement.toDataURL('image/png').split(',')[1];
      }, POINTS[pi]);
      fs.writeFileSync(list.length > 1 ? shot.replace(/\.png$/, `-${pi}.png`) : shot, Buffer.from(b64, 'base64'));
    }
  }
  if (fly > 0) res.flight = await g.page.evaluate(flight, [fly, 250, 200]);
  res.memory = await g.page.evaluate(() => {
    const G = window.__game, m = G.renderer.info.memory;
    return { heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1, geometries: m.geometries, textures: m.textures, cameraFar: G.camera.far };
  });
  const worst = res.points.reduce((a, p) => ({ calls: Math.max(a.calls, p.calls), tris: Math.max(a.tris, p.tris) }), { calls: 0, tris: 0 });
  res.worst = worst;
  console.log(JSON.stringify(res, null, 1));
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(res, null, 1));
} catch (e) { console.log('FEHLER', e.stack || e.message); g.errors.push(e.message); }
if (g.errors.length) console.log('Konsolenfehler:', g.errors.slice(0, 8).join('\n'));
await g.close();
process.exit(g.errors.length ? 1 : 0);
