// Earned artillery strike: 5 kills without dying = 1 strike (player); bots on hard/elite may call rare ones.
// Aim mode (pulsing red ring on the ground) -> confirm -> warning whistle -> 8-10 shells over ~4 s.
import * as THREE from 'three';

const NEED = 5, RANGE = 150, ZONE = 12, DELAY = 2.5, SPREAD = 4.0, FALL = 1.1, BOT_STREAK = 6, BOT_COOLDOWN = 90;
const _fwd = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();

export function createArtillery(ctx, fx, explode, play) {
  let streak = 0, stored = false, aiming = false, hintT = 0, warnT = 0;
  const strikes = [];
  const fires = [];
  const botStreak = new Map();
  const botNext = { A: 0, B: 0 };
  const target = new THREE.Vector3();

  // ---- aim reticle: pulsing red rings (zone + centre cross), additive so it reads on any ground
  const mk = (a, b, op) => new THREE.Mesh(new THREE.RingGeometry(a, b, 64).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: op, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false }));
  const reticle = new THREE.Group();
  const ringOuter = mk(ZONE - 0.35, ZONE, 0.85), ringMid = mk(ZONE * 0.55 - 0.2, ZONE * 0.55, 0.45), ringIn = mk(0.5, 0.9, 0.95);
  const cross = new THREE.Mesh(new THREE.PlaneGeometry(ZONE * 2, 0.25).rotateX(-Math.PI / 2), ringIn.material);
  const cross2 = cross.clone(); cross2.rotation.y = Math.PI / 2;
  reticle.add(ringOuter, ringMid, ringIn, cross, cross2);
  for (const o of reticle.children) { o.renderOrder = 20; o.frustumCulled = false; }
  reticle.visible = false;
  ctx.scene.add(reticle);

  // ---- small German hint line (own DOM, pointer-events none)
  let hint = null;
  try {
    hint = document.createElement('div');
    hint.style.cssText = 'position:fixed;left:50%;bottom:22%;transform:translateX(-50%);z-index:9;pointer-events:none;font:700 15px system-ui,sans-serif;letter-spacing:.08em;color:#ff5a4a;text-shadow:0 0 6px #000,0 0 2px #000;display:none;text-align:center;white-space:nowrap';
    document.body.appendChild(hint);
  } catch (e) { hint = null; }
  let hintText = '';
  function setHint(t) { if (!hint || t === hintText) return; hintText = t; hint.textContent = t; hint.style.display = t ? 'block' : 'none'; }

  // ---- kill streaks
  ctx.events.on('kill', ({ killer, victim }) => {
    const pl = ctx.player;
    if (victim === pl) { streak = 0; aiming = false; }
    else if (victim) botStreak.set(victim.id, 0);
    if (!killer || killer === victim) return;
    if (killer === pl) {
      streak++;
      if (streak % NEED === 0 && !stored) { stored = true; play('kill'); }
    } else {
      const n = (botStreak.get(killer.id) || 0) + 1;
      botStreak.set(killer.id, n);
      if (n === BOT_STREAK) botCall(killer);
    }
  });
  ctx.events.on('spawn', ({ actor }) => { if (actor === ctx.player) aiming = false; });

  // ---- calling it in
  function call(caller, pos) {
    const s = { caller, center: pos.clone(), age: 0, shells: [] };
    const n = 8 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 12;
      const land = DELAY + (i + Math.random() * 0.8) * (SPREAD / n);
      const x = pos.x + Math.cos(a) * r, z = pos.z + Math.sin(a) * r;
      s.shells.push({ land, x, z, vis: false, done: false });
    }
    strikes.push(s);
    ctx.events.emit('artilleryIncoming', { team: caller.team, position: pos.clone(), radius: ZONE + 2 });
    play('artillery_whistle', pos);
    const pl = ctx.player;
    if (pl && pl.alive && caller.team !== pl.team && Math.hypot(pl.position.x - pos.x, pl.position.z - pos.z) < ZONE + 14) warnT = 4;
  }

  function botCall(bot) {
    const diff = ctx.settings.difficulty;
    if ((diff !== 'hard' && diff !== 'elite') || ctx.time < botNext[bot.team] || Math.random() > 0.6) return;
    const enemies = ctx.match.actors.filter((a) => a.alive && a.team !== bot.team);
    const mates = ctx.match.actors.filter((a) => a.alive && a.team === bot.team);
    let best = null, bestN = 1;
    for (const e of enemies) {
      if (Math.hypot(e.position.x - bot.position.x, e.position.z - bot.position.z) > RANGE) continue;
      let n = 0, cx = 0, cz = 0;
      for (const o of enemies) if (Math.hypot(o.position.x - e.position.x, o.position.z - e.position.z) < 9) { n++; cx += o.position.x; cz += o.position.z; }
      if (n < 2 || n <= bestN) continue;
      cx /= n; cz /= n;
      if (mates.some((m) => Math.hypot(m.position.x - cx, m.position.z - cz) < 15)) continue;      // never on own team
      best = [cx, cz]; bestN = n;
    }
    if (!best) return;
    botNext[bot.team] = ctx.time + BOT_COOLDOWN;
    call(bot, _a.set(best[0], ctx.physics.heightAt(best[0], best[1]), best[1]));
  }

  function aimPoint(pl) {
    const cam = ctx.camera;
    _fwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
    const hit = ctx.physics.raycast(cam.position, _fwd, RANGE, { actors: false });
    if (hit) target.copy(hit.point);
    else {
      target.copy(cam.position).addScaledVector(_fwd, RANGE);
      target.y = ctx.physics.heightAt(target.x, target.z);
    }
    void pl;
  }

  function land(s, sh) {
    sh.done = true;
    const y = ctx.physics.heightAt(sh.x, sh.z);
    _b.set(sh.x, y + 0.3, sh.z);
    explode(_b, 7, 170, s.caller, { structure: 800, crater: 0.9, impulse: 120, lift: 1.6, shake: 1.4, weapon: 'artillery' });
    play('artillery_boom', _b);
    fires.push({ x: sh.x, y, z: sh.z, t: 3 + Math.random() * 2 });
  }

  return {
    get aiming() { return aiming; },
    info() { return { ready: stored, progress: stored ? 1 : (streak % NEED) / NEED, aiming }; },

    /** Called every frame with the player + input; returns true if the fire button was used to confirm. */
    handleInput(pl, inp) {
      if (!pl.alive || pl.vehicle || ctx.match.over) { aiming = false; return false; }
      if (inp.special) {
        if (!aiming) { if (stored) { aiming = true; play('switch'); } else play('empty'); }
        else { aiming = false; stored = false; call(pl, target); return false; }
      }
      if (aiming && (inp.nextWeapon || inp.grenade)) aiming = false;       // other action cancels
      if (aiming && inp.fire && !this._firePrev) { this._firePrev = true; aiming = false; stored = false; call(pl, target); return true; }
      this._firePrev = inp.fire;
      return aiming;
    },

    update(dt) {
      const pl = ctx.player;
      if (aiming && pl && (!pl.alive || pl.vehicle)) aiming = false;
      // aim reticle
      if (aiming && pl) {
        aimPoint(pl);
        reticle.visible = true;
        reticle.position.set(target.x, target.y + 0.2, target.z);
        const k = 1 + 0.06 * Math.sin(ctx.time * 9);
        reticle.scale.set(k, 1, k);
        ringIn.material.opacity = 0.55 + 0.4 * Math.sin(ctx.time * 9);
        ringMid.rotation.y += dt * 0.8;
        setHint(ctx.isTouch ? 'ARTILLERIE: Ziel anvisieren, Knopf nochmal = Feuer' : 'ARTILLERIE: Ziel anvisieren – B / Feuer = bestätigen');
      } else {
        reticle.visible = false;
        if (warnT > 0) { warnT -= dt; setHint('ARTILLERIE-ANGRIFF! DECKUNG!'); }
        else setHint('');
      }
      // strikes
      for (let i = strikes.length - 1; i >= 0; i--) {
        const s = strikes[i];
        s.age += dt;
        let open = 0;
        for (const sh of s.shells) {
          if (sh.done) continue;
          open++;
          if (!sh.vis && s.age >= sh.land - FALL) {
            sh.vis = true;
            const y = ctx.physics.heightAt(sh.x, sh.z);
            _a.set(sh.x - 22, y + 130, sh.z - 14);
            _b.set(sh.x, y, sh.z);
            fx.tracer(_a, _b, _a.distanceTo(_b) / FALL, 0.32);
            play('artillery_whistle', _b);
          }
          if (s.age >= sh.land) land(s, sh);
        }
        if (!open) strikes.splice(i, 1);
      }
      // lingering fires
      for (let i = fires.length - 1; i >= 0; i--) {
        const f = fires[i];
        f.t -= dt;
        if (f.t <= 0) { fires.splice(i, 1); continue; }
        if (Math.random() < 0.5) { _a.set(f.x + (Math.random() - 0.5) * 3, f.y + 0.2, f.z + (Math.random() - 0.5) * 3); fx.flame(_a, 0.9); }
        if (Math.random() < 0.3) { _a.set(f.x, f.y + 0.8, f.z); fx.smoke(_a, 1.3, 3.5); }
      }
    },
    _strikes: strikes,
  };
}
