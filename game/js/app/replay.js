// Höhepunkte nach der Runde: spielt die Ausschnitte aus gameplay/highlights.js mit den vorhandenen Figuren und Effekten noch einmal ab.
//   main.js: ctx.replay = createReplay(ctx); solange `active`, läuft statt der Anzeige ctx.replay.frame(dt). Die Karte steht dabei im Endzustand der Runde.
import * as THREE from 'three';
import { WEAPONS } from '../config.js';
import { CAM, ACT, VEH, GUNS } from '../gameplay/highlights.js';

const SLOW = 0.35, SLOW_T = 0.45;                 // Zeitlupe um den letzten Abschuss
const _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _p = new THREE.Vector3(), _d = new THREE.Vector3();

export function createReplay(ctx) {
  const R = { active: false, index: 0, time: 0 };
  const H = ctx.gameplay.highlights, cam = ctx.camera;
  let clips = [], clip = null, f = 0, ev = 0, farT = 0, el = null, hidden = [];
  const vm = () => ctx.weapons.debug.vm;
  const lerp = (a, b, k) => a + (b - a) * k;

  function load(i) {
    R.index = i; clip = clips[i]; f = 0; ev = 0; R.time = clip.t0;
    el.querySelector('b').textContent = clip.label;
    el.querySelector('small').textContent = `HÖHEPUNKT ${i + 1} VON ${clips.length}`;
    const o = 1 + CAM;
    H.actors.forEach((a, n) => {
      ctx.ai.S.ragdolls?.stop(a); a.body.reset(); a.vehicle = null;
      const flags = clip.data[o + n * ACT + 6];
      a.alive = !!(flags & 1); a.body.root.visible = a.alive && !(flags & 16);
      a.body.setWeapon(a.weapon = GUNS[flags >> 5] || 'rifle');
    });
  }

  function actor(a, A, B, k, dt) {
    const D = clip.data, flags = D[(k < 1 ? A : B) + 6], on = !!(flags & 1), jump = Math.abs(D[A] - D[B]) + Math.abs(D[A + 2] - D[B + 2]) > 3, u = jump ? 0 : k;
    if (!on && a.alive) {                                             // fällt jetzt um
      const e = clip.log.find((x) => x.k === 'kill' && H.actors[x.i] === a && Math.abs(x.t - R.time) < 0.3), info = e ? { dir: e.d, weapon: e.w, headshot: e.hs } : {};
      a.alive = false; a.body.root.visible = true;                    // auch wer eben noch im Fahrzeug saß
      if (!ctx.ai.S.ragdolls?.start(a, info)) a.body.die(info.dir?.x || 0, info.dir?.z || 0, a.yaw);
    } else if (on && !a.alive) { ctx.ai.S.ragdolls?.stop(a); a.body.reset(); a.alive = true; }
    if (on) {
      const yaw = D[B + 3] - D[A + 3], s = 30;
      a.position.set(lerp(D[A], D[B], u), lerp(D[A + 1], D[B + 1], u), lerp(D[A + 2], D[B + 2], u));
      if (jump) a.velocity.set(0, 0, 0); else a.velocity.set((D[B] - D[A]) * s, (D[B + 1] - D[A + 1]) * s, (D[B + 2] - D[A + 2]) * s);
      a.yaw = D[A + 3] + Math.atan2(Math.sin(yaw), Math.cos(yaw)) * u; a.pitch = lerp(D[A + 4], D[B + 4], u); a.height = lerp(D[A + 5], D[B + 5], u);
      a.crouching = a.height < 1.5; a.onGround = !!(flags & 2); a.aimRaised = flags & 4 ? 1 : 0.3; a.sprinting = !!(flags & 8);
      a.body.root.visible = !(flags & 16);
      const w = GUNS[flags >> 5];
      if (w && w !== a.weapon) a.body.setWeapon(a.weapon = w);
    }
    if (a.body.root.visible) a.body.update(dt, a, cam.position);
    if (a.body.tag) a.body.tag.visible = false;
  }

  function shot(e) {
    const w = WEAPONS[e.w], fx = ctx.weapons.fx, mine = e.i < 0;
    if (mine) { vm().shot(); fx.muzzleLight(_p.copy(e.o).addScaledVector(e.d, 1.1)); } else { H.actors[e.i]?.body.kick?.(0.7); fx.worldFlash(e.o, 0.6 * (w?.flashMul || 1)); }
    if (w && !w.projectile && !w.noTracer) {
      const hit = ctx.physics.raycast(e.o, e.d, Math.min(w.range || 100, 220), { actors: false }), from = mine ? vm().muzzleWorld(_p) : e.o;
      let len = hit ? hit.distance : 200;
      if (!mine) {                                                    // Schuss auf dich: endet vor der Kamera statt quer durchs Bild
        const t = _d.subVectors(cam.position, e.o).dot(e.d);
        if (t > 0 && t < len && _d.addScaledVector(e.d, -t).lengthSq() < 1) len = Math.max(0.5, t - 0.8);
      }
      fx.tracer(from, _d.copy(e.o).addScaledVector(e.d, len), 420, mine ? 0.012 : 0.018);
      if (hit && len === hit.distance) fx.impact(hit.collider?.data?.material || hit.collider?.material || 'dirt', hit.point, hit.normal, 0.085, false);
    }
    if (w) ctx.audio?.play(w.sound || e.w, mine ? null : e.o, w.soundVol ? { volume: w.soundVol } : undefined);
  }

  R.frame = (real) => {
    const D = clip.data, S = H.size, slow = Math.abs(R.time - clip.last) < SLOW_T ? SLOW : 1, dt = Math.min(0.05, real) * slow;
    R.time += dt; ctx.time += dt; ctx.ai.S.time = ctx.time;
    while (f < clip.n - 2 && D[(f + 1) * S] <= R.time) f++;
    const A = f * S, B = A + S, k = Math.max(0, Math.min(1, (R.time - D[A]) / Math.max(1e-3, D[B] - D[A])));
    // Kamera und eigene Waffe
    _p.set(D[A + 1], D[A + 2], D[A + 3]); _d.set(D[B + 1], D[B + 2], D[B + 3]);
    cam.position.copy(_p.distanceToSquared(_d) > 9 ? _p : _p.lerp(_d, k));
    cam.quaternion.copy(_q0.fromArray(D, A + 4).slerp(_q1.fromArray(D, B + 4), k));
    const fov = lerp(D[A + 8], D[B + 8], k);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld(true);
    const id = GUNS[D[A + 10]];
    if (id && vm().id !== id) vm().setWeapon(id);
    vm().setHidden(!!D[A + 12]);
    vm().update(dt, { aimT: lerp(D[A + 9], D[B + 9], k), reloadP: D[A + 11], reloadEmpty: false, sprintT: D[A + 15], lower: D[A + 16], bobT: lerp(D[A + 13], D[B + 13], k), bobAmt: D[A + 14],
      inspectP: -1, swPhase: 0, strafe: 0, throwP: -1, meleeP: -1, lookX: 0, lookY: 0, onGround: true, vy: 0, landKick: 0, grab: 0, exert: 0, reviving: false, useP: -1, loaded: true, aspect: cam.aspect, fov });
    // Kämpfer und Fahrzeuge
    const a0 = 1 + CAM, v0 = a0 + H.actors.length * ACT;
    H.actors.forEach((a, n) => actor(a, A + a0 + n * ACT, B + a0 + n * ACT, k, dt));
    clip.slots.forEach((v, n) => {
      const x = A + v0 + n * VEH, y = B + v0 + n * VEH, root = v?.model?.root;
      if (!root || Number.isNaN(D[x])) return;
      root.position.set(D[x], D[x + 1], D[x + 2]); root.quaternion.fromArray(D, x + 3);
      if (!Number.isNaN(D[y])) { root.position.lerp(_d.set(D[y], D[y + 1], D[y + 2]), k); root.quaternion.slerp(_q1.fromArray(D, y + 3), k); }
    });
    for (; ev < clip.log.length && clip.log[ev].t <= R.time; ev++) {
      const e = clip.log[ev];
      if (e.k === 'shot') shot(e);
      else if (e.k === 'boom') { ctx.weapons.fx.explosion(e.p, e.r, false); ctx.audio?.play('explosion', e.p); }
    }
    ctx.rb.update(dt); ctx.ai.S.ragdolls?.update(dt); ctx.weapons.fx.update(dt); ctx.world.update(dt); ctx.audio?.update(dt);
    if ((farT -= dt) <= 0) { farT = 0.3; ctx.world.farView?.refresh(); ctx.world.culler?.refresh(); }
    ctx.destruct.refresh(); ctx.ai.refresh();
    ctx.render.followShadow(cam.position);
    if (R.time >= Math.max(clip.t1 - 0.04, clip.last + 1.2)) next();   // letzter Abschuss der Runde: noch umfallen lassen
  };

  const next = () => { if (R.index + 1 < clips.length) load(R.index + 1); else R.close(); };
  const onKey = (e) => { if (/^F\d/.test(e.code)) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.type === 'keydown' && !e.repeat) { if (e.code === 'Escape') R.close(); else next(); } };

  /** Anzahl der Ausschnitte (im Netzspiel 0: dort führen andere Geräte die Figuren). */
  R.count = () => (ctx.net?.room ? 0 : H.clips.length);
  R.open = () => {
    if (R.active || !R.count()) return;
    clips = [...H.clips].reverse();                                    // der beste zum Schluss
    R.active = true;
    ctx.hud.hide(); document.body.classList.add('photo-on');
    document.getElementById('end').classList.add('hidden');
    el = document.createElement('div'); el.id = 'replay';
    el.innerHTML = '<div class="rp-cap"><small></small><b></b></div><p>Tippen oder Taste: weiter · Esc: beenden</p><button type="button">BEENDEN</button>';
    el.addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') R.close(); else next(); });
    document.body.append(el);
    addEventListener('keydown', onKey, true); addEventListener('keyup', onKey, true);
    hidden = clips.flatMap((c) => c.slots).filter((v) => v?.model && !v.model.root.parent); for (const v of hidden) ctx.scene.add(v.model.root);   // inzwischen entfernte Fahrzeuge
    load(0);
  };
  R.close = () => {
    if (!R.active) return;
    R.active = false; el.remove(); el = null;
    removeEventListener('keydown', onKey, true); removeEventListener('keyup', onKey, true);
    for (const v of hidden) ctx.scene.remove(v.model.root);
    vm().setHidden(true); document.body.classList.remove('photo-on');
    document.getElementById('end').classList.remove('hidden');
  };
  return R;
}
