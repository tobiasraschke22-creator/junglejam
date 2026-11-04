// The standing tower as a damageable structure: physics colliders (bullets / shells / rams hit them) and the damage
// intake. Bullets barely count (cell handler); explosions count through the 'explosion' event, which carries the
// structure damage of the blast (grenade 260, rocket 520, tank shell 1100, artillery 800 ...).
import { TOWER as T } from './consts.js';
import { radiusAt } from './tower-geo.js';

export function createTowerHit(L) {
  const { ctx } = L, ph = ctx.physics;
  const cell = { dead: false, parts: [], alive: 1, type: 'levo', obj: { type: 'levo-tower' }, material: 'stone', handler: null, fixed: true };
  const data = { destructible: cell, cell, obj: cell.obj, material: 'stone', levo: true };
  // non-explosive hits (bullets, rams) arrive here; explosive ones are counted via the 'explosion' event instead
  cell.handler = { damage(amount, point, dir, attacker, explosive) { if (!explosive) L.hurt(amount * T.bulletK, point, attacker); } };
  const g0 = L.g0;
  L.cols = {
    stump: ph.addCylinder(T.x, T.z, g0, g0 + T.stumpH, 4.4, data),
    shaft: ph.addCylinder(T.x, T.z, g0 + T.stumpH, g0 + T.collarTop, 2.6, data),
    sphere: ph.addCylinder(T.x, T.z, g0 + T.sphereY - T.sphereR, g0 + T.sphereY + T.sphereR, 7.0, data),
  };
  cell.collider = L.cols.stump;

  ctx.events.on('explosion', (e) => {
    if (L.phase !== 'intact' || !(e.structure > 0) || !e.position) return;
    const p = e.position, h = Math.min(Math.max(p.y - g0, 0), T.sphereY + T.sphereR);
    const r = h > T.sphereY - T.sphereR ? T.sphereR : radiusAt(h);
    const gap = Math.max(0, Math.hypot(p.x - T.x, p.z - T.z) - r), dy = p.y - g0 - h;
    const d = Math.hypot(gap, dy);
    if (d >= e.radius) return;
    L.hurt(e.structure * (1 - d / e.radius), p, e.owner);
  });
  return { cell };
}
