// RTS-Draufsicht (Bauplan 19 E12): frei schwenk-, dreh- und zoombare Schrägkamera von oben. Zustand = Brennpunkt am Boden (x, z),
// Abstand `dist`, Blickwinkel `tilt` (Neigung nach unten) und `yaw`; alles wird weich nachgezogen. `place()` schreibt ctx.camera,
// `ground(px, py)` liefert den Geländepunkt unter einem Bildschirmpunkt, `project()` bringt Weltpunkte auf den Bildschirm.
import * as THREE from 'three';
import { MAP } from '../../config.js';

export const RTS_CAM = { fov: 48, dist: [26, 560], tilt: [0.62, 1.34], start: 150, startTilt: 1.0, panSpeed: 0.85, ease: 12 };

const _ray = new THREE.Raycaster(), _n = new THREE.Vector2(), _v = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createRtsCamera(ctx) {
  const cam = ctx.camera;
  const T = { x: 0, z: 0, dist: RTS_CAM.start, yaw: 0, tilt: RTS_CAM.startTilt };   // Ziel (Eingabe)
  const C = { x: 0, y: 0, z: 0, dist: RTS_CAM.start, yaw: 0, tilt: RTS_CAM.startTilt };   // gezeigt (weich)
  let saved = null;
  /** Größter Abstand je Grafikstufe (Budget 19.4: Zeichenaufrufe der Stufe nicht überschreiten). */
  const maxD = () => [210, 300, 400, RTS_CAM.dist[1]][Math.min(3, ctx.quality.lvl | 0)];
  const lim = () => Math.max(40, MAP.size / 2 - MAP.border);
  const keepIn = () => { const L = lim(); T.x = clamp(T.x, -L, L); T.z = clamp(T.z, -L, L); };
  const flat = (yaw, out) => out.set(-Math.sin(yaw), 0, -Math.cos(yaw));
  const view = () => { const r = ctx.renderer.domElement; return { w: r.clientWidth || window.innerWidth, h: r.clientHeight || window.innerHeight }; };

  const api = {
    T, C,
    get focus() { return C; },
    /** Sofort auf einen Punkt (Eintritt in die Draufsicht): Blickrichtung wie im Ego-Bild. */
    reset(x, z, yaw) {
      T.x = C.x = x; T.z = C.z = z; T.yaw = C.yaw = yaw || 0; T.dist = C.dist = RTS_CAM.start; T.tilt = C.tilt = RTS_CAM.startTilt;
      C.y = ctx.physics.heightAt(x, z); keepIn();
    },
    jump(x, z) { T.x = x; T.z = z; keepIn(); },
    /** Verschieben in Bildschirmrichtung: right / forward in Metern. */
    pan(right, forward) {
      const s = Math.cos(T.yaw), c = Math.sin(T.yaw);
      T.x += s * right - c * forward; T.z += -c * right - s * forward; keepIn();
    },
    panScreen(dxPx, dyPx) { const k = (T.dist * 1.15) / Math.max(300, view().h); api.pan(-dxPx * k, dyPx * k / Math.max(0.5, Math.sin(T.tilt))); },
    zoom(f) { T.dist = clamp(T.dist * f, RTS_CAM.dist[0], maxD()); },
    rotate(d) { T.yaw += d; },
    tilt(d) { T.tilt = clamp(T.tilt + d, RTS_CAM.tilt[0], RTS_CAM.tilt[1]); },
    /** Tastatur: keys = { pan:[right, forward] (-1..1), rot, zoom (+1 weg, -1 hin), tilt, fast }. */
    update(dt, k) {
      if (k) {
        const sp = RTS_CAM.panSpeed * T.dist * (k.fast ? 2.6 : 1) * dt;
        if (k.pan[0] || k.pan[1]) api.pan(k.pan[0] * sp, k.pan[1] * sp);
        if (k.rot) T.yaw += k.rot * 1.4 * dt;
        if (k.zoom) api.zoom(Math.exp(k.zoom * 1.1 * dt));
        if (k.tilt) api.tilt(k.tilt * 0.9 * dt);
      }
      T.dist = Math.min(T.dist, maxD());
      const e = 1 - Math.exp(-RTS_CAM.ease * dt);
      C.x += (T.x - C.x) * e; C.z += (T.z - C.z) * e; C.dist += (T.dist - C.dist) * e; C.tilt += (T.tilt - C.tilt) * e;
      let dy = T.yaw - C.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); C.yaw += dy * e; T.yaw = C.yaw + Math.atan2(Math.sin(T.yaw - C.yaw), Math.cos(T.yaw - C.yaw));
      C.y += (ctx.physics.heightAt(C.x, C.z) - C.y) * Math.min(1, dt * 6);
    },
    /** ctx.camera setzen (vor dem Zeichnen und nach player.update, damit die KI-Stufen die Kamera sehen). */
    place() {
      if (!saved) saved = { fov: cam.fov, near: cam.near, far: cam.far };
      const cp = Math.cos(C.tilt), sp = Math.sin(C.tilt);
      let py = C.y + sp * C.dist;
      const px = C.x + Math.sin(C.yaw) * cp * C.dist, pz = C.z + Math.cos(C.yaw) * cp * C.dist;
      py = Math.max(py, ctx.physics.heightAt(px, pz) + 6);
      cam.position.set(px, py, pz);
      cam.rotation.set(-C.tilt, C.yaw, 0, 'YXZ');
      const near = Math.max(1.5, C.dist * 0.04), far = Math.max(ctx.quality.viewDist || 200, C.dist * 7 + 300);
      if (cam.fov !== RTS_CAM.fov || Math.abs(cam.near - near) > 0.4 || Math.abs(cam.far - far) > 20) {
        cam.fov = RTS_CAM.fov; cam.near = near; cam.far = far; cam.updateProjectionMatrix();
      }
      cam.updateMatrixWorld(true);
    },
    /** Ego-Werte zurück (Austritt). */
    restore() {
      if (!saved) return;
      cam.fov = saved.fov; cam.near = saved.near; cam.far = saved.far; cam.updateProjectionMatrix(); saved = null;
    },
    /** Geländepunkt {x, y, z} unter dem Bildschirmpunkt (Client-Pixel) oder null (Himmel). */
    ground(px, py) {
      const v = view(), r = ctx.renderer.domElement.getBoundingClientRect();
      _n.set(((px - r.left) / v.w) * 2 - 1, -((py - r.top) / v.h) * 2 + 1);
      _ray.setFromCamera(_n, cam);
      _o.copy(_ray.ray.origin); _d.copy(_ray.ray.direction);
      if (_d.y > -0.02) return null;
      const H = (t) => ctx.physics.heightAt(_o.x + _d.x * t, _o.z + _d.z * t), maxT = C.dist * 9;
      let t0 = 0, t1 = -1, step = Math.max(4, C.dist * 0.06);
      for (let t = step; t <= maxT; t += step) { if (_o.y + _d.y * t <= H(t)) { t1 = t; break; } t0 = t; }
      if (t1 < 0) return null;
      for (let i = 0; i < 14; i++) { const m = (t0 + t1) / 2; if (_o.y + _d.y * m <= H(m)) t1 = m; else t0 = m; }
      const x = _o.x + _d.x * t1, z = _o.z + _d.z * t1;
      return { x, y: ctx.physics.heightAt(x, z), z };
    },
    /** Weltpunkt -> Bildschirm (Client-Pixel) in `out` {x, y, on}; on = vor der Kamera und im Bild (mit Rand `m`). */
    project(x, y, z, out, m = 24) {
      _v.set(x, y, z).project(cam);
      const v = view();
      out.x = (_v.x * 0.5 + 0.5) * v.w; out.y = (-_v.y * 0.5 + 0.5) * v.h;
      out.on = _v.z > -1 && _v.z < 1 && out.x > -m && out.x < v.w + m && out.y > -m && out.y < v.h + m;
      return out;
    },
    /** Meter je Bildschirmpixel am Boden unter dem Brennpunkt (für Symbolgrößen). */
    metersPerPx() { return (2 * C.dist * Math.tan((RTS_CAM.fov * Math.PI) / 360)) / Math.max(300, view().h); },
    forward(out) { return flat(C.yaw, out); },
  };
  return api;
}
