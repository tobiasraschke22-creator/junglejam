// Crates, crate stacks and explosive barrels.
import * as THREE from 'three';
import { groundRange, tint } from './util.js';

const CRATE_FRAG = [0.6, 0.14, 0.09];

function addCrate(S, obj, rnd, x, y, z, s, yawJ) {
  const part = S.part(obj, {
    pool: 'crate', at: [x, y + s / 2, z], size: [s, s, s], rot: [0, yawJ, 0], hp: 70, mat: 'wood',
    tint: tint(rnd, [1.25, 1.2, 1.1], 0.16), frag: 7, fragPool: 'wood', fragSize: CRATE_FRAG,
  });
  S.cell(obj, [part]);
  return part;
}

export function buildCrate(S, p, rnd) {
  const s = 0.9 + rnd() * 0.2;
  const g = groundRange(S.physics, p.x, p.z, s / 2, s / 2, p.rot);
  const obj = S.obj('crate', p, g.min - 0.03);
  addCrate(S, obj, rnd, 0, 0, 0, s, 0);
}

export function buildCrateStack(S, p, rnd, index = 0) {
  const n = 3 + (index % 3);
  const g = groundRange(S.physics, p.x, p.z, 1.6, 1.2, p.rot);
  const obj = S.obj('crateStack', p, g.min - 0.03);
  const sz = () => 0.92 + rnd() * 0.14;
  const yj = () => (rnd() - 0.5) * 0.18;
  let base = [], top = [];
  if (n === 3) {
    base = [addCrate(S, obj, rnd, -0.56, 0, 0, sz(), yj()), addCrate(S, obj, rnd, 0.56, 0, 0, sz(), yj())];
    top = [addCrate(S, obj, rnd, 0, 1.0, 0.02, sz(), yj())];
  } else if (n === 4) {
    base = [addCrate(S, obj, rnd, -0.56, 0, 0, sz(), yj()), addCrate(S, obj, rnd, 0.56, 0, 0, sz(), yj())];
    top = [addCrate(S, obj, rnd, 0.1, 1.0, 0, sz(), yj())];
    addCrate(S, obj, rnd, 0.2, 0, 1.15, sz(), 0.45);
  } else {
    base = [addCrate(S, obj, rnd, -1.12, 0, 0, sz(), yj()), addCrate(S, obj, rnd, 0, 0, 0.02, sz(), yj()), addCrate(S, obj, rnd, 1.12, 0, 0, sz(), yj())];
    top = [addCrate(S, obj, rnd, -0.56, 1.0, 0, sz(), yj()), addCrate(S, obj, rnd, 0.56, 1.0, 0, sz(), yj())];
  }
  for (const t of top) {
    const below = base.filter((b) => Math.abs(b.local.x - t.local.x) < 0.8);
    S.link(t, below.length ? below : base, 1);
  }
}

const SIDE = new THREE.Vector3();

export function buildBarrel(S, p, rnd) {
  const g = groundRange(S.physics, p.x, p.z, 0.3, 0.3, 0);
  const obj = S.obj('barrel', p, g.min - 0.02);
  const part = S.part(obj, {
    pool: 'barrel', at: [0, 0.45, 0], size: [0.6, 0.9, 0.6], rot: [0, rnd() * 6, 0], hp: 1e9, mat: 'metal',
    tint: tint(rnd, [1, 1, 1], 0.1), frag: 0,
  });
  const h = {
    hp: 45, state: 0,
    damage(amount, point, dir, attacker, blast) {
      if (h.state === 2) return;
      h.hp -= amount;
      if (point && !blast) S.fx.sparks(point.x, point.y, point.z, 4);
      if (!blast) S.sound('metal_hit', point);
      if (part.idx >= 0) S.pools[part.poolName].setColor(part.idx, part.tint, Math.max(0.45, 0.55 + 0.45 * (h.hp / 45)));
      if (h.hp <= 0 && h.state === 0) h.ignite(attacker, blast ? 0.12 + rnd() * 0.3 : 0.3 + rnd() * 0.2);
    },
    ignite(attacker, delay) {
      h.state = 1;
      S.fire?.igniteArea(new THREE.Vector3(p.x, obj.y + 0.5, p.z), 1.8, attacker, 0.6);
      S.anims.push(() => {
        if (h.state !== 1) return true;
        S.fx.flame(p.x, obj.y + 0.95, p.z, 2);
        if (rnd() < 0.5) S.fx.smoke(p.x, obj.y + 1.0, p.z, 1, 0.5);
        return false;
      });
      S.after(delay, () => h.explode(attacker));
    },
    explode(attacker) {
      if (h.state === 2) return;
      h.state = 2;
      const pos = new THREE.Vector3(p.x, obj.y + 0.5, p.z);
      SIDE.set(rnd() - 0.5, 0, rnd() - 0.5).multiplyScalar(5);
      S.destroyPart(part, { vel: new THREE.Vector3(SIDE.x, 9 + rnd() * 4, SIDE.z), ang: new THREE.Vector3(rnd() * 12 - 6, rnd() * 4, rnd() * 12 - 6), quiet: true });
      S.fx.flame(pos.x, pos.y, pos.z, 18);
      S.fx.smoke(pos.x, pos.y + 0.5, pos.z, 10, 1.1);
      S.fx.dust(pos.x, pos.y, pos.z, 6, [0.3, 0.27, 0.22], 1.0, 3);
      S.sound('metal_hit', pos);
      const before = S.explodeCalls;
      S.ctx.weapons?.explode?.(pos, 6, 120, attacker);
      if (S.explodeCalls === before) S.explode(pos, 6, 220, attacker);
    },
  };
  S.cell(obj, [part], { material: 'metal', handler: h, cyl: { x: p.x, z: p.z, y0: obj.y, y1: obj.y + 0.92, r: 0.31 } });
}
