// Fotomodus (Pausemenü): Spiel steht, Kamera fliegt frei, Bild speichern. Ändert nichts am Spiel; beim Schließen steht alles wie vorher.
//   main.js: ctx.photo = createPhoto(ctx); ctx.photo.frame(dt) einmal je Bild (läuft nur, solange die Aufnahme offen ist).
import * as THREE from 'three';
import { savePhoto } from './photo-save.js';

const REACH = 150, SPEED = 7, FILTERS = { '': 'Normal', 'sepia(.35) saturate(1.25) contrast(1.05)': 'Warm', 'saturate(.8) hue-rotate(-8deg) contrast(1.1) brightness(1.04)': 'Kühl', 'grayscale(1) contrast(1.15)': 'Schwarzweiß', 'contrast(1.25) saturate(1.3)': 'Kräftig' };
const KEYS = { KeyW: [0, 0, -1], ArrowUp: [0, 0, -1], KeyS: [0, 0, 1], ArrowDown: [0, 0, 1], KeyA: [-1, 0, 0], ArrowLeft: [-1, 0, 0], KeyD: [1, 0, 0], ArrowRight: [1, 0, 0], KeyE: [0, 1, 0], Space: [0, 1, 0], KeyQ: [0, -1, 0], KeyC: [0, -1, 0] };
const PAD = [['▲', 'KeyW', 'Vor'], ['▼', 'KeyS', 'Zurück'], ['◀', 'KeyA', 'Links'], ['▶', 'KeyD', 'Rechts'], ['＋', 'KeyE', 'Höher'], ['－', 'KeyQ', 'Tiefer']];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createPhoto(ctx) {
  const cam = ctx.camera, held = new Set(), move = new THREE.Vector3(), start = new THREE.Vector3(), canvas = ctx.renderer.domElement;
  let farT = 0, el = null, before = null, yaw = 0, pitch = 0, roll = 0, filter = '';

  const build = () => {
    const root = document.createElement('div');
    root.id = 'photo';
    root.innerHTML = `<div class="ph-area"></div><div class="ph-pad">${PAD.map(([t, k, n]) => `<button type="button" data-k="${k}" title="${n}" aria-label="${n}">${t}</button>`).join('')}</div>
      <div class="ph-bar"><label>Zoom <input type="range" data-r="fov" min="15" max="100" step="1"></label><label>Neigung <input type="range" data-r="roll" min="-45" max="45" step="1" value="0"></label>
      <select aria-label="Farben">${Object.entries(FILTERS).map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select>
      <button type="button" class="big" data-a="save">BILD SPEICHERN</button><button type="button" data-a="close">FERTIG</button></div>
      <p class="ph-hint">Ziehen: umsehen · WASD, Q, E: fliegen · Umschalt: schneller · Mausrad: Zoom</p>`;
    const q = (s) => root.querySelector(s), area = q('.ph-area');
    const pts = new Map();
    area.addEventListener('pointerdown', (e) => { area.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); });
    area.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1], k = 0.0035 * cam.fov / 75;
      p[0] = e.clientX; p[1] = e.clientY;
      if (pts.size > 1) { fly(-dx * 0.012, dy * 0.012, 0); return; }        // zwei Finger: Kamera verschieben
      yaw += dx * k; pitch = clamp(pitch + dy * k, -1.5, 1.5);
    });
    for (const t of ['pointerup', 'pointercancel']) area.addEventListener(t, (e) => pts.delete(e.pointerId));
    area.addEventListener('wheel', (e) => { setFov(cam.fov + Math.sign(e.deltaY) * 3); }, { passive: true });
    for (const b of root.querySelectorAll('[data-k]')) {
      b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); held.add(b.dataset.k); });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => held.delete(b.dataset.k));
    }
    const fov = q('[data-r=fov]');
    fov.value = String(115 - cam.fov);                                       // nach rechts = näher heran
    fov.oninput = () => setFov(115 - fov.value);
    q('[data-r=roll]').oninput = (e) => { roll = -e.target.value * Math.PI / 180; };
    q('select').onchange = (e) => { filter = e.target.value; canvas.style.filter = filter; };
    q('[data-a=close]').onclick = close;
    const save = q('[data-a=save]');
    save.onclick = async () => {
      save.disabled = true; save.textContent = 'SPEICHERT …';
      const msg = await savePhoto(ctx, filter);
      save.textContent = msg;
      setTimeout(() => { save.disabled = false; save.textContent = 'BILD SPEICHERN'; }, 2200);
    };
    return root;
  };
  function setFov(v) {
    cam.fov = clamp(v, 15, 100); cam.updateProjectionMatrix();
    el.querySelector('[data-r=fov]').value = String(115 - cam.fov);
  }
  /** Verschieben in Blickrichtung; bleibt in der Nähe des Spielers und über dem Boden. */
  function fly(x, y, z) {
    move.set(x, 0, z).applyQuaternion(cam.quaternion); move.y += y;
    cam.position.add(move);
    const off = move.subVectors(cam.position, start);
    if (off.length() > REACH) cam.position.copy(start).add(off.setLength(REACH));
    cam.position.y = Math.max(cam.position.y, ctx.physics.heightAt(cam.position.x, cam.position.z) + 0.3);
  }
  const onKey = (e) => {
    if (e.type === 'keyup') { held.delete(e.code); return; }
    if (/^F\d/.test(e.code)) return;
    e.stopImmediatePropagation();
    if (e.code === 'Escape') { e.preventDefault(); close(); return; }
    if (KEYS[e.code] || e.code.startsWith('Shift')) { if (e.target.tagName !== 'BUTTON' || e.code !== 'Space') e.preventDefault(); held.add(e.code); }
  };
  const blur = () => held.clear();

  function open() {
    if (el) return;
    if (ctx.rts?.active) {                                                   // aus der Draufsicht: zurück zum eigenen Soldaten
      ctx.rts.close(true);
      ctx.player.eyePosition(cam.position); if (ctx.player.vehicle) cam.position.y += 3;
      cam.rotation.set(0, ctx.player.yaw, 0, 'YXZ');
    }
    const r = cam.rotation;
    before = { pos: cam.position.clone(), quat: cam.quaternion.clone(), fov: cam.fov, gun: ctx.weapons.debug.vm.hidden, hud: !document.getElementById('hud').classList.contains('hidden') };
    start.copy(cam.position); yaw = r.y; pitch = r.x; roll = 0; filter = '';
    ctx.weapons.debug.vm.setHidden(true);
    for (const b of ctx.match.actors) if (b.body?.tag) b.body.tag.visible = false;
    ctx.hud.hide();
    document.body.classList.add('photo-on');                                 // übrige Anzeigen weg (css/polish.css)
    el = build();
    document.body.append(el);
    window.addEventListener('keydown', onKey, true); window.addEventListener('keyup', onKey, true); window.addEventListener('blur', blur);
  }
  function close() {
    if (!el) return;
    el.remove(); el = null; held.clear();
    window.removeEventListener('keydown', onKey, true); window.removeEventListener('keyup', onKey, true); window.removeEventListener('blur', blur);
    canvas.style.filter = '';
    document.body.classList.remove('photo-on');
    cam.position.copy(before.pos); cam.quaternion.copy(before.quat); cam.fov = before.fov; cam.updateProjectionMatrix();
    if (before.hud) ctx.hud.show();
    ctx.weapons.debug.vm.setHidden(before.gun);
    refresh();
  }
  /** Sichtbarkeit von Wald, Gebäuden und Soldaten an die freie Kamera anpassen; die Zeit steht. */
  function refresh(dt = 1) {
    if ((farT -= dt) <= 0) { farT = 0.3; ctx.world.farView?.refresh(); ctx.world.culler?.refresh(); }
    cam.updateMatrixWorld(true);
    ctx.world.update(1e-5); ctx.destruct.refresh(); ctx.ai.refresh();
    ctx.render.followShadow(cam.position);
  }

  document.getElementById('btn-photo').addEventListener('click', open);
  return {
    open, close,
    get active() { return !!el; },
    frame(dt) {
      if (!el) return;
      move.set(0, 0, 0);
      for (const k of held) if (KEYS[k]) { move.x += KEYS[k][0]; move.y += KEYS[k][1]; move.z += KEYS[k][2]; }
      const s = SPEED * Math.min(dt, 0.1) * (held.has('ShiftLeft') || held.has('ShiftRight') ? 4 : 1);
      cam.rotation.set(pitch, yaw, roll, 'YXZ');
      if (move.lengthSq()) fly(move.x * s, move.y * s, move.z * s);
      refresh(dt);
    },
  };
}
