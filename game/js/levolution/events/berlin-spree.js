// Berlin Spree-Ufer: two quay railings (16 m) break away and the canal floods that stretch of the quay for 30 s. The water spreads 8 m over
// the paving, then drains again; while it stands it pushes people slowly back towards the canal. Whoever ends up in the deep water is lifted
// out by the existing canal ladders (world/city-canal.js).
import * as THREE from 'three';
import { RIVER } from '../../world/layout.js';
import { coreOf, objsOfType, rnd, v3, sound, ease, groundAt } from './common.js';

const FLOOD = 30, REACH = 8, PUSH = 1.5, Y = 0.3;

export function create(ctx, H) {
  const S = coreOf(ctx);
  let t = 0, side = 1, z0 = 0, half = 8, water = null, pieces = [];
  const edgeX = () => side * (RIVER.halfWidth - 0.2);
  const extent = () => REACH * (t < 5 ? ease(t / 5) : t > FLOOD - 6 ? 1 - ease((t - (FLOOD - 6)) / 6) : 1);   // spreads in 5 s, drains in 6 s

  return {
    delay: 150,
    title: 'FLUT AM KAI!',
    start() {
      side = rnd() < 0.5 ? -1 : 1;
      const zc = (rnd() < 0.5 ? -1 : 1) * 20;
      pieces = objsOfType(ctx, 'railing').filter((o) => Math.abs(o.x - side * 12.9) < 0.5 && Math.abs(o.z - zc) < 12)
        .sort((a, b) => Math.abs(a.z - zc) - Math.abs(b.z - zc)).slice(0, 2);
      if (!pieces.length) { half = 0; return; }
      z0 = pieces.reduce((s, o) => s + o.z, 0) / pieces.length;
      half = 12;
      water = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x3c6b72, transparent: true, opacity: 0.58, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      water.rotation.x = -Math.PI / 2; water.renderOrder = 6; water.visible = false;
      ctx.scene.add(water);
      const at = v3(side * 12.9, 1, z0);
      sound(ctx, 'levo_groan', at, 0.5); sound(ctx, 'metal_hit', at, 1);
      H.shake(0.5, 1.5, at, 80);
      for (const o of pieces) for (const p of o.parts) if (p.hide && p.alive) S.destroyPart(p, { dir: v3(side, 0.3, 0), power: 3 });   // the hidden collider cores
    },
    update(dt) {
      t += dt;
      if (!water) return true;
      const e = extent();
      water.visible = e > 0.05;
      water.scale.set(Math.max(0.01, e), half * 2, 1);
      water.position.set(edgeX() + side * e / 2, Y, z0);
      if (water.visible) {
        const front = edgeX() + side * e;
        if (((t * 6) | 0) !== (((t - dt) * 6) | 0)) S.fx.water(front, Y, z0 + (rnd() - 0.5) * half * 2, 2, 3, null, 0.8);
        if (((t * 2) | 0) !== (((t - dt) * 2) | 0)) sound(ctx, 'water_burst', v3(front, Y, z0), 0.35);
        for (const a of ctx.match.actors) {                         // the surge pushes towards the canal
          if (!a.alive || a.vehicle) continue;
          const dx = (a.position.x - edgeX()) * side;
          if (dx < 0 || dx > e || Math.abs(a.position.z - z0) > half || a.position.y > groundAt(ctx, a.position.x, a.position.z) + 1) continue;
          a.position.x -= side * PUSH * dt;
        }
      }
      if (t > FLOOD) { ctx.scene.remove(water); water.geometry.dispose(); water.material.dispose(); return true; }
      return false;
    },
  };
}
