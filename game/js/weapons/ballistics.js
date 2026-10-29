// Hitscan bullets shared by the player and bots.
import * as THREE from 'three';
import { WEAPONS, MAP } from '../config.js';

const PROP_MATERIAL = { crate: 'wood', crateStack: 'wood', barrel: 'metal', hut: 'wood', wall: 'wood', fence: 'wood', tree: 'wood', tower: 'wood' };
const _end = new THREE.Vector3();
const _eye = new THREE.Vector3();
const _near = new THREE.Vector3();
const _back = new THREE.Vector3();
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

export function createBallistics(ctx, fx) {
  const play = (name, pos, opts) => { if (ctx.audio) ctx.audio.play(name, pos, opts); };
  let tracerCount = 0;

  function fireBullet(shooter, origin, dir, weaponId, muzzle) {
    const w = WEAPONS[weaponId];
    if (!w || !shooter) return null;
    const isPlayer = !!shooter.isPlayer;
    const hit = ctx.physics.raycast(origin, dir, w.range, { ignore: shooter });
    const from = muzzle || origin;

    // --- muzzle effects and sound
    if (!isPlayer) fx.worldFlash(from, FLASH_SIZE[weaponId] || 0.6);
    play(weaponId, isPlayer ? null : from);
    ctx.events.emit('shot', { shooter, weapon: weaponId, origin, dir });

    // --- tracer
    if (hit) _end.copy(hit.point); else _end.copy(origin).addScaledVector(dir, Math.min(w.range, 220));
    if (!isPlayer || (tracerCount++ % 3) === 0) fx.tracer(from, _end, 420, isPlayer ? 0.012 : 0.018);

    // --- bullet whizz for the player
    const pl = ctx.player;
    if (!isPlayer && pl && pl.alive) {
      pl.eyePosition(_eye);
      const hl = hit ? hit.distance : w.range;
      const t = Math.max(0, Math.min(hl, (_eye.x - origin.x) * dir.x + (_eye.y - origin.y) * dir.y + (_eye.z - origin.z) * dir.z));
      _near.copy(origin).addScaledVector(dir, t);
      if (t > 6 && _near.distanceToSquared(_eye) < 6.25) play('whiz', _near);
    }
    if (!hit) return null;

    // --- damage + impact
    const dist = hit.distance;
    const fall = dist > w.falloffStart ? 1 - 0.45 * Math.min(1, (dist - w.falloffStart) / Math.max(1, w.range - w.falloffStart)) : 1;
    _back.copy(dir).negate();
    if (hit.type === 'actor') {
      const head = hit.part === 'head';
      const amount = w.damage * fall * (head ? w.headMul : 1);
      ctx.match.applyDamage(hit.actor, amount, shooter, { weapon: weaponId, headshot: head, dir: dir.clone() });
      fx.impact('flesh', hit.point, _back, 0.1, false);
      if (dist < 90) play('impact_flesh', hit.point);
    } else if (hit.type === 'collider') {
      const c = hit.collider;
      const destructible = c && c.data && c.data.destructible;
      if (destructible && ctx.destruct) ctx.destruct.damage(c, w.damage * fall, hit.point, dir, shooter);
      const mat = materialOf(c);
      fx.impact(mat, hit.point, hit.normal, HOLE_SIZE[weaponId] || 0.085, !destructible);
      if (dist < 100) play('impact_' + (mat === 'leaf' || mat === 'grass' ? 'dirt' : mat === 'sand' || mat === 'sandbag' ? 'dirt' : mat), hit.point);
    } else {
      const water = hit.point.y < MAP.waterLevel + 0.08;
      fx.impact(water ? 'water' : 'dirt', hit.point, hit.normal, HOLE_SIZE[weaponId] || 0.085, !water);
      if (dist < 100 && !water) play('impact_dirt', hit.point);
    }
    return hit;
  }

  return { fireBullet };
}
