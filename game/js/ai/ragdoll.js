// Physical ragdolls for dead bots (cannon-es via ctx.rb). 9 box bodies joined by cone-twist constraints; the
// bot's bone pivots are driven from the bodies every frame. After ~4 s (or when asleep) the pose is frozen and the
// bodies are removed. Falls back to the canned death animation when ctx.rb.world is not available.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { GROUP } from '../rb/groups.js';

const CAP = { low: 4, medium: 8, high: 12 };
const FREEZE_AFTER = 4.2;
const ONE = new THREE.Vector3(1, 1, 1);

// name, centre (feet-relative, bot-local), half extents, mass, extra box shapes
const PARTS = {
  pelvis: { c: [0, 0.94, 0], h: [0.17, 0.1, 0.11], m: 9 },
  chest: { c: [0, 1.3, 0], h: [0.2, 0.22, 0.12], m: 14, extra: [{ o: [0, 0.35, 0], h: [0.1, 0.11, 0.1] }] },
  uarmL: { c: [-0.255, 1.35, 0], h: [0.05, 0.14, 0.05], m: 2 }, uarmR: { c: [0.255, 1.35, 0], h: [0.05, 0.14, 0.05], m: 2 },
  farmL: { c: [-0.255, 1.07, 0], h: [0.045, 0.14, 0.05], m: 1.5 }, farmR: { c: [0.255, 1.07, 0], h: [0.045, 0.14, 0.05], m: 1.5 },
  thighL: { c: [-0.1, 0.71, 0], h: [0.09, 0.23, 0.09], m: 6 }, thighR: { c: [0.1, 0.71, 0], h: [0.09, 0.23, 0.09], m: 6 },
  shinL: { c: [-0.1, 0.28, 0], h: [0.07, 0.2, 0.09], m: 4 }, shinR: { c: [0.1, 0.28, 0], h: [0.07, 0.2, 0.09], m: 4 },
};

// joints: [partA, partB, joint (feet-relative), axis, cone angle, twist]
const DOWN = [0, -1, 0], UP = [0, 1, 0];
const JOINTS = [
  ['pelvis', 'chest', [0, 1.06, 0], UP, 0.45, 0.35],
  ['chest', 'uarmL', [-0.255, 1.49, 0], DOWN, 1.5, 0.7], ['chest', 'uarmR', [0.255, 1.49, 0], DOWN, 1.5, 0.7],
  ['uarmL', 'farmL', [-0.255, 1.21, 0], DOWN, 0.9, 0.2], ['uarmR', 'farmR', [0.255, 1.21, 0], DOWN, 0.9, 0.2],
  ['pelvis', 'thighL', [-0.1, 0.94, 0], DOWN, 0.95, 0.4], ['pelvis', 'thighR', [0.1, 0.94, 0], DOWN, 0.95, 0.4],
  ['thighL', 'shinL', [-0.1, 0.48, 0], DOWN, 0.75, 0.15], ['thighR', 'shinR', [0.1, 0.48, 0], DOWN, 0.75, 0.15],
];

// bone <- body; off = bone origin relative to the body centre (body-local)
function boneMap(b) {
  return [
    [b.hips, 'pelvis', [0, 0, 0]], [b.spine, 'chest', [0, -0.26, 0]],
    [b.shoulder[0], 'uarmL', [0, 0.14, 0]], [b.shoulder[1], 'uarmR', [0, 0.14, 0]],
    [b.elbow[0], 'farmL', [0, 0.14, 0]], [b.elbow[1], 'farmR', [0, 0.14, 0]],
    [b.thigh[0], 'thighL', [0, 0.23, 0]], [b.thigh[1], 'thighR', [0, 0.23, 0]],
    [b.shin[0], 'shinL', [0, 0.2, 0]], [b.shin[1], 'shinR', [0, 0.2, 0]],
  ];
}

