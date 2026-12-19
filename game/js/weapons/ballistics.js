// Hitscan bullets shared by the player and bots.
import * as THREE from 'three';
import { WEAPONS, MAP } from '../config.js';

const PROP_MATERIAL = { crate: 'wood', crateStack: 'wood', barrel: 'metal', hut: 'wood', wall: 'wood', fence: 'wood', tree: 'wood', tower: 'wood' };
const _end = new THREE.Vector3();
const _eye = new THREE.Vector3();
const _near = new THREE.Vector3();
const _back = new THREE.Vector3();
const _pen = new THREE.Vector3();
const _ip = new THREE.Vector3();   // impulse application point (mostly at the body centre to avoid wild spin)
const PEN_MATERIAL = new Set(['wood', 'bamboo', 'leaf', 'thatch', 'grass', 'palm', 'glass']);
const FLASH_SIZE = { rifle: 0.7, sniper: 1.0, pistol: 0.5 };
const HOLE_SIZE = { rifle: 0.085, sniper: 0.12, pistol: 0.07 };

export function materialOf(collider) {
  const d = collider && collider.data;
  if (!d) return 'dirt';
  if (d.material) return d.material;
  const ds = d.destructible;
  if (ds && ds.material) return ds.material;
  const t = (ds && ds.type) || (d.prop && d.prop.type);
  return PROP_MATERIAL[t] || 'stone';
}

