// Kit for map-specific structures of the jungle variants (maps/<id>/extras.js): static stone / wood boxes and cylinders
// (visual + collider, merged into one mesh per material = 2 draw calls), optional animated parts and keep-out circles for
// the vegetation. buildExtras(ctx, mats) of a map creates an ExtraKit, fills it and returns kit.finish().
import * as THREE from 'three';
import { MeshBuilder, addBox, addCylinder } from './meshbuild.js';

export class ExtraKit {
  constructor(ctx, mats) {
    this.ctx = ctx; this.phys = ctx.physics; this.mats = mats;
    this.builders = { stone: new MeshBuilder(), wood: new MeshBuilder() };
    this.keepOut = []; this.updaters = [];
    this.group = new THREE.Group();
    this.group.name = 'extras';
  }

  /** Height of the terrain at (x, z). */
  h(x, z) { return this.phys.heightAt(x, z); }

  /** Static box (kind 'stone' | 'wood'): mesh + collider. o: { tint, topTint, uvScale, noCol, bottom }. */
  box(kind, cx, cy, cz, hx, hy, hz, yaw = 0, o = {}) {
    addBox(this.builders[kind], cx, cy, cz, hx, hy, hz, yaw, { uvScale: kind === 'wood' ? 1.3 : 2.4, bottomDark: 0.3, ...o });
    if (!o.noCol) return this.phys.addBox(cx, cy, cz, hx, hy, hz, yaw, { static: true, material: kind });
    return null;
  }

  /** Invisible static wall (collider only): keeps players and bots off cliffs the capsule physics would creep up. */
  wall(cx, cy, cz, hx, hy, hz, yaw = 0) { return this.phys.addBox(cx, cy, cz, hx, hy, hz, yaw, { static: true, material: 'stone' }); }

  /** Static cylinder from y0 to y1: mesh + collider (o.noCol = visual only). */
  cyl(kind, x, y0, z, y1, r, o = {}) {
    addCylinder(this.builders[kind], x, y0, z, y1, r, o.r1 ?? r, o.sides ?? 9, { tint: o.tint, urep: o.urep ?? 3, vrep: o.vrep ?? Math.max(1, (y1 - y0) / 1.4) });
    if (!o.noCol) return this.phys.addCylinder(x, z, y0, y1, r + 0.05, { static: true, material: kind });
    return null;
  }

  /** Keep vegetation away from a point (use several small circles, spacing <= 5 m). */
  keep(x, z, r) { this.keepOut.push({ x, z, r }); }

  /** Add a mesh that is not merged (animated / special material). */
  add(obj, update) { this.group.add(obj); if (update) this.updaters.push(update); return obj; }

  /** Build the merged meshes, add everything to the scene and return { keepOut, update, tris }. */
  finish() {
    const q = this.ctx.quality;
    let tris = 0;
    for (const kind of ['stone', 'wood']) {
      const b = this.builders[kind], geo = b.toGeometry(false);
      if (!geo) continue;
      const mesh = new THREE.Mesh(geo, kind === 'stone' ? this.mats.stoneMat : this.mats.woodMat);
      mesh.castShadow = q.key !== 'low' && q.shadows; mesh.receiveShadow = q.shadows;
      this.group.add(mesh); tris += b.triCount;
    }
    this.ctx.scene.add(this.group);
    const ups = this.updaters;
    return { keepOut: this.keepOut, tris, update: (dt) => { for (const u of ups) u(dt); } };
  }
}
