// Destruction core, part 3: damage to parts, explosions, damage tint, and the frame update (timers, collapses, nav).
import * as THREE from 'three';
import { MATS } from './core-mats.js';

const rnd = Math.random;
const _v = new THREE.Vector3();

/** Adds shade / hurtPart / damage / explode / update to the core state S (core.js). */
export function installDamage(S) {
  const { ctx, pools, fx, debris, physics } = S;

  /** Instance tint: darker with damage and charring. */
  S.shade = (p) => {
    if (p.idx < 0) return;
    const r = p.maxHp > 1e8 ? 1 : Math.max(0, p.hp / p.maxHp);
    pools[p.poolName].setColor(p.idx, p.tint, (0.55 + 0.45 * r) * (1 - 0.75 * (p.char || 0)));
    pools[p.poolName].setDamage(p.idx, 1 - r);
  };

  S.hurtPart = (part, amount, dir, attacker, point) => {
    if (!part.alive) return false;
    const stage = Math.ceil((part.hp / part.maxHp) * 3);
    part.hp -= amount;
    if (part.hp <= 0) {
      part.obj.hooks.onHurt?.(part, point, dir);
      S.destroyPart(part, { dir, power: 3 + Math.min(7, amount * 0.05), attacker });
      return true;
    }
    S.shade(part);
    part.obj.hooks.onHurt?.(part, point, dir);
    const m = MATS[part.mat] || MATS.wood, p = point || part.pos;
    if (part.mat === 'metal') fx.sparks(p.x, p.y, p.z, 4);
    else { fx.chips(p.x, p.y, p.z, dir, 3, m.dust, 3.5); fx.dust(p.x, p.y, p.z, 1, m.dust, 0.25, 0.4); }
    if (Math.ceil((part.hp / part.maxHp) * 3) < stage) S.spall(part, dir, attacker);
    if (part.mat === 'sandbag' || part.mat === 'metal') S.sound(m.snd, p);
    return true;
  };

  function nearest(cell, point) {
    if (!point) return cell.parts.find((p) => p.alive) || null;
    const l = cell.obj.toLocal(point);
    let best = null, bd = Infinity;
    for (const p of cell.parts) {
      if (!p.alive) continue;
      const dx = Math.max(0, Math.abs(l.x - p.local.x) - p.ext.x);
      const dy = Math.max(0, Math.abs(l.y - p.local.y) - p.ext.y);
      const dz = Math.max(0, Math.abs(l.z - p.local.z) - p.ext.z);
      const d = dx * dx + dy * dy + dz * dz + 1e-4 * (Math.abs(l.x - p.local.x) + Math.abs(l.y - p.local.y) + Math.abs(l.z - p.local.z));
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  // ------------------------------------------------------------ public damage API
  S.damage = (collider, amount, point, dir, attacker) => {
    if (collider?.data?.structure) {
      const dead=S.landscape.hit(collider,amount,dir);
      if(!collider.data.cell||dead)return dead;
    }
    if (collider?.data?.breakable) return S.breakables ? S.breakables.damage(collider, amount, point, dir, attacker) : false;
    const cell = collider?.data?.cell;
    if (!cell || cell.dead || !collider.active) return false;
    if (cell.handler) { cell.handler.damage(amount, point, dir, attacker, false); return true; }
    const part = nearest(cell, point);
    if (!part) return false;
    return S.hurtPart(part, amount, dir, attacker, point);
  };

  S.explode = (position, radius, damage, attacker) => {
    S.exploding++;
    S.explodeCalls++;
    S.landscape?.blast(position,radius,damage);
    ctx.rb?.explosion(position, radius * 1.2, Math.min(16, 3 + damage * 0.035));
    S.breakables?.explode(position, radius, damage, attacker);
    for (const f of S.flyers.slice()) { const fp = f.pos(); if (Math.hypot(fp.x - position.x, fp.y - position.y, fp.z - position.z) < radius) S.after(0.05 + rnd() * 0.2, () => f.explode(attacker)); }
    S.fire?.igniteArea(position, radius * 0.6, attacker, damage > 60 ? 0.9 : 0.4);
    try {
    const list = physics.overlapSphere(position.x, position.y, position.z, radius);
    const seen = new Set();
    for (const k of list) {
      const cell = k.data?.cell;
      if (!cell || cell.dead || seen.has(cell)) continue;
      seen.add(cell);
      if (cell.handler) {
        const cp = k.kind === 'box' ? _v.set(k.cx, k.cy, k.cz) : _v.set(k.cx, (k.y0 + k.y1) / 2, k.cz);
        const d = Math.max(0, cp.distanceTo(position) - 0.6);
        if (d > radius) continue;
        const dir = new THREE.Vector3().subVectors(cp, position).normalize();
        cell.handler.damage(damage * (1 - d / radius), cp.clone(), dir, attacker, true);
        continue;
      }
      for (const part of cell.parts.slice()) {
        if (!part.alive) continue;
        const d = Math.max(0, part.pos.distanceTo(position) - part.ext.length() * 0.4);
        if (d >= radius) continue;
        const f = 1 - d / radius;
        const dir = new THREE.Vector3().subVectors(part.pos, position);
        dir.y += 0.4; dir.normalize();
        const dmg = damage * f;
        if (part.hp - dmg <= 0) S.destroyPart(part, { dir, power: 4 + 14 * f, attacker });
        else S.hurtPart(part, dmg, dir, attacker, part.pos);
      }
    }
    } finally {
      S.exploding--;
    }
  };

  // ------------------------------------------------------------ frame update
  function flushNav() {
    if (!S.dirty.length) return;
    const rects = S.dirty.splice(0).map((b) => ({ minX: b.minX, minZ: b.minZ, maxX: b.maxX, maxZ: b.maxZ }));
    const out = [];
    for (const r of rects) {
      let merged = false;
      for (const o of out) {
        if (r.minX <= o.maxX + 4 && r.maxX >= o.minX - 4 && r.minZ <= o.maxZ + 4 && r.maxZ >= o.minZ - 4) {
          o.minX = Math.min(o.minX, r.minX); o.minZ = Math.min(o.minZ, r.minZ);
          o.maxX = Math.max(o.maxX, r.maxX); o.maxZ = Math.max(o.maxZ, r.maxZ);
          merged = true; break;
        }
      }
      if (!merged) out.push(r);
    }
    for (const r of out) ctx.events.emit('navChanged', r);
  }

  S.update = (dt) => {
    S.time += dt;
    const constrained=ctx.quality?.key==='low'||S.anims.length>10; S.budget.dust = constrained?12:24; S.budget.frag = constrained?24:48;
    if (S.timers.length) {
      for (let i = S.timers.length - 1; i >= 0; i--) {
        if (S.timers[i].t <= S.time) { const f = S.timers[i].fn; S.timers.splice(i, 1); f(); }
      }
    }
    if (S.collapseQ.length) S.stepCollapse();
    for (let i = S.anims.length - 1; i >= 0; i--) if (S.anims[i](dt)) S.anims.splice(i, 1);
    S.fire?.update(dt);
    debris.update(dt);
    fx.update(dt);
    for (const k in pools) pools[k].flush();
    flushNav();
  };
}
