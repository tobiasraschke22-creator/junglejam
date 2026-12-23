// Übungsgelände (Karte 'uebung'): Klappziele mit Trefferauswertung, bewegliche Ziele, Entfernungstafeln und Zeitnahme auf dem Parcours.
// Alle Ziele teilen sich ein Netz (1 Zeichenaufruf), alle Tafeln ein zweites. Kein Einfluss auf Erfahrung oder Wertung.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TARGETS, MARKS, COURSE, LINE_Z } from '../maps/uebung/layout.js';
import { WEAPONS } from '../config.js';

const HP = 100, UP_AFTER = 2.5, BREAK = 12;                 // Haltbarkeit wie ein Gegner, Wiederaufstellen (s), Pause bis zur neuen Serie (s)
const BEST_KEY = 'js-uebung';
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1), _x = new THREE.Vector3(1, 0, 0);
const fmt = (t) => t.toFixed(1).replace('.', ',') + ' s';

function tinted(g, y, z, rgb) {
  g.translate(0, y, z);
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set(rgb, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

/** Tafeln mit Entfernungen: eine Textur, ein Netz. */
function signs(ctx) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
  const g = cv.getContext('2d'), parts = [];
  g.fillStyle = '#e9e4d0'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#26301f'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center';
  MARKS.forEach((m, i) => {
    g.fillText(m + ' m', 128, i * 64 + 47); g.fillRect(0, i * 64, 256, 3);
    const p = new THREE.PlaneGeometry(1.8, 0.45), uv = p.attributes.uv;
    for (let k = 0; k < 4; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / 4);
    p.rotateY(Math.PI); p.translate(-12.4, ctx.physics.heightAt(-12.4, LINE_Z + m) + 1.5, LINE_Z + m);
    parts.push(p);
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }));
  mesh.name = 'range-signs';
  ctx.scene.add(mesh);
}

