// Sichtbare Schäden an Fahrzeugen: Treffer schwärzen den Lack dort, wo sie herkommen, und drücken das Blech ein; unter 60 % steigt dünner
// Rauch auf, unter 20 % züngeln Flammen. Reparieren macht es rückgängig. Beobachtet nur die Lebenspunkte, keine zusätzlichen Zeichenaufrufe.
import * as THREE from 'three';
import { ownPaint, addHit, fadeHits } from './damage-paint.js';

const STEP = 0.03, GAP = 0.2, QUEUE = 5;                   // kleinster Schaden für eine Spur (Anteil), Pause je Fahrzeug (s), Merkliste ferner Fahrzeuge
const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _c = new THREE.Vector3(), _o = new THREE.Vector3(), _inv = new THREE.Matrix4(), _ray = new THREE.Raycaster();

/** Verformbare Netze eines Modells mit Ausgangsform; erst beim ersten Treffer angelegt. */
function skin(v) {
  const list = [];
  v.model.root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.shared || !o.material.userData.hit || o.geometry.index) return;
    const a = o.geometry.attributes;
    ownPaint(o);
    list.push({ o, a, mat: o.material, base: a.position.array.slice(), nor: a.normal.array.slice(), off: new Float32Array(a.position.array.length) });
  });
  return list;
}

/** Form neu schreiben (k = verbleibender Anteil der Beulen); verbeulte Dreiecke bekommen ihre eigene, kantige Lichtrichtung. */
function write(s, k) {
  const a = s.a.position.array, n = s.a.normal.array, o = s.off;
  for (let i = 0; i < a.length; i++) { o[i] *= k; a[i] = s.base[i] + o[i]; }
  for (let i = 0; i < a.length; i += 9) {
    let w = 0;
    for (let j = 0; j < 9; j++) w = Math.max(w, Math.abs(o[i + j]));
    if (w <= 0.015) { for (let j = 0; j < 9; j++) n[i + j] = s.nor[i + j]; continue; }
    _p.set(a[i + 3] - a[i], a[i + 4] - a[i + 1], a[i + 5] - a[i + 2]);
    _d.set(a[i + 6] - a[i], a[i + 7] - a[i + 1], a[i + 8] - a[i + 2]);
    _p.cross(_d).normalize();
    for (let j = 0; j < 9; j += 3) { n[i + j] = _p.x; n[i + j + 1] = _p.y; n[i + j + 2] = _p.z; }
  }
  s.a.position.needsUpdate = s.a.normal.needsUpdate = true;
}

/** Einschlag am Punkt `at` (Welt), Richtung `to` (Fahrzeugmitte), Stärke w = Schadensanteil. */
function dent(S, at, to, w, worn) {
  const r = 0.45 + w * 1.8, t = 0.05 + w * 0.6;
  for (const s of S.skin) {
    s.o.updateWorldMatrix(true, false);
    _inv.copy(s.o.matrixWorld).invert();
    _p.copy(at).applyMatrix4(_inv); _c.copy(to).applyMatrix4(_inv);
    addHit(s.o, _p, w, worn);
    const px = _p.x, py = _p.y, pz = _p.z, b = s.base, o = s.off;
    _c.sub(_p).normalize();
    let hit = false;
    for (let i = 0; i < b.length; i += 3) {
      const l = Math.hypot(b[i] - px, b[i + 1] - py, b[i + 2] - pz);
      if (l > r) continue;
      hit = true;                                            // gleiche Ecke = gleiche Verschiebung: das Blech reißt nicht auf
      const m = t * (1 - l / r) * (0.55 + 0.45 * Math.sin(b[i] * 9.1 + b[i + 1] * 13.7 + b[i + 2] * 11.3));
      const x = o[i] + _c.x * m, y = o[i + 1] + _c.y * m, z = o[i + 2] + _c.z * m, k = Math.min(1, 0.28 / (Math.hypot(x, y, z) || 1));
      o[i] = x * k; o[i + 1] = y * k; o[i + 2] = z * k;
    }
    if (hit) write(s, 1);
  }
}

