// Propane tank: a bullet punctures it at the hit point; it becomes a rigid body pushed by thrust from the
// hole (hissing jet), tumbles around for 1.5-3 s, then explodes. Blasts either launch it (50 %) or blow it up.
import * as THREE from 'three';
import { groundRange, tint } from './util.js';

const H = 1.3;
const rnd = Math.random;

export function buildGasTank(S, p, rnd2) {
  const CANNON = S.ctx.rb.CANNON;
  const g = groundRange(S.physics, p.x, p.z, 0.3, 0.3, 0);
  const obj = S.obj('gastank', p, g.min - 0.02);
  const part = S.part(obj, { pool: 'tank', at: [0, H / 2, 0], size: [0.32, H, 0.32], rot: [0, rnd2() * 6, 0], hp: 1e9, mat: 'metal', tint: tint(rnd2, [1, 1, 1], 0.1), frag: 0 });
  let spin = 0, cell = null, rec = null, jLocal = null, pLocal = null, T = 0, t = 0, F0 = 0, hissT = 0;
  const h = {
    state: 0, attacker: null,
    pos() { return rec ? rec.body.position : { x: p.x, y: obj.y + H / 2, z: p.z }; },
    damage(amount, point, dir, attacker, blast) {
      if (h.state === 2) return;
      if (h.state === 1) { if (blast) S.after(0.04 + rnd() * 0.2, () => h.explode(attacker)); return; }
      if (blast) {
        if (rnd() < 0.5) S.after(0.05 + rnd() * 0.15, () => h.explode(attacker));
        else {
          const a = rnd() * 6.283;
          h.puncture({ x: p.x + Math.cos(a) * 0.16, y: obj.y + 0.3 + rnd() * 0.8, z: p.z + Math.sin(a) * 0.16 }, attacker);
        }
      } else h.puncture(point || { x: p.x + 0.16, y: obj.y + 0.7, z: p.z }, attacker);
    },
    puncture(point, attacker) {
      if (h.state !== 0) return;
      h.state = 1; h.attacker = attacker || null;
      S.removeCell(cell);
      const vel = new THREE.Vector3((rnd() - 0.5) * 0.6, 1.4, (rnd() - 0.5) * 0.6);
      rec = S.debris.launchNow(part, vel, new THREE.Vector3((rnd() - 0.5) * 2, 0, (rnd() - 0.5) * 2), { attacker, life: 120, mass: 32 });
      if (!rec) { h.state = 0; return; }
      const b = rec.body;
      // jet leaves radially from the hole (slightly random), thrust acts the other way
      let jx = point.x - p.x, jz = point.z - p.z;
      const l = Math.hypot(jx, jz) || 1;
      const j = new THREE.Vector3(jx / l, -(0.5 + rnd() * 0.45), jz / l).normalize();
      jLocal = new CANNON.Vec3(j.x, j.y, j.z);
      pLocal = new CANNON.Vec3(point.x - b.position.x, point.y - b.position.y, point.z - b.position.z);
      T = 1.8 + rnd() * 1.4; t = 0; F0 = 32 * (42 + rnd() * 22);
      spin = rnd() < 0.4 ? (rnd() < 0.5 ? 1 : -1) * (8 + rnd() * 10) : 0;   // some tanks spiral
      b.angularDamping = 0.9; b.linearDamping = 0.05;
      S.sound('gas_hiss', b.position);
      S.flyers.push(h);
      const f = new CANNON.Vec3(), rel = new CANNON.Vec3(), jw = new CANNON.Vec3();
      S.ctx.rb.onPreStep(() => {
        if (h.state !== 1 || !b.world) return false;
        t += S.ctx.rb.world.dt;
        if (t > T) return false;
        b.quaternion.vmult(jLocal, jw);
        const F = F0 * (1 - 0.5 * t / T) * (0.7 + rnd() * 0.6);
        f.set(-jw.x * F, -jw.y * F, -jw.z * F);
        b.quaternion.vmult(pLocal, rel);
        rel.scale(0.15, rel);                      // partly off-centre: it wobbles and tumbles but still flies
        b.applyForce(f, rel);
        b.torque.x += (rnd() - 0.5) * F * 0.1; b.torque.z += (rnd() - 0.5) * F * 0.1;
        if (spin) b.torque.y += spin * F * 0.05;
        return true;
      });
      const jw2 = new THREE.Vector3(), pw = new THREE.Vector3(), q = new THREE.Quaternion();
      S.anims.push((dt) => {
        if (h.state !== 1) return true;
        if (!b.world) { h.explode(h.attacker); return true; }      // recycled by the body budget: go off now
        q.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
        jw2.set(jLocal.x, jLocal.y, jLocal.z).applyQuaternion(q);
        pw.set(pLocal.x, pLocal.y, pLocal.z).applyQuaternion(q).add(b.position);
        if (t < T) {
          S.fx.gas(pw.x, pw.y, pw.z, jw2, 3);
          hissT -= dt;
          if (hissT <= 0) { hissT = 0.45; S.sound('gas_hiss', pw); }
        } else h.explode(h.attacker);
        return false;
      });
    },
    explode(attacker) {
      if (h.state === 2) return;
      const was = h.state;
      h.state = 2;
      const i = S.flyers.indexOf(h);
      if (i >= 0) S.flyers.splice(i, 1);
      const pos = new THREE.Vector3(h.pos().x, h.pos().y, h.pos().z);
      if (was === 1 && rec) S.ctx.rb.remove(rec.body);
      else if (was === 0) S.destroyPart(part, { quiet: true, vel: new THREE.Vector3((rnd() - 0.5) * 4, 8 + rnd() * 3, (rnd() - 0.5) * 4), ang: new THREE.Vector3(rnd() * 8 - 4, 0, rnd() * 8 - 4) });
      // torn shell fragments + the valve cap (metal rigid debris)
      const q = new THREE.Quaternion(), sz = new THREE.Vector3(), v = new THREE.Vector3(), a = new THREE.Vector3(), pp = new THREE.Vector3();
      const nf = 3 + Math.floor(rnd() * 3);
      for (let k = 0; k <= nf; k++) {
        const cap = k === nf;
        if (cap) sz.set(0.1, 0.1, 0.1); else sz.set(0.1 + rnd() * 0.18, 0.18 + rnd() * 0.4, 0.1 + rnd() * 0.18);
        q.setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6));
        pp.set(pos.x + (rnd() - 0.5) * 0.3, pos.y + (rnd() - 0.2) * 0.4, pos.z + (rnd() - 0.5) * 0.3);
        v.set((rnd() - 0.5) * 14, 5 + rnd() * 9, (rnd() - 0.5) * 14);
        a.set((rnd() - 0.5) * 20, (rnd() - 0.5) * 20, (rnd() - 0.5) * 20);
        S.debris.spawn(S.poolKey('tank', obj), pp, q, sz, v.clone(), a.clone(), tint(rnd2, [0.9, 0.85, 0.8], 0.2), { force: true, mat: 'metal', life: 7 + rnd() * 4, attacker: attacker || h.attacker });
      }
      S.fx.flame(pos.x, pos.y, pos.z, 22);
      S.fx.smoke(pos.x, pos.y + 0.5, pos.z, 12, 1.3);
      S.fx.dust(pos.x, pos.y, pos.z, 6, [0.3, 0.27, 0.22], 1.1, 3.5);
      S.sound('metal_hit', pos);
      const before = S.explodeCalls;
      S.ctx.weapons?.explode?.(pos, 7, 150, attacker || h.attacker);
      if (S.explodeCalls === before) S.explode(pos, 7, 280, attacker || h.attacker);
    },
  };
  cell = S.cell(obj, [part], { material: 'metal', handler: h, cyl: { x: p.x, z: p.z, y0: obj.y, y1: obj.y + H, r: 0.17 } });
}
