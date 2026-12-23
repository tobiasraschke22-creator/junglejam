// Rigid debris, per physics step: far pieces fade sooner, pieces stuck in static colliders ignore them at first,
// instance transforms are written, and fast heavy pieces hurt actors (weapon 'debris'). Used by rigid.js.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { GROUP } from '../rb/groups.js';
import { MATS } from './core-mats.js';

const _v = new THREE.Vector3();

/** recs: live debris records of rigid.js, write(rec, scale): copy body transform into the instance pools. */
export function installStep(ctx, rb, recs, write, fx) {
  let dmgT = 0, dustT = 0;

  function insideStatic(p) {
    const list = ctx.physics.query(p.x - 0.3, p.z - 0.3, p.x + 0.3, p.z + 0.3, []);
    for (const c of list) {
      if (!c.active) continue;
      if (c.kind === 'box') {
        const dx = p.x - c.cx, dz = p.z - c.cz;
        const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
        if (Math.abs(lx) < c.hx + 0.15 && Math.abs(lz) < c.hz + 0.15 && Math.abs(p.y - c.cy) < c.hy + 0.15) return true;
      } else if (Math.hypot(p.x - c.cx, p.z - c.cz) < c.r + 0.15 && p.y > c.y0 - 0.15 && p.y < c.y1 + 0.15) return true;
    }
    return false;
  }

  function hitActors(dt) {
    const actors = ctx.match?.actors;
    if (!actors) return;
    for (const rec of recs) {
      const b = rec.body;
      if (rec.mass < 30 || b.sleepState === CANNON.Body.SLEEPING) continue;
      const sp = Math.hypot(b.velocity.x, b.velocity.y, b.velocity.z);
      if (sp < 4) continue;
      for (const a of actors) {
        if (!a.alive) continue;
        const cd = rec.cd.get(a) || 0;
        if (cd > ctx.time) continue;
        const ay = Math.max(a.position.y, Math.min(b.position.y, a.position.y + a.height));
        const d = Math.hypot(a.position.x - b.position.x, ay - b.position.y, a.position.z - b.position.z);
        if (d > rec.radius * 0.8 + 0.4) continue;
        rec.cd.set(a, ctx.time + 0.6);
        let dmg = Math.min(35, rec.mass * sp * 0.025);     // per piece cap; debris is rarely lethal
        const w = a._debrisWin;                           // per victim: at most 40 damage per second from all debris
        if (!w || ctx.time - w.t0 >= 1) a._debrisWin = { t0: ctx.time, sum: 0 };
        const win = a._debrisWin;
        dmg = Math.min(dmg, 40 - win.sum);
        if (dmg <= 0) continue;
        win.sum += dmg;
        _v.set(b.velocity.x, b.velocity.y, b.velocity.z).normalize();
        ctx.match.applyDamage(a, dmg, rec.attacker, { weapon: 'debris', dir: _v.clone(), noScore: !rec.attacker });
        a.velocity && (a.velocity.x += b.velocity.x * 0.15, a.velocity.z += b.velocity.z * 0.15);
      }
    }
    void dt;
  }

  /** Schweres Stück schlägt auf: Staub am Boden (höchstens zehnmal je Sekunde, nur nahe der Kamera). */
  function impact(rec) {
    const v = rec.body.velocity.y, was = rec.vy || 0, p = rec.body.position;
    rec.vy = v;
    if (dustT > 0 || rec.mass < 40 || was > -3.5 || v < was * 0.5) return;
    const m = MATS[rec.mat] || MATS.wood;
    if (m.frag < 2 || _v.set(p.x, p.y, p.z).distanceTo(ctx.camera.position) > 70) return;
    dustT = 0.1;
    fx.cloud(p.x, p.y - 0.2, p.z, rec.mass > 400 ? 3 : 1, m.dust, Math.min(1.6, 0.5 + rec.radius * 0.5));
  }

  let farT = 0;
  rb.onStep((dt) => {
    farT -= dt;
    if (farT <= 0) {            // pieces far from the camera fade out sooner (nobody sees them)
      farT = 0.5;
      const cam = ctx.camera.position;
      for (const rec of recs) {
        const e = rec.body.userData.entry;
        if (!e || e.persistent || rec.far) continue;
        const dx = rec.body.position.x - cam.x, dz = rec.body.position.z - cam.z;
        if (dx * dx + dz * dz > rb.cfg.far * rb.cfg.far) { rec.far = true; e.life = Math.min(e.life, e.age + 2.5); }
      }
    }
    dustT -= dt;
    for (const rec of recs) {
      const e = rec.body.userData.entry;
      impact(rec);
      const sleeping = rec.body.sleepState === CANNON.Body.SLEEPING;
      if (!rec.staticOn && e && e.age > 0.35) {
        if (!insideStatic(rec.body.position) || e.age > 3) { rec.staticOn = true; rec.body.collisionFilterMask |= GROUP.STATIC; }
      }
      const fade = e && !e.persistent ? e.fade : 1;
      if (fade < 1) write(rec, Math.max(0.001, fade));
      else if (!sleeping || !rec.drawn) { write(rec, 1); rec.drawn = sleeping; }
    }
    dmgT += dt;
    if (dmgT > 0.08) { dmgT = 0; hitActors(dt); }
  });
}
