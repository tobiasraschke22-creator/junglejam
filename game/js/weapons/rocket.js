// Rocket projectiles: visible round with smoke trail, slight gravity, explodes on impact.
import * as THREE from 'three';
import { WEAPONS } from '../config.js';
import { buildRocket } from './guns-launch.js';
import { createFlares } from './flares.js';
import { isAir } from './air-targets.js';

const MAX = 16;   // 4 for the player's launcher + helicopter pods (vehicles/heli) + jet missiles (vehicles/jet)
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _z = new THREE.Vector3(0, 0, -1);

export function createRockets(ctx, fx, materials, explode) {
  const play = (n, p, o) => { if (ctx.audio) ctx.audio.play(n, p, o); };
  const template = buildRocket(materials);
  const flares = createFlares(ctx, fx);   // decoys that pull guided missiles off aircraft (flares.js)
  const pool = [];
  for (let i = 0; i < MAX; i++) {
    const mesh = template.clone();
    mesh.visible = false;
    ctx.scene.add(mesh);
    pool.push({ mesh, id: 'rpg', W: WEAPONS.rpg, active: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), owner: null, life: 0, dist: 0, target: null, decoyT: 0 });
  }
  let next = 0;

  /** id = projectile weapon (rpg default; glauncher, atl) - its WEAPONS entry gives speed, gravity, blast. */
  function launch(owner, origin, dir, id = 'rpg', target = null) {
    const r = pool[next]; next = (next + 1) % MAX;
    r.id = WEAPONS[id] && WEAPONS[id].projectile ? id : 'rpg'; r.W = WEAPONS[r.id];
    r.mesh.scale.setScalar(r.W.scale || 1);
    r.active = true; r.owner = owner; r.life = 0; r.dist = 0;
    r.target = target && r.W.guided ? target : null;   // guided (stinger, jet missile): homes onto the locked vehicle
    r.decoyT = 0;
    r.pos.copy(origin);
    r.vel.copy(dir).multiplyScalar(r.W.speed);
    r.mesh.visible = true;
    r.mesh.position.copy(r.pos);
    r.mesh.quaternion.setFromUnitVectors(_z, _dir.copy(dir).normalize());
    play(r.W.sound || 'rpg', owner && owner.isPlayer ? null : origin);
    ctx.events.emit('shot', { shooter: owner, weapon: r.id, origin: origin.clone(), dir: dir.clone() });
  }

  function detonate(r, point) {
    r.active = false;
    r.mesh.visible = false;
    const W = r.W;
    if (W.heliMul) heliHit(r, point);
    const undo = W.vehicleMul != null && W.vehicleMul !== 1 ? scaleVehicleDamage(W.vehicleMul) : null;
    try {
      explode(point, W.blastRadius, W.damage, r.owner, { structure: W.structureDamage, crater: W.crater, impulse: 160, lift: 1.8, shake: 1.5, weapon: r.id });
    } finally { if (undo) undo(); }
  }

  /** Scale the blast damage that ground vehicles (tank, jeep; not helicopters) take for the duration of one explosion. */
  function scaleVehicleDamage(mul) {
    const list = ctx.vehicles && ctx.vehicles.list, saved = [];
    if (!list) return null;
    for (const v of list) {
      if (!v || isAir(v) || typeof v.takeDamage !== 'function') continue;
      const orig = v.takeDamage;
      saved.push([v, orig]);
      v.takeDamage = function (amount, ...rest) { return orig.call(v, amount * mul, ...rest); };
    }
    return () => { for (const [v, orig] of saved) v.takeDamage = orig; };
  }

  /** Extra damage of anti-air rockets (`heliMul`) to enemy aircraft (helicopters, jets) inside the blast. */
  function heliHit(r, point) {
    const W = r.W, list = ctx.vehicles && ctx.vehicles.list;
    if (!list) return;
    for (const v of list) {
      if (!isAir(v) || v.dead || !v.body || (r.owner && v.team === r.owner.team)) continue;
      if (v.body.position.distanceTo(point) <= W.blastRadius + 2.5) v.takeDamage(W.damage * W.heliMul, r.owner);
    }
  }

  /** Turn the velocity toward the target (max `turn` rad/s), speed unchanged. */
  function steer(r, h) {
    let t = r.target;
    if (!t || t.dead || !t.body) { r.target = null; return; }
    if (!t.isFlare) {
      t.incomingT = ctx.time;                                     // the target's warning system sounds the missile alarm (vehicles/warn.js)
      if ((r.decoyT -= h) <= 0) { r.decoyT = 0.05; const f = flares.decoyFor(r, t); if (f) { r.target = t = f; } }   // a flare may take over
    }
    _b.copy(t.body.position).sub(r.pos);
    const d = _b.length();
    if (d < 0.01) return;
    _b.divideScalar(d);
    _a.copy(r.vel);
    const sp = _a.length() || 1;
    _a.divideScalar(sp);
    const ang = Math.acos(Math.min(1, _a.dot(_b)));
    if (ang < 1e-3) return;
    _a.lerp(_b, Math.min(1, (r.W.guided.turn * h) / ang)).normalize();
    r.vel.copy(_a).multiplyScalar(sp);
  }

  function update(dt) {
    flares.update(dt);
    for (const r of pool) {
      if (!r.active) continue;
      r.life += dt;
      const W = r.W;
      const n = Math.max(1, Math.ceil(dt / 0.016));
      const h = dt / n;
      for (let i = 0; i < n && r.active; i++) {
        if (r.target) steer(r, h);
        _a.copy(r.pos);
        r.vel.y -= W.gravity * h;
        _b.copy(r.pos).addScaledVector(r.vel, h);
        const len = _a.distanceTo(_b);
        _dir.subVectors(_b, _a).divideScalar(len || 1);
        const hit = ctx.physics.raycast(_a, _dir, len + 0.15, { ignore: r.owner });
        if (hit) {
          fx.rocketTrail(_a, hit.point);
          detonate(r, _b.copy(hit.point).addScaledVector(hit.normal, 0.25));
          break;
        }
        r.pos.copy(_b);
        r.dist += len;
        fx.rocketTrail(_a, _b);
        if (W.fuze && r.target && r.pos.distanceTo(r.target.body.position) < W.fuze) { detonate(r, r.pos); break; }   // proximity fuze
        if (r.dist > W.range || r.life > 8) { r.active = false; r.mesh.visible = false; break; }
      }
      if (r.active) {
        r.mesh.position.copy(r.pos);
        r.mesh.quaternion.setFromUnitVectors(_z, _dir.copy(r.vel).normalize());
      }
    }
  }

  return { launch, update, pool, flares };
}