export function createBallistics(ctx, fx, slow) {
  const play = (name, pos, opts) => { if (ctx.audio) ctx.audio.play(name, pos, opts); };
  /** Weapon values for this shooter: the player's attachments count, everyone else uses the plain WEAPONS entry. */
  const statsOf = (shooter, id) => (shooter.isPlayer && ctx.weapons && ctx.weapons.attach ? ctx.weapons.attach.stats(id) : WEAPONS[id]);
  let tracerCount = 0;

  /** Thin props made of soft material let bullets through (reduced damage). */
  function penetrable(c) {
    if (!c || !c.data) return false;
    const mat = materialOf(c);
    if (!PEN_MATERIAL.has(mat)) return false;
    if (c.kind === 'box') return Math.min(c.hx, c.hy, c.hz) * 2 <= 0.7;
    return c.r * 2 <= 0.5;
  }

  /** Nearest dynamic debris along the ray (rigid-body world), defensive against a missing API. */
  function rbRay(o, dir, maxDist) {
    const rb = ctx.rb;
    if (!rb || !rb.raycast || maxDist <= 0.05) return null;
    try { return rb.raycast(o, dir, maxDist) || null; } catch (e) { return null; }
  }

  const IMPULSE = { rifle: 4, sniper: 12, pistol: 3 };
  function hitDebris(shooter, r, weaponId, dir, mul, traveled) {
    const body = r.body;
    const ud = body && body.userData;
    const mat = (ud && (ud.material || (ud.rec && ud.rec.mat))) || 'wood';
    const mass = body && body.mass > 0 ? body.mass : 5;
    // light pieces get shoved harder and hop upward; heavy slabs barely move
    const light = 1 - Math.min(1, mass / 40);
    const J = (IMPULSE[weaponId] || 3) * mul * (1 + 0.5 * Math.sqrt(mass)) * (1 + 1.5 * light);
    try { if (ctx.rb.impulse) ctx.rb.impulse(body, _ip.set(r.point.x * 0.3 + body.position.x * 0.7, r.point.y * 0.3 + body.position.y * 0.7, r.point.z * 0.3 + body.position.z * 0.7), new THREE.Vector3(dir.x * J, dir.y * J + 0.5 * J * light, dir.z * J)); } catch (e) { /* ignore */ }
    const n = r.normal || _back.set(-dir.x, -dir.y, -dir.z);
    fx.impact(mat, r.point, n, 0.08, false);
    const dist = traveled + r.distance;
    if (dist < 100) play('impact_' + (mat === 'leaf' || mat === 'bamboo' || mat === 'thatch' ? 'wood' : mat === 'sand' ? 'dirt' : mat), r.point);
    return { type: 'debris', distance: r.distance, point: r.point, normal: n, body, collider: null, actor: null, part: null };
  }

  const _pd = new THREE.Vector3();
  /** One trigger pull: weapons with `pellets` (shotgun) fire that many rays in a cone, effects and sound only once. */
  function fireBullet(shooter, origin, dir, weaponId, muzzle) {
    if (!shooter) return null;
    const w = statsOf(shooter, weaponId);
    if (!w) return null;
    if (!(w.pellets > 1)) return fireOne(shooter, origin, dir, weaponId, muzzle, true);
    let best = null;
    for (let i = 0; i < w.pellets; i++) {
      const a = w.pelletSpread * Math.sqrt(Math.random()), ph = Math.random() * 6.2832;
      _pd.set(dir.x, dir.y, dir.z);
      _pd.x += Math.cos(ph) * a; _pd.y += Math.sin(ph) * a; _pd.z += Math.cos(ph + 1.3) * a;
      _pd.normalize();
      const h = fireOne(shooter, origin, _pd, weaponId, muzzle, i === 0);
      if (h && (!best || h.type === 'actor')) best = h;
    }
    return best;
  }

  function fireOne(shooter, origin, dir, weaponId, muzzle, first0) {
    const w = statsOf(shooter, weaponId);
    const isPlayer = !!shooter.isPlayer;
    const maxPen = weaponId === 'sniper' || weaponId === 'ltr' || weaponId === 'bolt' ? 2 : w.projectile || w.pellets > 1 ? 0 : 1;
    const from = muzzle || origin;

    // --- muzzle effects and sound
    if (first0) {
      if (!isPlayer) fx.worldFlash(from, (FLASH_SIZE[weaponId] || 0.6) * (w.flashMul || 1));
      play(w.sound || weaponId, isPlayer ? null : from, w.soundVol ? { volume: w.soundVol } : undefined);
      ctx.events.emit('shot', { shooter, weapon: weaponId, origin, dir: dir.clone(), hear: w.hearMul || 1 });
    }

    // --- trace (possibly through thin soft props)
    let o = origin, rem = w.range, traveled = 0, mul = 1, pens = 0, skip = null, first = null, hit = null, skippedRagdoll = 0;
    for (let step = 0; step <= maxPen; step++) {
      const filter = (c) => !(skip && skip.has(c)) && !(c.data && c.data.passFrom && c.data.passFrom(o));   // Schutzfeld: von hinten durchlässig
      hit = ctx.physics.raycast(o, dir, rem, { ignore: shooter, filter });
      // loose debris (rigid bodies) in front of the static hit stops the bullet and gets shoved
      const rbHit = rbRay(o, dir, hit ? hit.distance : rem);
      if (rbHit && rbHit.body && rbHit.body.userData && rbHit.body.userData.ragdoll && skippedRagdoll < 4) {
        // ragdolls get shoved but do not stop the bullet: continue beyond the body (up to 4 parts)
        hitDebris(shooter, rbHit, weaponId, dir, mul, traveled);
        skippedRagdoll++;
        traveled += rbHit.distance + 0.25;
        rem = w.range - traveled;
        o = _pen.copy(rbHit.point).addScaledVector(dir, 0.25).clone();
        if (rem <= 1) break;
        step--;
        continue;
      }
      if (rbHit) {
        hit = hitDebris(shooter, rbHit, weaponId, dir, mul, traveled);
        if (!first) first = hit;
        break;
      }
      if (!hit) break;
      if (!first) first = hit;
      const dist = traveled + hit.distance;
      applyHit(shooter, hit, weaponId, w, dist, mul, dir);
      if (hit.type === 'collider' && pens < maxPen && penetrable(hit.collider)) {
        (skip || (skip = new Set())).add(hit.collider);
        pens++; mul *= 0.5;
        traveled = dist + 0.06;
        rem = w.range - traveled;
        o = _pen.copy(hit.point).addScaledVector(dir, 0.06).clone();
        if (rem <= 1) break;
        continue;
      }
      break;
    }

    // --- tracer to the final impact point
    if (hit) _end.copy(hit.point); else _end.copy(o).addScaledVector(dir, Math.min(rem, 220));
    if (!w.noTracer && (!isPlayer || (tracerCount++ % 3) === 0)) fx.tracer(from, _end, 420, isPlayer ? 0.012 : 0.018);

    // --- bullet whizz for the player
    const pl = ctx.player;
    if (!isPlayer && pl && pl.alive) {
      pl.eyePosition(_eye);
      const hl = hit ? traveled + hit.distance : w.range;
      const t = Math.max(0, Math.min(hl, (_eye.x - origin.x) * dir.x + (_eye.y - origin.y) * dir.y + (_eye.z - origin.z) * dir.z));
      _near.copy(origin).addScaledVector(dir, t);
      if (t > 6 && _near.distanceToSquared(_eye) < 6.25) play('whiz', _near);
    }
    return hit || first;
  }

  /** Damage + effects for one impact. mul = remaining damage fraction after penetrations. */
  function applyHit(shooter, hit, weaponId, w, dist, mul, dir) {
    const fall = dist > w.falloffStart ? 1 - 0.45 * Math.min(1, (dist - w.falloffStart) / Math.max(1, w.range - w.falloffStart)) : 1;
    const tick = w.beam ? 60 / w.rpm : 1;   // beam weapons (torch): `damage` is per second, one shot = one tick
    const dmg = w.damage * tick * fall * mul;
    if (hit.type === 'actor') {
      const head = hit.part === 'head';
      const amount = dmg * (head ? w.headMul : 1);
      ctx.match.applyDamage(hit.actor, amount, shooter, { weapon: weaponId, headshot: head, dir: dir.clone() });
      if (w.slow && slow && hit.actor.alive && hit.actor.team !== shooter.team) slow.apply(hit.actor, w.slow);
      _back.copy(hit.normal);
      fx.impact('flesh', hit.point, _back, 0.1, false);
      if (dist < 90) play('impact_flesh', hit.point);
    } else if (hit.type === 'collider') {
      const c = hit.collider, veh = c && c.data && c.data.vehicle;
      if (c && c.data && c.data.onBullet) c.data.onBullet(dmg, shooter, hit.point);   // Schutzfeld nimmt Schaden
      if (veh && w.repairRate && veh.team === shooter.team && veh.repair) veh.repair(w.repairRate * tick);   // torch mends friendly vehicles
      else if (veh && veh.onBullet) veh.onBullet(dmg * ((veh.isHeli || veh.isJet) && w.heliMul ? w.heliMul : w.vehicleMul || 1), shooter, dir, hit.point, weaponId);   // armoured hull (tank)
      const destructible = c && c.data && (c.data.destructible || c.data.breakable);
      if (destructible && ctx.destruct) ctx.destruct.damage(c, dmg * (w.structureMul || 1), hit.point, dir, shooter);
      const mat = materialOf(c);
      fx.impact(mat, hit.point, hit.normal, HOLE_SIZE[weaponId] || 0.085, !destructible);
      if (dist < 100) play('impact_' + (mat === 'leaf' || mat === 'grass' || mat === 'bamboo' || mat === 'thatch' ? 'wood' : mat === 'sand' || mat === 'sandbag' ? 'dirt' : mat), hit.point);
    } else {
      const water = hit.point.y < MAP.waterLevel + 0.08;
      fx.impact(water ? 'water' : 'dirt', hit.point, hit.normal, HOLE_SIZE[weaponId] || 0.085, !water);
      if (dist < 100 && !water) play('impact_dirt', hit.point);
    }
  }

  return { fireBullet };
}
