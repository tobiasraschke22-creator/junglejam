// Schnell-Karte: arena trap. A red warning mark lights up at one of the two plaza gates (z = -29 or +29), 5 s later a stone wall piece
// (14 m wide, 4.5 m high) crashes down and shuts that gate for the rest of the round (static collider, bots go around via the side lanes).
// Anyone still standing in the mark is crushed, so the warning is the only chance.
import * as THREE from 'three';
import { rnd, groundAt, sound, v3, hurtRect, navDirty } from './common.js';

const W = 14, HT = 4.5, DEPTH = 1.6, WARN = 5, FALL = 0.5, GATES = [-29, 29];

export function create(ctx, H) {
  let t = 0, zc = 0, base = 0, slab = null, mark = null, landed = false;
  return {
    delay: 130,
    title: 'FALLE! TOR SCHLIESST!',
    start() {
      zc = GATES[rnd() < 0.5 ? 0 : 1];
      base = Math.min(...[-W / 2, 0, W / 2].map((x) => groundAt(ctx, x, zc))) - 0.3;
      mark = new THREE.Mesh(new THREE.PlaneGeometry(W, DEPTH + 1.4), new THREE.MeshBasicMaterial({ color: 0xff3a1c, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
      mark.rotation.x = -Math.PI / 2; mark.position.set(0, base + 0.5, zc); mark.renderOrder = 6;
      slab = new THREE.Mesh(new THREE.BoxGeometry(W, HT, DEPTH), new THREE.MeshStandardMaterial({ color: 0x8e8a80, roughness: 0.92, flatShading: true }));
      slab.castShadow = !!ctx.quality.shadows; slab.visible = false;
      ctx.scene.add(mark, slab);
      sound(ctx, 'levo_groan', v3(0, base + 3, zc), 0.7);
    },
    update(dt) {
      t += dt;
      if (!landed && t < WARN) {
        mark.material.opacity = 0.25 + 0.2 * Math.sin(t * (6 + t * 3));                // pulses faster and faster
        if (((t * 2) | 0) !== (((t - dt) * 2) | 0)) sound(ctx, 'levo_groan', v3(0, base + 3, zc), 0.25);
        return false;
      }
      const k = (t - WARN) / FALL;
      slab.visible = true;
      slab.position.set(0, base + HT / 2 + 18 * (1 - Math.min(1, k * k)), zc);
      if (!landed && k >= 1) {
        landed = true;
        const at = v3(0, base + 1, zc);
        hurtRect(ctx, -W / 2 - 0.4, W / 2 + 0.4, zc - DEPTH / 2 - 0.7, zc + DEPTH / 2 + 0.7, 600);
        for (const x of [-6, 0, 6]) H.fx.cloud(x, base + 0.6, zc, 8, { speed: 6, up: 1.6, size0: 1.6, size1: 7, life: 4.5, alpha: 0.35, spread: 3 });
        sound(ctx, 'levo_crash', at, 0.7); sound(ctx, 'stone_break', at);
        H.shake(1.2, 1.6, at, 100);
        const c = ctx.physics.addBox(0, base + HT / 2, zc, W / 2, HT / 2, DEPTH / 2, 0, { static: true, material: 'stone', levo: true });
        navDirty(ctx, ctx.physics.bounds(c));
        ctx.scene.remove(mark); mark.geometry.dispose();
      }
      return landed && t > WARN + FALL + 2.5;
    },
  };
}
