// Fire: explosions / burning barrels ignite flammable parts (thatch, bamboo, wood, crates, palm fronds).
// Burning parts lose HP (huts burn down and collapse through the normal support logic), char dark,
// spread to neighbours, hurt actors standing in them and (medium/high) light the nearest two fires.
import * as THREE from 'three';

const FLAM = {
  thatch: { drain: 17, fuel: 7, spread: 0.9, rate: 7 },
  bamboo: { drain: 9, fuel: 8, spread: 0.6, rate: 4 },
  wood: { drain: 5.5, fuel: 14, spread: 0.3, rate: 4 },
  leaf: { drain: 14, fuel: 6, spread: 0.7, rate: 5 },
};
const CAP = { low: 12, medium: 24, high: 40 };
const rnd = Math.random;

export function createFire(S) {
  const ctx = S.ctx, fx = S.fx;
  const qk = ctx.quality?.key in CAP ? ctx.quality.key : 'medium';
  const cap = CAP[qk];
  const rateK = qk === 'low' ? 0.6 : 1;
  const burning = [];
  const camP = ctx.camera.position;
  let tick = 0, crackleT = 0, time = 0;
  const lights = qk !== 'high' ? [] : [0, 1].map(() => {
    const l = new THREE.PointLight(0xff8a30, 0, 11, 2);
    l.position.set(0, -200, 0);
    ctx.scene.add(l);
    return l;
  });

  const flammable = (p) => p.alive && !p.fire && FLAM[p.mat] && p.kind !== 'trunk';

  function ignite(p, attacker) {
    if (burning.length >= cap || !flammable(p)) return false;
    p.fire = { t: 0, acc: rnd(), attacker: attacker || null, shadeT: 0 };
    burning.push(p);
    return true;
  }

  function igniteArea(pos, radius, attacker, chance = 1) {
    for (const o of S.objs) {
      if (Math.abs(o.x - pos.x) > radius + 12 || Math.abs(o.z - pos.z) > radius + 12) continue;
      for (const p of o.parts) {
        if (!flammable(p)) continue;
        const d = Math.max(0, p.pos.distanceTo(pos) - p.ext.length() * 0.3);
        if (d > radius) continue;
        if (rnd() < chance * (1 - 0.6 * d / radius)) ignite(p, attacker);
      }
    }
  }

  function near(o) {
    if (!o.near) o.near = S.objs.filter((o2) => o2 !== o && Math.hypot(o2.x - o.x, o2.z - o.z) < 6);
    return o.near;
  }

  function spread(dt) {
    for (const p of burning.slice()) {
      if (!p.alive || !p.fire || p.fire.t > FLAM[p.mat].fuel) continue;
      const base = FLAM[p.mat].spread * dt;
      const reach = p.ext.length() * 0.5;
      const scan = (o) => {
        for (const q of o.parts) {
          if (!flammable(q)) continue;
          const d = p.pos.distanceTo(q.pos) - reach - q.ext.length() * 0.5;
          if (d > 0.35) continue;
          if (rnd() < base * FLAM[q.mat].spread) ignite(q, p.fire.attacker);
        }
      };
      scan(p.obj);
      for (const o2 of near(p.obj)) if (Math.hypot(o2.x - p.pos.x, o2.z - p.pos.z) < 3.5) scan(o2);
    }
  }

  function hurtActors(dt) {
    const actors = ctx.match?.actors;
    if (!actors) return;
    for (const p of burning) {
      if (!p.alive || !p.fire || p.fire.t > FLAM[p.mat].fuel) continue;
      for (const a of actors) {
        if (!a.alive) continue;
        const dx = a.position.x - p.pos.x, dz = a.position.z - p.pos.z;
        if (dx * dx + dz * dz > (0.9 + p.ext.x) * (0.9 + p.ext.z) + 0.2) continue;
        if (a.position.y > p.pos.y + p.ext.y + 0.8 || a.position.y + a.height < p.pos.y - p.ext.y - 0.3) continue;
        ctx.match.applyDamage(a, 14 * dt, p.fire.attacker, { weapon: 'fire', noScore: !p.fire.attacker });
      }
    }
  }

  function updateLights(dt) {
    if (!lights.length) return;
    const cam = ctx.camera.position;
    const best = [null, null], bd = [Infinity, Infinity];
    for (const p of burning) {
      if (!p.alive || !p.fire || p.fire.t > FLAM[p.mat].fuel) continue;
      const d = p.pos.distanceToSquared(cam);
      if (d < bd[0]) { bd[1] = bd[0]; best[1] = best[0]; bd[0] = d; best[0] = p; }
      else if (d < bd[1]) { bd[1] = d; best[1] = p; }
    }
    lights.forEach((l, i) => {
      const p = best[i];
      if (p) {
        l.position.set(p.pos.x, p.pos.y + 0.6, p.pos.z);
        const target = (2.4 + Math.sin(time * 23 + i * 5) * 0.5 + rnd() * 0.7) * (bd[i] > 3600 ? 0.4 : 1);
        l.intensity += (target - l.intensity) * Math.min(1, dt * 12);
      } else l.intensity *= Math.max(0, 1 - dt * 6);
    });
  }

  return {
    get count() { return burning.length; },
    ignite, igniteArea,
    /** Water: put out every burning part within radius of pos. */
    extinguishArea(pos, radius) {
      for (let i = burning.length - 1; i >= 0; i--) {
        const p = burning[i];
        if (p.pos.distanceTo(pos) < radius) { p.char = Math.max(p.char || 0, 0.5); S.shade(p); p.fire = null; burning.splice(i, 1); fx.smoke(p.pos.x, p.pos.y, p.pos.z, 2, 0.8); }
      }
    },
    update(dt) {
      if (!burning.length) { if (lights.length) updateLights(dt); return; }
      time += dt;
      for (let i = burning.length - 1; i >= 0; i--) {
        const p = burning[i], f = p.fire;
        if (!p.alive || !f) { if (f) p.fire = null; burning.splice(i, 1); continue; }
        const fl = FLAM[p.mat];
        f.t += dt;
        const burning_ = f.t < fl.fuel;
        if (burning_) {
          if (p.hp < 1e8) {
            p.hp -= fl.drain * dt;
            if (p.hp <= 0) { const att = f.attacker; p.fire = null; burning.splice(i, 1); S.destroyPart(p, { power: 0.4, attacker: att }); continue; }
          }
          const dxc = p.pos.x - camP.x, dzc = p.pos.z - camP.z;
          const near = dxc * dxc + dzc * dzc < 90 * 90;      // far fires keep burning but emit no particles
          f.acc += dt * fl.rate * rateK;
          if (!near) f.acc = 0;
          while (f.acc > 1) {
            f.acc -= 1;
            const x = p.pos.x + (rnd() - 0.5) * p.ext.x * 1.4, z = p.pos.z + (rnd() - 0.5) * p.ext.z * 1.4, y = p.pos.y + p.ext.y * 0.6;
            fx.flame(x, y, z, qk === 'low' ? 2 : 3);
            if (rnd() < 0.45) fx.smoke(x, y + 0.2, z, 1, 0.6);
            if (rnd() < 0.3) fx.ember(x, y + 0.2, z, 1);
          }
        } else if (f.t < fl.fuel + 2.5) {
          f.acc += dt * 1.5 * rateK;
          if (f.acc > 1) { f.acc = 0; fx.smoke(p.pos.x, p.pos.y + p.ext.y, p.pos.z, 1, 0.5); }
        } else {
          p.char = 1; S.shade(p); p.fire = null; burning.splice(i, 1); continue;
        }
        f.shadeT -= dt;
        if (f.shadeT <= 0) { f.shadeT = 0.4; p.char = Math.min(1, f.t / fl.fuel); S.shade(p); }
      }
      tick += dt; crackleT += dt;
      if (tick > 0.25) {
        spread(tick); hurtActors(tick); tick = 0;
      }
      if (crackleT > 1.3 && burning.length) {
        crackleT = 0;
        const cam = ctx.camera.position;
        let best = null, bd = Infinity;
        for (const p of burning) { const d = p.pos.distanceToSquared(cam); if (d < bd) { bd = d; best = p; } }
        if (best && bd < 40 * 40) ctx.audio?.play?.('fire_crackle', best.pos);
      }
      updateLights(dt);
    },
  };
}