export function createRange(ctx, ui, play) {
  const wood = [0.55, 0.4, 0.24], red = [0.75, 0.16, 0.1], white = [0.86, 0.84, 0.76], list = [];
  const geo = mergeGeometries([
    tinted(new THREE.BoxGeometry(0.08, 0.7, 0.06), 0.35, 0.04, wood), tinted(new THREE.BoxGeometry(0.52, 0.78, 0.05), 1.0, 0, white),
    tinted(new THREE.BoxGeometry(0.26, 0.3, 0.05), 1.55, 0, white), tinted(new THREE.CircleGeometry(0.13, 14).rotateY(Math.PI), 1.05, -0.03, red),
    tinted(new THREE.CircleGeometry(0.07, 12).rotateY(Math.PI), 1.56, -0.03, red)].map((g) => (g.index ? g.toNonIndexed() : g)));
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), TARGETS.length);
  mesh.name = 'range-targets'; mesh.frustumCulled = false; mesh.castShadow = true;
  ctx.scene.add(mesh);
  signs(ctx);

  const stat = { shots: 0, hits: 0, heads: 0, idle: 99, counted: false, weapon: 'rifle' };
  const run = { on: false, t: 0, next: 0, best: 0, wait: false };
  try { run.best = Number(JSON.parse(localStorage.getItem(BEST_KEY) || '{}').parcours) || 0; } catch { /* kein Speicher: Bestzeit gilt nur für diese Runde */ }
  const chip = () => ui.chipPart('range', stat.shots ? `TREFFER ${stat.hits} VON ${stat.shots} · ${Math.round(stat.hits / stat.shots * 100)} %${stat.heads ? ` · KOPF ${stat.heads}` : ''}` : '');

  function place(t) {
    _p.set(t.x, t.y, t.z); _q.setFromAxisAngle(_x, t.fall * 1.5);
    mesh.setMatrixAt(t.i, _m.compose(_p, _q, _one)); mesh.instanceMatrix.needsUpdate = true;
  }
  function setUp(t, up) { t.up = up; for (const c of t.cols) c.active = up; }

  function hit(t, head, dmg, shooter, point) {
    if (!t.up || !shooter || !shooter.isPlayer) return;
    const mul = head ? (WEAPONS[stat.weapon] || {}).headMul || 2 : 1, d = dmg * mul;
    t.hp -= d;
    const dead = t.hp <= 0, m = Math.round(Math.hypot(t.x - shooter.position.x, t.z - shooter.position.z));
    if (!stat.counted) { stat.counted = true; stat.hits++; if (head) stat.heads++; }
    ctx.events.emit('hit', { shooter, target: t, headshot: head, kill: false });
    ui.toast(`${m} m · ${head ? 'KOPF' : 'KÖRPER'} · ${Math.round(d)} SCHADEN${dead ? ' · AUS' : ''}`, head ? '#ffd45e' : '#e8e8e8');
    if (dead) { setUp(t, false); t.wait = UP_AFTER; play('impact_wood', point || null); }
    chip();
  }

  TARGETS.forEach(([x, dist, way], i) => {
    const z = LINE_Z + dist, y = ctx.physics.heightAt(x, z), t = { i, x, y, z, x0: x, way, hp: HP, up: true, fall: 0, wait: 0, get team() { return ctx.player.team; } };
    const col = (cy, hx, hy, head) => ctx.physics.addBox(x, y + cy, z, hx, hy, 0.05, 0, { material: 'wood', destructible: true, onBullet: (d, s, p) => hit(t, head, d, s, p) });
    t.cols = [col(1.0, 0.26, 0.39, false), col(1.55, 0.13, 0.15, true)];
    list.push(t); place(t);
  });

  ctx.events.on('weaponFired', (e) => { if (stat.idle > BREAK) { stat.shots = stat.hits = stat.heads = 0; } stat.idle = 0; stat.shots++; stat.weapon = e.weapon; stat.counted = false; chip(); });
  ctx.events.on('explosion', (e) => { for (const t of list) if (t.up && Math.hypot(t.x - e.position.x, t.y + 1 - e.position.y, t.z - e.position.z) < e.radius * 0.8) { setUp(t, false); t.wait = UP_AFTER * 2; } });

  function course(p, dt) {
    const c = COURSE, x = Math.abs(p.position.x - c.x), z = p.position.z, inside = x < c.w + 0.3;
    if (!run.on) {
      if (inside && z < c.start && z > c.start - 4) { run.wait = true; ui.hint(`PARCOURS: LOS, WENN DU DURCHS TOR LÄUFST${run.best ? ` · BESTZEIT ${fmt(run.best)}` : ''}`); }
      else if (run.wait && inside && z >= c.start && z < c.start + 2) { run.on = true; run.t = 0; run.next = 0; run.wait = false; play('switch'); }
      else if (!inside || z < c.start - 4 || z > c.start + 2) run.wait = false;
      return;
    }
    run.t += dt;
    ui.top(fmt(run.t));
    if (inside && run.next < c.checks.length && z > c.checks[run.next]) run.next++;
    if (!p.alive || x > c.w + 2 || z < c.start - 2 || run.t > 180 || (z >= c.end && run.next < c.checks.length)) { run.on = false; ui.top(''); ui.toast('PARCOURS ABGEBROCHEN', '#ff6a5a'); return; }
    if (z < c.end) return;
    run.on = false; ui.top('');
    const rec = !run.best || run.t < run.best;
    ui.toast(rec ? `NEUE BESTZEIT: ${fmt(run.t)}` : `ZEIT ${fmt(run.t)} · BESTZEIT ${fmt(run.best)}`, rec ? '#7ee07e' : '#ffd45e');
    if (rec) { run.best = run.t; try { localStorage.setItem(BEST_KEY, JSON.stringify({ parcours: run.t })); } catch { /* siehe oben */ } }
  }

  return {
    list, stat, run,
    update(dt) {
      if ((stat.idle += dt) > BREAK && stat.shots && stat.idle - dt <= BREAK) ui.toast(`SERIE: ${stat.hits} VON ${stat.shots} GETROFFEN`, '#e8e8e8');
      for (const t of list) {
        if (!t.up && (t.wait -= dt) <= 0) { t.hp = HP; setUp(t, true); }
        const f = t.fall + ((t.up ? 0 : 1) - t.fall) * Math.min(1, dt * (t.up ? 5 : 12)), moved = Math.abs(f - t.fall) > 1e-4;
        t.fall = f;
        if (t.way) { t.x = t.x0 + Math.sin(ctx.time * 0.7 + t.i) * t.way; for (const c of t.cols) { c.cx = t.x; ctx.physics.update(c); } }
        if (moved || t.way) place(t);
      }
      course(ctx.player, dt);
    },
  };
}
