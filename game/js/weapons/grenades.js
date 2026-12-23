// Thrown grenades (pooled projectiles with bounce / roll physics) and the explosion itself.
import * as THREE from 'three';
import { GRENADE, MAP } from '../config.js';
import { buildGrenade } from './models.js';

const R = 0.07;          // collision radius
const GRAV = 15;
const MAX = 12;

const _next = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _n = new THREE.Vector3();
const _from = new THREE.Vector3();
const _chest = new THREE.Vector3();
const _tmp = new THREE.Vector3();
const _push = new THREE.Vector3();

export function createGrenades(ctx, fx, materials) {
  const play = (name, pos, opts) => { if (ctx.audio) ctx.audio.play(name, pos, opts); };
  const template = buildGrenade(materials);
  template.scale.setScalar(1.7);
  const pool = [];
  for (let i = 0; i < MAX; i++) {
    const mesh = template.clone();
    mesh.visible = false;
    ctx.scene.add(mesh);
    pool.push({ mesh, active: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), fuse: 0, owner: null, spin: new THREE.Vector3(1, 0, 0), bounceCd: 0 });
  }
  let next = 0;
  let depth = 0;
  const shake = { t: 0, dur: 0.6, amp: 0 };

  function throwGrenade(shooter, origin, velocity) {
    const g = pool[next]; next = (next + 1) % MAX;
    g.active = true;
    g.pos.copy(origin);
    g.vel.copy(velocity);
    g.fuse = GRENADE.fuse;
    g.owner = shooter || null;
    g.bounceCd = 0;
    g.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    g.mesh.visible = true;
    g.mesh.position.copy(g.pos);
    g.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    play('grenade_throw', shooter && shooter.isPlayer ? null : origin);
    ctx.events.emit('grenadeThrown', { shooter, origin });
  }

  function bounce(g, normal, rest, fr, snd) {
    const vn = g.vel.dot(normal);
    if (vn < 0) {
      g.vel.addScaledVector(normal, -(1 + rest) * vn);
      const vn2 = g.vel.dot(normal);
      _tmp.copy(normal).multiplyScalar(vn2);
      g.vel.sub(_tmp).multiplyScalar(fr).add(_tmp);
      if (snd && -vn > 2.2 && g.bounceCd <= 0) { play('grenade_bounce', g.pos); g.bounceCd = 0.12; }
    }
  }

  function step(g, h) {
    g.vel.y -= GRAV * h;
    _next.copy(g.pos).addScaledVector(g.vel, h);
    const len = _next.distanceTo(g.pos);
    if (len > 1e-5) {
      _dir.subVectors(_next, g.pos).divideScalar(len);
      let hit = ctx.physics.raycast(g.pos, _dir, len + R, { terrain: false, actors: false });
      // bounce off loose debris too
      if (ctx.rb && ctx.rb.raycast) {
        let rh = null;
        try { rh = ctx.rb.raycast(g.pos, _dir, hit ? Math.min(hit.distance, len + R) : len + R); } catch (e) { rh = null; }
        if (rh && rh.point) {
          if (ctx.rb.impulse && rh.body) {
            try { ctx.rb.impulse(rh.body, rh.point, new THREE.Vector3(g.vel.x * 0.4, g.vel.y * 0.4, g.vel.z * 0.4)); } catch (e) { /* ignore */ }
          }
          hit = { point: rh.point, normal: rh.normal ? new THREE.Vector3(rh.normal.x, rh.normal.y, rh.normal.z) : new THREE.Vector3(-_dir.x, -_dir.y, -_dir.z) };
        }
      }
      if (hit) {
        _n.copy(hit.normal);
        g.pos.copy(hit.point).addScaledVector(_n, R + 0.01);
        bounce(g, _n, 0.38, 0.8, true);
        return;
      }
    }
    g.pos.copy(_next);
    const lim = ctx.physics.limit + 3;
    g.pos.x = Math.max(-lim, Math.min(lim, g.pos.x));
    g.pos.z = Math.max(-lim, Math.min(lim, g.pos.z));
    let gy = ctx.physics.heightAt(g.pos.x, g.pos.z);
    const wet = gy < MAP.waterLevel;
    if (wet) gy = MAP.waterLevel - 0.05;
    if (g.pos.y - R < gy) {
      g.pos.y = gy + R;
      if (wet) {
        g.vel.multiplyScalar(Math.exp(-4 * h));
        if (g.vel.y < 0) g.vel.y *= -0.1;
      } else {
        ctx.physics.normalAt(g.pos.x, g.pos.z, _n);
        bounce(g, _n, 0.32, 0.72, true);
      }
    }
    if (g.pos.y - R - gy < 0.04) {   // resting on the ground: roll friction
      const f = Math.exp(-(wet ? 5 : 2.0) * h);
      g.vel.x *= f; g.vel.z *= f;
      if (g.vel.lengthSq() < 0.04) g.vel.set(0, 0, 0);
    }
  }

  function update(dt) {
    for (const g of pool) {
      if (!g.active) continue;
      g.fuse -= dt;
      g.bounceCd -= dt;
      const n = Math.max(1, Math.ceil(dt / 0.02));
      const h = dt / n;
      for (let i = 0; i < n; i++) step(g, h);
      g.mesh.position.copy(g.pos);
      const sp = g.vel.length();
      if (sp > 0.1) g.mesh.rotateOnWorldAxis(g.spin, Math.min(sp, 12) * dt * 1.4);
      if (g.fuse <= 0) {
        g.active = false;
        g.mesh.visible = false;
        explode(g.pos, GRENADE.radius, GRENADE.damage, g.owner);
      }
    }
  }

  /** opts: { structure (damage to props), crater (depth, 0 = none), impulse (rigid bodies), shake (multiplier) } */
  function explode(position, radius = GRENADE.radius, damage = GRENADE.damage, owner = null, opts = null) {
    if (depth > 6) return;
    depth++;
    try {
      const px = position.x, py = position.y, pz = position.z;
      const water = ctx.physics.heightAt(px, pz) < MAP.waterLevel && py < MAP.waterLevel + 0.6;
      fx.explosion(_tmp.set(px, py, pz), radius, water);
      play('explosion', _tmp);

      // actor damage with linear falloff, blocked by cover
      _from.set(px, py + 0.35, pz);
      for (const a of ctx.match.actors) {
        if (!a.alive) continue;
        _chest.set(a.position.x, a.position.y + a.height * 0.55, a.position.z);
        const d = _chest.distanceTo(_from);
        if (d > radius) continue;
        let seen = d < 0.6 || ctx.physics.lineOfSight(_from, _chest);
        if (!seen) { _tmp.set(a.position.x, a.position.y + a.height * 0.9, a.position.z); seen = ctx.physics.lineOfSight(_from, _tmp); }
        if (!seen) { _tmp.set(a.position.x, a.position.y + 0.25, a.position.z); seen = ctx.physics.lineOfSight(_from, _tmp); }
        if (!seen) continue;
        const f = 1 - d / radius;
        _push.subVectors(_chest, _from);
        if (_push.lengthSq() < 1e-4) _push.set(0, 1, 0);
        _push.normalize();
        const dmg = damage * f;
        if (dmg >= 1) ctx.match.applyDamage(a, dmg, owner, { weapon: (opts && opts.weapon) || 'grenade', explosive: true, dir: _push.clone() });
        if (a.alive && a.velocity) {
          a.velocity.x += _push.x * 7 * f; a.velocity.z += _push.z * 7 * f;
          a.velocity.y += (2 + Math.max(0, _push.y) * 4) * f;
          if (a.velocity.y > 0.5) a.onGround = false;
        }
      }

      const structure = opts && opts.structure != null ? opts.structure : damage * (GRENADE.structureDamage / GRENADE.damage);
      if (ctx.destruct) ctx.destruct.explode(new THREE.Vector3(px, py, pz), radius, structure, owner);

      // crater: only for blasts on the ground (not on top of a prop / roof) and not in water
      const gy0 = ctx.physics.heightAt(px, pz);
      // rigid debris: push from a point below the blast so loose pieces are thrown up and rain down
      if (ctx.rb && ctx.rb.explosion) {
        const lift = opts && opts.lift != null ? opts.lift : 0.8;
        ctx.rb.explosion(new THREE.Vector3(px, Math.min(py, gy0 + 0.3) - lift, pz), radius + lift, opts && opts.impulse != null ? opts.impulse : damage * 0.5);
      }
      const depth = opts && opts.crater != null ? opts.crater : 0.6;
      if (depth > 0 && !water && gy0 > MAP.waterLevel && py - gy0 <= 1.0 && ctx.physics.deformTerrain) {
        const b = ctx.physics.deformTerrain(px, pz, radius * 0.45, depth);
        if (b) {
          ctx.events.emit('terrainChanged', { x: px, z: pz, radius: radius * 0.45, minX: b.minX, minZ: b.minZ, maxX: b.maxX, maxZ: b.maxZ });
          ctx.events.emit('navChanged', { minX: b.minX, minZ: b.minZ, maxX: b.maxX, maxZ: b.maxZ });
        }
      }
      ctx.events.emit('explosion', { position: new THREE.Vector3(px, py, pz), radius, owner, structure, weapon: opts && opts.weapon });

      // camera shake for the player
      const pl = ctx.player;
      if (pl) {
        const d = Math.hypot(pl.position.x - px, pl.position.y + 1 - py, pl.position.z - pz);
        const reach = 35 * Math.max(1, radius / 7.5);
        if (d < reach) {
          const amp = (1 - d / reach) * Math.min(1.6, radius / 7.5) * (opts && opts.shake ? opts.shake : 1);
          if (amp > shake.amp * (1 - shake.t / shake.dur)) { shake.amp = amp; shake.t = 0; shake.dur = 0.5 + amp * 0.5; }
        }
      }
    } finally { depth--; }
  }

  // a hit on the player jerks the view away from the shooter for a moment (camera only, the aim point stays)
  const punch = { x: 0, z: 0 };
  ctx.events.on('damage', ({ target, attacker, amount }) => {
    if (!target || !target.isPlayer || target.vehicle || !(amount > 2)) return;   // Feuer schadet in kleinen Schritten je Bild: kein Ruck
    const k = Math.min(1, 0.25 + amount / 50), a = attacker && attacker !== target && attacker.position;
    let side = Math.random() < 0.5 ? -1 : 1, front = 1;
    if (a) {
      const dx = a.x - target.position.x, dz = a.z - target.position.z, l = Math.hypot(dx, dz) || 1, y = ctx.camera.rotation.y;
      side = (dx * Math.cos(y) - dz * Math.sin(y)) / l; front = (-dx * Math.sin(y) - dz * Math.cos(y)) / l;
    }
    punch.z = Math.max(-0.09, Math.min(0.09, punch.z + side * 0.06 * k)); punch.x = Math.max(-0.05, Math.min(0.05, punch.x + front * 0.035 * k));
  });

  /** Adds a decaying shake offset to the camera. Call after the player set the camera. */
  function applyShake(dt, cam) {
    if (punch.x || punch.z) {
      cam.rotation.x += punch.x; cam.rotation.z += punch.z;
      const f = Math.exp(-dt * 11); punch.x *= f; punch.z *= f;
      if (Math.abs(punch.x) + Math.abs(punch.z) < 0.0005) punch.x = punch.z = 0;
    }
    if (shake.t >= shake.dur) return;
    shake.t += dt;
    const u = 1 - Math.min(1, shake.t / shake.dur);
    const a = shake.amp * u * u;
    const t = shake.t * 38;
    cam.position.x += Math.sin(t * 1.3) * 0.05 * a;
    cam.position.y += Math.sin(t * 1.7 + 1) * 0.05 * a;
    cam.rotation.x += Math.sin(t * 1.1 + 2) * 0.025 * a;
    cam.rotation.z += Math.sin(t * 0.9) * 0.03 * a;
  }

  /** Immediate camera shake (e.g. rocket launch). */
  function kick(amp) { if (amp > shake.amp * (1 - shake.t / shake.dur)) { shake.amp = amp; shake.t = 0; shake.dur = 0.45 + amp * 0.3; } }

  return { throwGrenade, explode, update, applyShake, kick, pool };
}
