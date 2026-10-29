// Destructible props (placeholder – full version in step 5): plain boxes with colliders.
import * as THREE from 'three';

export function createDestruct(ctx) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x8a6a3e, roughness: 0.9 });
  return {
    /** Build all props from world/layout.js PROPS. */
    build(props) {
      for (const p of props) {
        const s = p.type === 'wall' ? [p.len, p.h, 0.6] : p.type === 'hut' ? [p.w, 3, p.d] : [1.2, 1.2, 1.2];
        const y = ctx.physics.heightAt(p.x, p.z);
        const m = new THREE.Mesh(new THREE.BoxGeometry(...s), mat);
        m.position.set(p.x, y + s[1] / 2, p.z);
        m.rotation.y = p.rot;
        m.castShadow = m.receiveShadow = true;
        ctx.scene.add(m);
        ctx.physics.addBox(p.x, y + s[1] / 2, p.z, s[0] / 2, s[1] / 2, s[2] / 2, p.rot, { prop: p });
      }
    },
    /** A bullet/melee hit a collider. */
    damage(collider, amount, point, dir, attacker) {},
    /** Explosion damage to structures. */
    explode(position, radius, damage, attacker) {},
    update(dt) {},
  };
}
