// Destructible palm trees: stump + two trunk segments + frond crown. When the trunk HP is gone the
// upper part tips over (animated around the stump), then stays as a lying log (no collider).
import * as THREE from 'three';
import { groundRange, tint } from './util.js';

const UP = new THREE.Vector3(0, 1, 0);

export function buildTree(S, p, rnd) {
  const g = groundRange(S.physics, p.x, p.z, 0.4, 0.4, 0);
  const obj = S.obj('tree', p, g.min - 0.08);
  const H = 7 + rnd() * 2.2;
  const segH = [1.4, 3.0, H - 4.4];
  let r = 0.3 + rnd() * 0.05;
  const base = new THREE.Vector3();
  const dir = new THREE.Vector3(0, 1, 0);
  const la = rnd() * Math.PI * 2, lean = new THREE.Vector3(Math.cos(la), 0, Math.sin(la));
  const bend = [0, 0.06 + rnd() * 0.06, 0.06 + rnd() * 0.06];
  const segs = [];
  let pivotLocal = null;
  const tn = tint(rnd, [1, 0.97, 0.92], 0.12);
  for (let i = 0; i < 3; i++) {
    if (i === 1) pivotLocal = base.clone();
    dir.addScaledVector(lean, bend[i]).normalize();
    const c = base.clone().addScaledVector(dir, segH[i] / 2);
    const q = new THREE.Quaternion().setFromUnitVectors(UP, dir);
    segs.push(S.part(obj, {
      pool: 'trunk', at: [c.x, c.y, c.z], size: [2 * r, segH[i], 2 * r], q, hp: i === 0 ? 90 : 1e9, mat: 'wood', tint: tn,
      frag: i === 0 ? 3 : 0, fragPool: 'wood', fragSize: [0.5, 0.2, 0.14], kind: 'trunk',
    }));
    base.addScaledVector(dir, segH[i]);
    r *= 0.9;
  }
  const cs = 1.0 + rnd() * 0.25;
  const crown = S.part(obj, {
    pool: 'foliage', at: [base.x, base.y, base.z], size: [cs, cs, cs], rot: [0, rnd() * 6, 0], hp: 1e9, mat: 'leaf',
    tint: tint(rnd, [1, 1, 0.95], 0.18), frag: 0, kind: 'crown',
  });

  const tree = { hp: 320, falling: false };
  let trunkCell = null;
  const handler = {
    damage(amount, point, dir2, attacker, blast) {
      if (tree.falling) return;
      tree.hp -= amount;
      if (point) {
        S.fx.chips(point.x, point.y, point.z, dir2, 3, [0.45, 0.34, 0.24], 3);
        if (!blast && rnd() < 0.35) S.fx.leaves(crown.pos.x, crown.pos.y, crown.pos.z, 3);
      }
      if (tree.hp <= 0) fall(dir2);
    },
  };
  trunkCell = S.cell(obj, [], { material: 'wood', handler, cyl: { x: p.x, z: p.z, y0: obj.y, y1: obj.y + Math.min(6, H - 1), r: 0.3 } });

  function fall(d) {
    tree.falling = true;
    S.removeCell(trunkCell);
    S.cell(obj, [segs[0]], { material: 'wood', cyl: { x: p.x, z: p.z, y0: obj.y, y1: obj.y + 1.4, r: 0.33 } });
    const f = new THREE.Vector3(d ? d.x : rnd() - 0.5, 0, d ? d.z : rnd() - 0.5);
    if (f.lengthSq() < 1e-4) f.set(Math.cos(la), 0, Math.sin(la));
    f.normalize();
    const axis = new THREE.Vector3(f.z, 0, -f.x);
    const pivot = obj.toWorld(pivotLocal.x, pivotLocal.y, pivotLocal.z);
    const moving = [segs[1], segs[2], crown];
    const rest = moving.map((m) => ({ pos: m.pos.clone(), quat: m.quat.clone() }));
    const topRel = crown.pos.clone().sub(pivot);
    let fin = Math.PI / 2 - 0.05;
    const tmp = new THREE.Vector3();
    for (let a = 0.05; a < Math.PI / 2; a += 0.02) {
      tmp.copy(topRel).applyAxisAngle(axis, a).add(pivot);
      if (tmp.y - S.physics.heightAt(tmp.x, tmp.z) <= 0.35) { fin = a; break; }
    }
    const dur = 1.5 + 0.12 * topRel.length();
    let t = 0, leafT = 0;
    const qa = new THREE.Quaternion(), v = new THREE.Vector3();
    S.sound('tree_fall', pivot);
    S.fx.dust(pivot.x, pivot.y, pivot.z, 5, [0.5, 0.42, 0.3], 0.7, 1.5);
    S.anims.push((dt) => {
      t += dt;
      const k = Math.min(1, t / dur);
      const ang = fin * (k * k * (0.35 + 0.65 * k));
      qa.setFromAxisAngle(axis, ang);
      moving.forEach((m, i) => {
        v.copy(rest[i].pos).sub(pivot).applyAxisAngle(axis, ang).add(pivot);
        m.pos.copy(v);
        m.quat.copy(qa).multiply(rest[i].quat);
        S.pools[m.poolName].set(m.idx, m.pos, m.quat, m.size);
      });
      leafT += dt;
      if (leafT > 0.12) { leafT = 0; S.fx.leaves(crown.pos.x, crown.pos.y, crown.pos.z, 2); }
      if (k < 1) return false;
      S.fx.dust(crown.pos.x, crown.pos.y + 0.3, crown.pos.z, 6, [0.45, 0.42, 0.3], 1.1, 3);
      S.fx.leaves(crown.pos.x, crown.pos.y + 0.5, crown.pos.z, 14);
      S.sound('debris', crown.pos);
      for (const m of moving) { m.alive = false; S.debris.adopt(m, 50); }
      return true;
    });
  }
  obj.tree = tree;
}
