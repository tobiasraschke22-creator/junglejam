// Giant jungle trees can be felled by explosions: the tree's own vertices are cut out of the tile
// meshes, shown as a falling object that tips over, then it lies there with a static log collider.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { GROUP } from '../rb/groups.js';

const FALL_TIME = 2.6;
const MAX_LYING = 8;
const _q = new THREE.Quaternion(), _axis = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

export function createTreeFx(ctx, veg, materials, particles) {
  const { meshOf } = veg;
  const trees = [...veg.trees, ...veg.palms]; // palms use the same machinery (lighter HP, thin body)
  const bodies = [];                           // physical falls: { tree, group, body, com, collider, dead }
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


  const _vq = new THREE.Quaternion(), _vp = new THREE.Vector3();
  const HALF_ANGLE = Math.PI / 8;

  /** Trunk (octagonal box pairs) + crown box as one cannon compound; falls from the blast impulse. */
  function tryPhysical(tree, group, fx, fz) {
    const rb = ctx.rb;
    if (!rb || !rb.world || rb.count > rb.max - 3) return false;
    const palm = tree.kind === 'palm', H = tree.H, com = H * (palm ? 0.5 : 0.45);
    const segs = palm ? 3 : 5, seg = (H * 0.92) / segs;
    const body = new CANNON.Body({
      mass: palm ? 280 : 2600, material: rb.materials.wood, linearDamping: 0.04, angularDamping: 0.3,
      allowSleep: true, sleepSpeedLimit: 0.6, sleepTimeLimit: 1.0,
    });
    const rot45 = new CANNON.Quaternion().setFromAxisAngle(CANNON.Vec3.UNIT_Y, Math.PI / 4);
    for (let i = 0; i < segs; i++) {
      const y = (i + 0.5) * seg, r = Math.max(0.12, tree.r * (1 - 0.4 * y / H)), h = r * 0.82;
      const he = new CANNON.Vec3(h, seg / 2 * 0.98, h), off = new CANNON.Vec3(0, y - com, 0);
      body.addShape(new CANNON.Box(he), off);
      body.addShape(new CANNON.Box(he.clone()), off.clone(), rot45);
    }
    const cw = palm ? 1.8 : 3.4, ch = palm ? 1.0 : 2.0;
    body.addShape(new CANNON.Box(new CANNON.Vec3(cw, ch, cw)), new CANNON.Vec3(0, H * 0.94 - com, 0));
    body.position.set(tree.x, tree.y + com + 0.05, tree.z);
    body.collisionFilterGroup = GROUP.BIG;
    body.collisionFilterMask = GROUP.TERRAIN | GROUP.BIG | GROUP.SMALL | GROUP.STATIC;
    const w = (palm ? 1.4 : 0.8) + Math.random() * 0.5;
    body.angularVelocity.set(fz * w, 0, -fx * w);
    body.velocity.set(fx * 0.8, 0.2, fz * 0.8);
    const rec = { tree, group, body, com, collider: null, dead: false };
    body.userData = { treeRec: rec };
    rb.addBody(body, {
      life: 1e9, persistent: true,
      onSleep: () => settle(rec), onWake: () => unsettle(rec), onDispose: () => { rec.dead = true; },
    });
    bodies.push(rec);
    sync(rec);
    return true;
  }

  function sync(rec) {
    const b = rec.body;
    _vq.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
    _vp.set(0, -rec.com, 0).applyQuaternion(_vq);
    rec.group.quaternion.copy(_vq);
    rec.group.position.set(b.position.x + _vp.x, b.position.y + _vp.y, b.position.z + _vp.z);
  }

  /** Asleep: the trunk becomes a static log collider again. */
  function settle(rec) {
    if (rec.collider || rec.dead) return;
    const { tree, body } = rec;
    _vq.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
    const ax = _vp.set(0, 1, 0).applyQuaternion(_vq).clone();
    const base = new THREE.Vector3(0, -rec.com, 0).applyQuaternion(_vq).add(new THREE.Vector3(body.position.x, body.position.y, body.position.z));
    const hl = Math.hypot(ax.x, ax.z);
    if (hl < 0.35) return; // still standing on its stump
    const a = tree.kind === 'palm' ? 0.6 : 1.3, b = tree.H * 0.8;
    const m = (a + b) / 2, hx = ax.x / hl, hz = ax.z / hl;
    const cx = base.x + ax.x * m, cy = base.y + ax.y * m, cz = base.z + ax.z * m;
    const hy = Math.max(0.4, tree.r * 0.9 + (b - a) / 2 * Math.abs(ax.y));
    rec.collider = ctx.physics.addBox(cx, cy, cz, (b - a) / 2 * hl + 0.3, hy, Math.max(0.4, tree.r * 0.7), Math.atan2(-hz, hx), { static: true, material: 'wood', rbBody: body });
    const bb = ctx.physics.bounds(rec.collider);
    ctx.events.emit('navChanged', { minX: bb.minX, minZ: bb.minZ, maxX: bb.maxX, maxZ: bb.maxZ });
    for (let k = 0; k < 3; k++) { const s = 4 + Math.random() * tree.H * 0.6; particles.burst(base.x + hx * s, base.y + 0.6, base.z + hz * s, hx, hz, 3, 1.1); }
    ctx.events.emit('treeFelled', { x: tree.x, z: tree.z, collider: rec.collider });
    lying.push({ group: rec.group, col: rec.collider, rec });
    while (lying.length > MAX_LYING) dropLying(lying.shift());
  }

  function unsettle(rec) {
    if (!rec.collider) return;
    const bb = ctx.physics.bounds(rec.collider);
    ctx.physics.remove(rec.collider);
    rec.collider = null;
    const i = lying.findIndex((l) => l.rec === rec);
    if (i >= 0) lying.splice(i, 1);
    ctx.events.emit('navChanged', { minX: bb.minX, minZ: bb.minZ, maxX: bb.maxX, maxZ: bb.maxZ });
  }

  function dropLying(o) {
    ctx.scene.remove(o.group);
    o.group.traverse((c) => {c.geometry?.dispose();if(c.isInstancedMesh)c.dispose();});
    if(o.conifer && o.col){
      const bb=ctx.physics.bounds(o.col);
      ctx.physics.remove(o.col);ctx.events.emit('navChanged',bb);
    }
    if (o.rec) {
      o.rec.dead = true;
      if (o.col) { const bb = ctx.physics.bounds(o.col); ctx.physics.remove(o.col); ctx.events.emit('navChanged', { minX: bb.minX, minZ: bb.minZ, maxX: bb.maxX, maxZ: bb.maxZ }); }
      ctx.rb.remove(o.rec.body);
      const i = bodies.indexOf(o.rec); if (i >= 0) bodies.splice(i, 1);
    }
  }

  function fell(tree, from) {
    tree.alive = false;
    ctx.physics.remove(tree.collider);
    let fx = tree.x - from.x, fz = tree.z - from.z;
    const fl = Math.hypot(fx, fz);
    if (fl < 0.3) { const a = Math.random() * 6.28; fx = Math.cos(a); fz = Math.sin(a); } else { fx /= fl; fz /= fl; }
    const group = new THREE.Group();
    group.position.set(tree.x, tree.y, tree.z);
    tree.detach?.(group);
    for (const part of tree.parts) {
      const ex = extract(part, tree.x, tree.y, tree.z);
      if (!ex) continue;
      const m = new THREE.Mesh(ex.g, ex.mat);
      m.castShadow = q.shadows; m.receiveShadow = q.shadows; m.frustumCulled = false;
      group.add(m);
    }
    ctx.scene.add(group);
    const R0 = tree.r + 3;
    if (tree.detach && tree.instant) {
      group.quaternion.setFromAxisAngle(_axis.set(fz,0,-fx),Math.PI/2);
      group.position.y+=tree.r*.8;
      land({tree,group,fx,fz});
    } else if (tree.detach || !tryPhysical(tree, group, fx, fz)) {   // rb world full / missing: scripted tip-over
      _axis.set(fz, 0, -fx).normalize(); // up x f
      falling.push({ tree, group, t: 0, fx, fz, axis: _axis.clone() });
    }
    const R = R0;
    ctx.events.emit('navChanged', { minX: tree.x - R, maxX: tree.x + R, minZ: tree.z - R, maxZ: tree.z + R });
    particles.burst(tree.x, tree.y + 2, tree.z, fx, fz, 8, 1.4);
  }

  function land(f) {
    const { tree } = f;
    const L = tree.H, t0 = 1.4, t1 = L * 0.8;
    const mx = tree.x + f.fx * (t0 + t1) / 2, mz = tree.z + f.fz * (t0 + t1) / 2;
    const ground = Math.max(ctx.physics.heightAt(mx, mz), tree.y - 0.3);
    const yaw = Math.atan2(-f.fz, f.fx);
    const half=tree.detach?tree.r*.8:.8;
    const col = ctx.physics.addBox(mx, ground + half, mz, (t1 - t0) / 2, half, tree.detach?tree.r:Math.max(0.6, tree.r * 0.7), yaw, { static: true, material: 'wood' });
    const ex = Math.abs(Math.cos(yaw)) * (t1 - t0) / 2 + 1.5, ez = Math.abs(Math.sin(yaw)) * (t1 - t0) / 2 + 1.5;
    ctx.events.emit('navChanged', { minX: mx - ex, maxX: mx + ex, minZ: mz - ez, maxZ: mz + ez });
    for (let k = 0; k < 4; k++) {
      const s = 4 + Math.random() * (L * 0.6);
      particles.burst(tree.x + f.fx * s, tree.y + 0.6, tree.z + f.fz * s, f.fx, f.fz, 3, 1.2);
    }
    ctx.events.emit('treeFelled', { x: tree.x, z: tree.z, collider: col });
    lying.push({ group: f.group, col, conifer:!!tree.detach });
    while (lying.length > MAX_LYING) dropLying(lying.shift()); // keep the scene cheap
  }

  function onExplosion(e) {
    const p = e.position, R = e.radius ?? 5;
    for (const t of trees) {
      if (!t.alive) continue;
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      if (d > R + t.r + 2 || Math.abs(p.y - t.y) > 14) continue;
      const dmg = R * 32 * Math.pow(1 - d / (R + t.r + 2), 1.2);
      if (t.kind === 'palm' && d > R * 1.1) continue;
      t.hp -= dmg;
      if (t.hp <= 0) fell(t, p);
    }
  }
  ctx.events.on('explosion', onExplosion);

  return {
    /** Damage a tree/palm directly (lightning etc.); fells it when its HP runs out. */
    hit(tree, dmg, from) { if (!tree.alive) return false; tree.hp -= dmg; if (tree.hp <= 0) { fell(tree, from); return true; } return false; },
    trees,
    update(dt) {
      for (const rec of bodies) if (!rec.dead && rec.body.sleepState !== CANNON.Body.SLEEPING) sync(rec);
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