export function createDamageLook(ctx) {
  const state = new WeakMap(), booms = [];
  ctx.events.on('explosion', (e) => { if (e.position) { booms.push({ p: e.position, t: 0.25 }); if (booms.length > 12) booms.shift(); } });

  /** Woher kam der Treffer? Nahe Explosion, sonst Schütze, sonst irgendwo. Ergebnis in Fahrzeugachsen, damit gemerkte Treffer mitfahren. */
  function from(v) {
    const c = v.body.position, a = v.lastAttacker, out = new THREE.Vector3(Math.random() - 0.5, 0.3, Math.random() - 0.5);
    let best = null, bd = 9;
    for (const b of booms) { const l = b.p.distanceTo(c); if (l < bd) { bd = l; best = b.p; } }
    if (best) out.subVectors(best, c); else if (a && a.position) out.subVectors(a.position, c);
    return out.normalize().transformDirection(_inv.copy(v.model.root.matrixWorld).invert());
  }

  /** Strahl von außen auf das Modell, leicht gestreut: genauer Ort auf dem Blech. */
  function strike(v, S, m) {
    const worn = Math.min(0.85, Math.max(0, 0.95 - v.hp / v.maxHp));
    const root = v.model.root, big = v.kind === 'jeep' ? 0.7 : 1.3, j = () => (Math.random() - 0.5) * big;
    root.updateWorldMatrix(true, true);
    for (let tries = 0, n = 0; tries < 5; tries++) {              // schwere Treffer hinterlassen zwei Spuren
      _c.set(j() * 1.5, 0.3 + j() * 0.6, j() * 2.6);
      _o.copy(m.dir).multiplyScalar(9).add(_c); _o.y = Math.max(_o.y, 0.6);
      _o.applyMatrix4(root.matrixWorld); _c.applyMatrix4(root.matrixWorld);
      _ray.set(_o, _d.subVectors(_c, _o).normalize());
      const h = _ray.intersectObjects(S.skin.map((s) => s.o), false)[0];
      if (h) { dent(S, h.point, _c.clone(), m.lost, worn); if (++n > (m.lost > 0.12 ? 1 : 0)) return; }
    }
  }

  function smoke(v, f, fx) {
    const p = v.model.root.position;
    if (f < 0.6 && f >= 0.4 && Math.random() < 0.09) fx.smoke(_p.set(p.x, p.y + 1.1, p.z), 0.45, 2);
    if (f < 0.2 && Math.random() < 0.3) fx.flame(_p.set(p.x + (Math.random() - 0.5) * 0.8, p.y + 0.9, p.z + (Math.random() - 0.5) * 0.8), 0.5);
  }

  return {
    update(dt, list) {
      for (let i = booms.length - 1; i >= 0; i--) if ((booms[i].t -= dt) <= 0) booms.splice(i, 1);
      const fx = ctx.weapons && ctx.weapons.fx;
      for (const v of list) {
        let S = state.get(v);
        if (!v.model || v.wreck) { if (S && S.skin) { for (const s of S.skin) s.mat.dispose(); S.skin = null; } continue; }
        if (!S) { state.set(v, S = { hp: v.hp, skin: null, todo: [], cd: 0 }); }
        S.cd -= dt;
        const lost = (S.hp - v.hp) / v.maxHp;
        if (lost >= STEP && S.cd <= 0) {
          S.hp = v.hp; S.cd = GAP;
          if (S.todo.length < QUEUE) S.todo.push({ dir: from(v), lost: Math.min(0.4, lost) });
        } else if (lost < -STEP) {                           // repariert: Beulen und Ruß gehen anteilig zurück
          const k = v.hp >= v.maxHp ? 0 : Math.max(0, 1 + lost / Math.max(0.05, 1 - S.hp / v.maxHp));
          S.hp = v.hp; S.todo.length = 0;
          for (const s of S.skin || []) { write(s, k); fadeHits(s.o, k); }
        }
        if (!v.model.root.visible) continue;                 // fern: nur gemerkt
        if (S.todo.length) { if (!S.skin) S.skin = skin(v); strike(v, S, S.todo.shift()); }
        if (fx && !ctx.paused) smoke(v, v.hp / v.maxHp, fx);
      }
    },
  };
}
