// Falling rocks for the rock-slide / cave-in events: one InstancedMesh (1 draw call), each rock flies a parabola from its start to its
// target, crushes what is under it, raises dust, then stays as a static cylinder collider (bots are told through navChanged).
import * as THREE from 'three';
import { rnd, coreOf, sound, hurtArea, pushOut, addRockCollider, groundAt } from './common.js';

const G = 24;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const TINTS = [0x8a857a, 0x77736a, 0x948f84, 0x6f6c66, 0x9a9488];

function rockGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const pa = g.attributes.position;
  for (let i = 0; i < pa.count; i++) {              // same jitter for equal positions, so the faces stay closed
    const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
    const k = 0.82 + 0.3 * Math.abs(Math.sin(x * 12.9 + y * 7.1 + z * 5.3));
    pa.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * rocks: [{ x, z, r (radius, m), sx, sz, sy (start), delay (s) }]
 * returns { update(dt) -> true when all have landed, colliders, count }
 */
export function createBoulders(ctx, H, rocks) {
  const q = ctx.quality;
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true });
  const mesh = new THREE.InstancedMesh(rockGeometry(), mat, rocks.length);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; mesh.castShadow = !!q.shadows && q.key !== 'low'; mesh.receiveShadow = !!q.shadows;
  mesh.name = 'levo-rocks';
  const S = coreOf(ctx);
  const list = rocks.map((r, i) => {
    const ry = r.r * (0.7 + rnd() * 0.25), ground = groundAt(ctx, r.x, r.z), ty = ground + ry * 0.6;
    const drop = Math.max(1.2, r.sy - ty);
    mesh.setColorAt(i, new THREE.Color(TINTS[i % TINTS.length]));
    return {
      ...r, ry, ground, ty, T: Math.max(0.4, Math.sqrt((2 * drop) / G)), t: -(r.delay || 0), landed: false,
      spin: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(6), rot: new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6),
      sc: new THREE.Vector3(r.r * (0.9 + rnd() * 0.3), ry, r.r * (0.9 + rnd() * 0.3)),
    };
  });
  mesh.visible = false;
  ctx.scene.add(mesh);
  const colliders = [];
  let done = false;

  function place(i, r, x, y, z) {
    _q.setFromEuler(r.rot);
    _m.compose(_p.set(x, y, z), _q, _s.copy(r.sc));
    mesh.setMatrixAt(i, _m);
  }
  function land(i, r) {
    r.landed = true;
    place(i, r, r.x, r.ty, r.z);
    const at = { x: r.x, y: r.ty, z: r.z };
    S?.fx.dust(r.x, r.ty + 0.4, r.z, 8, [0.58, 0.55, 0.48], 1.2, r.r * 2);
    S?.fx.chips(r.x, r.ty + 0.5, r.z, null, 6, [0.6, 0.58, 0.52], 5);
    H.fx.cloud(r.x, r.ty + 0.3, r.z, 3, { speed: 3, up: 1.2, size0: 1.2, size1: 4, life: 3.5, alpha: 0.25, drag: 1.2 });
    sound(ctx, 'stone_break', at, 0.9);
    sound(ctx, 'debris_impact_heavy', at);
    H.shake(0.25, 0.5, at, 60);
    hurtArea(ctx, r.x, r.z, r.r + 0.9, 190, 'debris', { y: r.ground, hy: 5, falloff: 0.45 });
    colliders.push(addRockCollider(ctx, r.x, r.z, r.ground - 0.6, r.ground + r.ry * 1.9, r.r * 0.88));
    pushOut(ctx, r.x, r.z, r.r * 0.88);
  }

  return {
    mesh, colliders, count: list.length,
    get done() { return done; },
    update(dt) {
      if (done) return true;
      mesh.visible = true;
      let open = 0;
      for (let i = 0; i < list.length; i++) {
        const r = list[i];
        if (r.landed) continue;
        r.t += dt;
        if (r.t < 0) { place(i, r, r.sx, r.sy + 400, r.sz); open++; continue; }       // not started: parked far above (outside the view)
        const u = Math.min(1, r.t / r.T);
        r.rot.x += r.spin.x * dt * (1 - u); r.rot.y += r.spin.y * dt * (1 - u); r.rot.z += r.spin.z * dt * (1 - u);
        place(i, r, r.sx + (r.x - r.sx) * u, r.sy + (r.ty - r.sy) * u * u, r.sz + (r.z - r.sz) * u);
        if (u >= 1) land(i, r); else open++;
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      done = open === 0;
      return done;
    },
  };
}
