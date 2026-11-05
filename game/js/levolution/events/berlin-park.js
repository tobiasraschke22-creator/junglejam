// Berlin Park: a park tree next to a path topples across it (the 'treeFelled' path: dust, leaves, log collider, bots re-plan).
// The trunk blocks that lane for 60 s, then it crumbles away. Anyone under the crown when it lands is hurt.
import * as THREE from 'three';
import { pathDist } from '../../world/layout.js';
import { coreOf, objsOfType, removeQuietly, hurtArea, sound, v3, groundAt, navDirty, ease } from './common.js';

const FALL = 2.0, LIE = 60, FADE = 1.6;

export function create(ctx, H) {
  const S = coreOf(ctx);
  let t = 0, grp = null, ax = null, dir = null, th = 4, cr = 4, base = null, col = null, landedAt = 0;

  function chooseTree() {
    let best = null, bd = Infinity;
    for (const o of objsOfType(ctx, 'ptree')) {
      const d = pathDist(o.x, o.z);
      if (d < bd && d > 1.2) { bd = d; best = o; }
    }
    return best;
  }
  function chooseDir(o) {                                    // toward the nearest path point
    let bestA = 0, bd = Infinity;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, d = pathDist(o.x + Math.cos(a) * 4, o.z + Math.sin(a) * 4);
      if (d < bd) { bd = d; bestA = a; }
    }
    return new THREE.Vector3(Math.cos(bestA), 0, Math.sin(bestA));
  }

  function land() {
    landedAt = t;
    const len = th + cr * 0.9, a0 = 0.7, mid = (a0 + len) / 2, hl = (len - a0) / 2;
    const cx = base.x + dir.x * mid, cz = base.z + dir.z * mid, gy = Math.max(groundAt(ctx, cx, cz), base.y - 0.2);
    col = ctx.physics.addBox(cx, gy + 0.8, cz, hl, 0.8, Math.max(0.6, cr * 0.7), Math.atan2(-dir.z, dir.x), { static: true, material: 'wood', levo: true });
    navDirty(ctx, ctx.physics.bounds(col));
    for (let k = 0; k < 4; k++) { const s = 1 + (len - 1) * (k / 3); S.fx.leaves(base.x + dir.x * s, base.y + 0.8, base.z + dir.z * s, 4); S.fx.dust(base.x + dir.x * s, base.y + 0.3, base.z + dir.z * s, 2, [0.45, 0.42, 0.3], 0.9, 1.6); }
    for (const s of [th * 0.5, th, len]) hurtArea(ctx, base.x + dir.x * s, base.z + dir.z * s, 1.7, 110, 'debris', { y: gy, hy: 3 });
    sound(ctx, 'debris_impact_heavy', v3(cx, gy, cz), 1);
    H.shake(0.5, 0.8, v3(cx, gy, cz), 60);
    ctx.events.emit('treeFelled', { x: base.x, z: base.z, collider: col });
  }

  return {
    delay: 140,
    title: 'BAUM STÜRZT UM!',
    start() {
      const tree = chooseTree();
      if (!tree) return;
      const [trunk, ...crowns] = tree.parts;
      th = trunk.size.y; cr = Math.max(...crowns.map((c) => c.size.x)) * 0.5;
      base = v3(tree.x, tree.y, tree.z);
      dir = chooseDir(tree);
      ax = new THREE.Vector3(dir.z, 0, -dir.x);               // up x dir
      grp = new THREE.Group(); grp.position.copy(base);
      const wood = new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.95, flatShading: true });
      const leaf = new THREE.MeshStandardMaterial({ color: 0x4f7a34, roughness: 0.9, flatShading: true });
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, th, 8), wood); tr.position.y = th / 2;
      grp.add(tr);
      for (const c of crowns) {
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), leaf);
        m.position.set(c.local.x, c.local.y, c.local.z); m.scale.copy(c.size);
        grp.add(m);
      }
      grp.traverse((o) => { o.castShadow = !!ctx.quality.shadows; });
      ctx.scene.add(grp);
      removeQuietly(S, tree);
      sound(ctx, 'tree_fall', base, 1);
      S.fx.dust(base.x, base.y + 0.5, base.z, 5, [0.5, 0.42, 0.3], 0.7, 1.5);
      navDirty(ctx, { minX: tree.x - 6, maxX: tree.x + 6, minZ: tree.z - 6, maxZ: tree.z + 6 });
    },
    update(dt) {
      t += dt;
      if (!grp) return true;
      if (!landedAt) {
        const k = Math.min(1, t / FALL), ang = (Math.PI / 2 - 0.06) * (k * k * (0.3 + 0.7 * k));
        grp.quaternion.setFromAxisAngle(ax, ang);
        if (k >= 1) land();
        return false;
      }
      const lying = t - landedAt;
      if (lying > LIE) {
        const f = 1 - ease((lying - LIE) / FADE);
        grp.scale.setScalar(Math.max(0.001, f));
        if (f <= 0.001) { if (col) { const b = ctx.physics.bounds(col); ctx.physics.remove(col); navDirty(ctx, b); } ctx.scene.remove(grp); grp.traverse((o) => { o.geometry?.dispose(); }); return true; }
      }
      return false;
    },
  };
}
