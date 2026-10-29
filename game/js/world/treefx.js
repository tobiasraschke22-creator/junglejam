// Giant jungle trees can be felled by explosions: the tree's own vertices are cut out of the tile
// meshes, shown as a falling object that tips over, then it lies there with a static log collider.
import * as THREE from 'three';

const FALL_TIME = 2.6;
const MAX_LYING = 8;
const _q = new THREE.Quaternion(), _axis = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

export function createTreeFx(ctx, veg, materials, particles) {
  const { trees, meshOf } = veg;
  const falling = [];
  const lying = [];
  const q = ctx.quality;

  /** Copy one builder range into a standalone geometry, centred on the tree base. */
  function extract(part, ox, oy, oz) {
    const mesh = meshOf.get(part.b);
    if (!mesh) return null;
    const src = mesh.geometry, n = part.v1 - part.v0;
    const g = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'uv', 'color', 'aSway']) {
      const a = src.attributes[name];
      if (!a) continue;
      const arr = a.array.slice(part.v0 * a.itemSize, part.v1 * a.itemSize);
      if (name === 'position') for (let i = 0; i < n; i++) { arr[i * 3] -= ox; arr[i * 3 + 1] -= oy; arr[i * 3 + 2] -= oz; }
      g.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
    }
    const idx = src.index.array, ni = part.i1 - part.i0, out = new Uint16Array(ni);
    for (let i = 0; i < ni; i++) out[i] = idx[part.i0 + i] - part.v0;
    g.setIndex(new THREE.BufferAttribute(out, 1));
    g.computeBoundingSphere();
    // the tree is swept out of its tile mesh
    const pa = src.attributes.position.array;
    for (let i = part.v0; i < part.v1; i++) { pa[i * 3] = ox; pa[i * 3 + 1] = oy - 0.3; pa[i * 3 + 2] = oz; }
    src.attributes.position.needsUpdate = true;
    return { g, mat: mesh.material };
  }

  function fell(tree, from) {
    tree.alive = false;
    ctx.physics.remove(tree.collider);
    let fx = tree.x - from.x, fz = tree.z - from.z;
    const fl = Math.hypot(fx, fz);
    if (fl < 0.3) { const a = Math.random() * 6.28; fx = Math.cos(a); fz = Math.sin(a); } else { fx /= fl; fz /= fl; }
    const group = new THREE.Group();
    group.position.set(tree.x, tree.y, tree.z);
    for (const part of tree.parts) {
      const ex = extract(part, tree.x, tree.y, tree.z);
      if (!ex) continue;
      const m = new THREE.Mesh(ex.g, ex.mat);
      m.castShadow = q.shadows; m.receiveShadow = q.shadows; m.frustumCulled = false;
      group.add(m);
    }
    ctx.scene.add(group);
    _axis.set(fz, 0, -fx).normalize(); // up x f
    falling.push({ tree, group, t: 0, fx, fz, axis: _axis.clone() });
    const R = tree.r + 3;
    ctx.events.emit('navChanged', { minX: tree.x - R, maxX: tree.x + R, minZ: tree.z - R, maxZ: tree.z + R });
    particles.burst(tree.x, tree.y + 2, tree.z, fx, fz, 8, 1.4);
  }

  function land(f) {
    const { tree } = f;
    const L = tree.H, t0 = 1.4, t1 = L * 0.8;
    const mx = tree.x + f.fx * (t0 + t1) / 2, mz = tree.z + f.fz * (t0 + t1) / 2;
    const ground = Math.max(ctx.physics.heightAt(mx, mz), tree.y - 0.3);
    const yaw = Math.atan2(-f.fz, f.fx);
    const col = ctx.physics.addBox(mx, ground + 0.8, mz, (t1 - t0) / 2, 0.8, Math.max(0.6, tree.r * 0.7), yaw, { static: true, material: 'wood' });
    const ex = Math.abs(Math.cos(yaw)) * (t1 - t0) / 2 + 1.5, ez = Math.abs(Math.sin(yaw)) * (t1 - t0) / 2 + 1.5;
    ctx.events.emit('navChanged', { minX: mx - ex, maxX: mx + ex, minZ: mz - ez, maxZ: mz + ez });
    for (let k = 0; k < 4; k++) {
      const s = 4 + Math.random() * (L * 0.6);
      particles.burst(tree.x + f.fx * s, tree.y + 0.6, tree.z + f.fz * s, f.fx, f.fz, 3, 1.2);
    }
    ctx.events.emit('treeFelled', { x: tree.x, z: tree.z, collider: col });
    lying.push({ group: f.group, col });
    while (lying.length > MAX_LYING) { // keep the scene cheap: oldest fallen trees disappear
      const o = lying.shift();
      ctx.scene.remove(o.group);
      o.group.traverse((c) => c.geometry?.dispose());
    }
  }

  function onExplosion(e) {
    const p = e.position, R = e.radius ?? 5;
    for (const t of trees) {
      if (!t.alive) continue;
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      if (d > R + t.r + 2 || Math.abs(p.y - t.y) > 14) continue;
      const dmg = R * 32 * Math.pow(1 - d / (R + t.r + 2), 1.2);
      t.hp -= dmg;
      if (t.hp <= 0) fell(t, p);
    }
  }
  ctx.events.on('explosion', onExplosion);

  return {
    update(dt) {
      for (let k = falling.length - 1; k >= 0; k--) {
        const f = falling[k];
        f.t += dt / FALL_TIME;
        const u = Math.min(1, f.t);
        let ang = (Math.PI / 2) * u * u * (1.2 - 0.2 * u);
        if (u >= 1) ang = Math.PI / 2 - 0.045 * Math.exp(-(f.t - 1) * 9) * Math.sin((f.t - 1) * 30);
        _q.setFromAxisAngle(f.axis, ang);
        f.group.quaternion.copy(_q);
        // lift so the trunk rests on the ground instead of half sunk into it
        f.group.position.y = f.tree.y + f.tree.r * 0.8 * Math.sin(Math.min(ang, Math.PI / 2));
        if (f.t >= 1.15) { falling.splice(k, 1); f.group.position.y = f.tree.y + f.tree.r * 0.8; land(f); }
      }
    },
  };
}
