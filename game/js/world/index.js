// World builder (placeholder – full jungle in step 3): terrain mesh + water plane.
import * as THREE from 'three';
import { MAP } from '../config.js';

export async function buildWorld(ctx) {
  const g = ctx.grid;
  const geo = new THREE.PlaneGeometry(g.size, g.size, g.size, g.size);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, ctx.physics.heightAt(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x4f6b2c, roughness: 0.95 }));
  terrain.receiveShadow = true;
  ctx.scene.add(terrain);

  const water = new THREE.Mesh(new THREE.PlaneGeometry(g.size, g.size), new THREE.MeshStandardMaterial({ color: 0x2c5a4a, transparent: true, opacity: 0.8, roughness: 0.1 }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = MAP.waterLevel;
  ctx.scene.add(water);

  return { update(dt) {} };
}
