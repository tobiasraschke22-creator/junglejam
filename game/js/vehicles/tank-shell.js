// Tank cannon shells: fast projectiles with gravity, swept raycast per sub-step, explode on impact
// (ctx.weapons.explode: radius 7, heavy structure damage, crater).
import * as THREE from 'three';

export const SHELL = { speed: 130, gravity: 7, radius: 7, damage: 230, structure: 1100, range: 520 };
const MAX = 6;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _dir = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, -1);

export function createShells(ctx) {
  const geo = new THREE.CylinderGeometry(0.06, 0.06, 0.7, 6); geo.rotateX(Math.PI / 2);
  const nose = new THREE.ConeGeometry(0.06, 0.2, 6); nose.rotateX(-Math.PI / 2); nose.translate(0, 0, -0.45);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffb04a });
  const pool = [];
  for (let i = 0; i < MAX; i++) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, mat), new THREE.Mesh(nose, mat));
    g.visible = false; ctx.scene.add(g);
    pool.push({ mesh: g, active: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), owner: null, ownerVeh: null, life: 0, dist: 0 });
  }
  let next = 0;

  function launch(owner, vehicle, origin, dir) {
    const s = pool[next]; next = (next + 1) % MAX;
    s.active = true; s.owner = owner; s.ownerVeh = vehicle; s.life = 0; s.dist = 0;
    s.pos.copy(origin); s.vel.copy(dir).normalize().multiplyScalar(SHELL.speed);
    s.mesh.visible = true; s.mesh.position.copy(s.pos);
    s.mesh.quaternion.setFromUnitVectors(_z, dir.clone().normalize());
  }

  function detonate(s, point) {
    s.active = false; s.mesh.visible = false;
    ctx.weapons.explode(point, SHELL.radius, SHELL.damage, s.owner, { structure: SHELL.structure, crater: 1.4, impulse: 200, lift: 1.6, shake: 1.4, weapon: 'tank' });
  }

  function update(dt) {
    const fx = ctx.weapons.fx;
    for (const s of pool) {
      if (!s.active) continue;
      s.life += dt;
      const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n;
      const veh = s.ownerVeh;
      for (let i = 0; i < n && s.active; i++) {
        _a.copy(s.pos);
        s.vel.y -= SHELL.gravity * h;
        _b.copy(s.pos).addScaledVector(s.vel, h);
        const len = _a.distanceTo(_b);
        _dir.subVectors(_b, _a).divideScalar(len || 1);
        const hit = ctx.physics.raycast(_a, _dir, len + 0.1, { ignore: s.owner, filter: (c) => !(veh && c.data && c.data.vehicle === veh) });
        if (hit) { fx && fx.rocketTrail(_a, hit.point); detonate(s, _b.copy(hit.point).addScaledVector(hit.normal, 0.3)); break; }
        s.pos.copy(_b); s.dist += len;
        fx && fx.rocketTrail(_a, _b);
        if (s.dist > SHELL.range || s.life > 8) { s.active = false; s.mesh.visible = false; break; }
      }
      if (s.active) { s.mesh.position.copy(s.pos); s.mesh.quaternion.setFromUnitVectors(_z, _dir.copy(s.vel).normalize()); }
    }
  }
  return { launch, update, pool };
}