export function createRagdolls(S) {
  const ctx = S.ctx;
  const active = [];
  const cap = CAP[ctx.quality?.key] || CAP.medium;
  const desired = new THREE.Matrix4(), inv = new THREE.Matrix4();
  const q = new THREE.Quaternion(), p = new THREE.Vector3(), off = new THREE.Vector3();
  let lastExpl = null;

  const usable = () => !!(ctx.rb && ctx.rb.world);

  function freeze(r) {
    if (r.done) return;
    r.done = true;
    for (const b of r.bodies) { ctx.rb.remove(b); }
    for (const c of r.constraints) ctx.rb.world.removeConstraint(c);
    const i = active.indexOf(r);
    if (i >= 0) active.splice(i, 1);
    r.bot.ragdoll = null;
  }

  function impulse(r, dir, speed, chestOnly) {
    for (const [name, body] of Object.entries(r.byName)) {
      const k = chestOnly ? (name === 'chest' || name === 'pelvis' ? 1 : 0.35) : 1;
      body.velocity.x += dir.x * speed * k; body.velocity.y += dir.y * speed * k; body.velocity.z += dir.z * speed * k;
    }
  }

  function radial(r, pos, radius, power) {
    for (const body of r.bodies) {
      const dx = body.position.x - pos.x, dy = body.position.y - pos.y, dz = body.position.z - pos.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > radius) continue;
      const f = (1 - d / radius) * power + 1.5, l = d || 1;
      body.wakeUp();
      body.velocity.x += (dx / l) * f; body.velocity.y += (dy / l) * f + f * 0.45; body.velocity.z += (dz / l) * f;
      body.angularVelocity.x += (Math.random() - 0.5) * f * 0.6; body.angularVelocity.z += (Math.random() - 0.5) * f * 0.6;
      r.age = Math.min(r.age, 1.2);          // keep simulating a little longer after a blast
    }
  }

  ctx.events.on('explosion', (e) => {
    if (!e || !e.position) return;
    lastExpl = { pos: { x: e.position.x, y: e.position.y, z: e.position.z }, radius: e.radius || 8, t: S.time };
    for (const r of active) if (r.age < 2.5) radial(r, e.position, (e.radius || 8) * 1.3, 9);
  });

  return {
    get count() { return active.length; },
    available: usable,

    /** Called from Bot.die. Returns true when a physical ragdoll took over. */
    start(bot, info) {
      if (!usable() || bot.lying) return false;              // liegt schon: Körperhaltung bleibt (body.js), kein Aufspringen
      const rb = ctx.rb, world = rb.world;
      while (active.length >= cap) freeze(active[0]);
      const yaw = bot.yaw, c = Math.cos(yaw), s = Math.sin(yaw);
      const qy = new CANNON.Quaternion(); qy.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), yaw);
      const loc = (a) => [a[0] * c + a[2] * s, a[1], -a[0] * s + a[2] * c];   // bot-local -> world offset
      const r = { bot, bodies: [], byName: {}, constraints: [], age: 0, done: false, map: boneMap(bot.body), centres: {} };
      const mat = rb.materials.sandbag;
      const scaleY = Math.max(0.7, bot.height / 1.8);
      for (const [name, d] of Object.entries(PARTS)) {
        const body = new CANNON.Body({ mass: d.m, material: mat });
        body.userData = { ...(body.userData || {}), ragdoll: true };
        body.addShape(new CANNON.Box(new CANNON.Vec3(d.h[0], d.h[1], d.h[2])));
        for (const ex of d.extra || []) body.addShape(new CANNON.Box(new CANNON.Vec3(ex.h[0], ex.h[1], ex.h[2])), new CANNON.Vec3(ex.o[0], ex.o[1], ex.o[2]));
        const o = loc(d.c);
        body.position.set(bot.position.x + o[0], bot.position.y + o[1] * scaleY, bot.position.z + o[2]);
        body.quaternion.copy(qy);
        body.velocity.set(bot.velocity.x, bot.velocity.y, bot.velocity.z);
        body.linearDamping = 0.12; body.angularDamping = 0.4;
        body.allowSleep = true; body.sleepSpeedLimit = 0.35; body.sleepTimeLimit = 0.5;
        body.collisionFilterGroup = GROUP.SMALL;
        body.collisionFilterMask = GROUP.TERRAIN | GROUP.STATIC;
        r.byName[name] = body; r.bodies.push(body); r.centres[name] = d.c;
      }
      for (const [a, b, j, axis, angle, twist] of JOINTS) {
        const A = PARTS[a].c, B = PARTS[b].c;
        const con = new CANNON.ConeTwistConstraint(r.byName[a], r.byName[b], {
          pivotA: new CANNON.Vec3(j[0] - A[0], j[1] - A[1], j[2] - A[2]),
          pivotB: new CANNON.Vec3(j[0] - B[0], j[1] - B[1], j[2] - B[2]),
          axisA: new CANNON.Vec3(axis[0], axis[1], axis[2]), axisB: new CANNON.Vec3(axis[0], axis[1], axis[2]),
          angle, twistAngle: twist, collideConnected: false,
        });
        world.addConstraint(con);
        r.constraints.push(con);
      }
      for (const body of r.bodies) rb.addBody(body, { life: 30, onDispose: () => freeze(r) });
      // hit impulse
      const d = info && info.dir;
      if (info && info.explosive && lastExpl && S.time - lastExpl.t < 0.3) {
        radial(r, lastExpl.pos, lastExpl.radius * 1.3, 10);
      } else if (d) {
        const l = Math.hypot(d.x, d.y, d.z) || 1;
        const sp = (info.weapon === 'sniper' ? 6.5 : 3.8) * (info.headshot ? 1.2 : 1);
        impulse(r, { x: d.x / l, y: d.y / l + 0.15, z: d.z / l }, sp, true);
        if (info.headshot) r.byName.chest.angularVelocity.set(-d.z * 3, 0, d.x * 3);
      }
      if (r.done) {                                    // the body budget recycled part of it while adding
        for (const b of r.bodies) rb.remove(b);
        for (const c of r.constraints) world.removeConstraint(c);
        return false;
      }
      active.push(r);
      bot.ragdoll = r;
      bot.body.beginRagdoll();
      this.sync(r);
      return true;
    },

    /** Bot respawned: drop its bodies (pose is reset by BotBody.reset). */
    stop(bot) { if (bot.ragdoll) freeze(bot.ragdoll); },

    sync(r) {
      for (const [bone, name, o] of r.map) {
        const body = r.byName[name];
        q.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
        off.set(o[0], o[1], o[2]).applyQuaternion(q);
        p.set(body.position.x + off.x, body.position.y + off.y, body.position.z + off.z);
        desired.compose(p, q, ONE);
        bone.parent.updateWorldMatrix(true, false);
        inv.copy(bone.parent.matrixWorld).invert().multiply(desired);
        inv.decompose(bone.position, bone.quaternion, bone.scale);
        bone.updateWorldMatrix(false, false);
      }
    },

    update(dt) {
      for (let i = active.length - 1; i >= 0; i--) {
        const r = active[i];
        r.age += dt;
        let asleep = true;
        for (const b of r.bodies) if (b.sleepState !== CANNON.Body.SLEEPING) { asleep = false; break; }
        // safety net when the rigid world has no ground for us: clamp to the terrain
        for (const b of r.bodies) {
          const h = ctx.physics.heightAt(b.position.x, b.position.z);
          if (b.position.y < h - 0.5) { b.position.y = h + 0.1; if (b.velocity.y < 0) b.velocity.y = 0; }
        }
        this.sync(r);
        if (r.age > FREEZE_AFTER || (asleep && r.age > 0.8)) freeze(r);
      }
    },
  };
}
