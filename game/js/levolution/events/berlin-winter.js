// Berlin Winter: an avalanche of roof snow. Snow dust trickles from the eaves of one block for ~3 s, then three slabs of snow slide off the
// roof edge, drop to the street and burst (white clouds, a short snow slide, damage in a small radius); snow heaps stay behind.
// Runs next to the Fernsehturm event (this map has both).
import * as THREE from 'three';
import { coreOf, objsOfType, nearest, rnd, v3, sound, hurtArea, groundAt, ease } from './common.js';

const WARN = 3, SNOW = [0.96, 0.98, 1.0], G = 20;

export function create(ctx, H) {
  const S = coreOf(ctx);
  let t = 0, b = null, n = null, roofY = 0, slabs = [], heaps = [], mat = null, geo = null, trickle = 0;

  const edge = (u, off) => v3(b.x + n.x * off + -n.z * u, roofY, b.z + n.z * off + n.x * u);   // u along the eave, off from the block centre

  function burst(s) {
    const x = s.mesh.position.x, z = s.mesh.position.z, gy = groundAt(ctx, x, z);
    H.fx.cloud(x, gy + 0.6, z, 16, { speed: 6, up: 2.4, size0: 1.2, size1: 6, life: 5, alpha: 0.45, rgb: SNOW, drag: 1.1, spread: 3 });
    S.fx.dust(x, gy + 0.4, z, 8, SNOW, 1.1, 3);
    hurtArea(ctx, x, z, 4.2, 120, 'debris', { y: gy, hy: 6, falloff: 0.5 });
    sound(ctx, 'debris_impact_light', v3(x, gy, z), 1);
    H.shake(0.35, 0.6, v3(x, gy, z), 50);
    const heap = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat);
    heap.scale.set(s.w * 0.45, 0.9, 2.3); heap.rotation.y = Math.atan2(n.x, n.z); heap.position.set(x, gy - 0.1, z);
    ctx.scene.add(heap); heaps.push(heap);
    s.mesh.visible = false;
  }

  return {
    delay: 200,
    title: 'SCHNEELAWINE!',
    start() {
      const blocks = objsOfType(ctx, 'apt');
      b = nearest(blocks, 0, 0);
      n = { x: Math.sin(b.p.rot || 0), z: Math.cos(b.p.rot || 0) };                 // front side (the street)
      roofY = Math.max(...b.parts.map((p) => p.pos.y + p.ext.y));
      mat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 1, flatShading: true });
      geo = new THREE.BoxGeometry(1, 1, 1);
      const w = Math.min(b.p.w * 0.8, 15), pieces = 3, pw = w / pieces;
      for (let i = 0; i < pieces; i++) {
        const u = (i - 1) * pw, mesh = new THREE.Mesh(geo, mat);
        mesh.scale.set(pw * 0.95, 0.7, 2.6);
        mesh.rotation.order = 'YXZ'; mesh.rotation.y = Math.atan2(n.x, n.z);
        const e = edge(u, b.p.d / 2 - 1.6);
        mesh.position.set(e.x, roofY + 0.35, e.z);
        mesh.visible = false;
        ctx.scene.add(mesh);
        slabs.push({ mesh, u, w: pw, delay: WARN + i * 0.35, v: 0, vy: 0, state: 0, off: b.p.d / 2 - 1.6 });
      }
      sound(ctx, 'levo_groan', edge(0, b.p.d / 2), 0.4);
    },
    update(dt) {
      t += dt;
      if (t < WARN && (trickle -= dt) <= 0) {                                       // snow dust sifts from the eaves
        trickle = 0.15;
        const e = edge((rnd() - 0.5) * b.p.w * 0.8, b.p.d / 2);
        H.fx.cloud(e.x, e.y, e.z, 1, { speed: 0.5, up: -0.5, size0: 0.8, size1: 2.6, life: 3, alpha: 0.35, rgb: SNOW, rise: -1.5 });
      }
      let open = 0;
      for (const s of slabs) {
        if (s.state === 2) continue;
        open++;
        if (t < s.delay) continue;
        const m = s.mesh;
        m.visible = true;
        if (s.state === 0) {                                                       // sliding along the roof towards the edge
          s.v += 2.6 * dt; s.off += s.v * dt;
          const e = edge(s.u, s.off);
          m.position.set(e.x, roofY + 0.35, e.z);
          m.rotation.x = -0.12 * ease(s.v / 4);
          if (s.off > b.p.d / 2 + 0.2) { s.state = 1; s.vy = 0; }
        } else {                                                                   // over the edge: falls forward and tumbles
          s.vy -= G * dt;
          m.position.x += n.x * s.v * dt; m.position.z += n.z * s.v * dt; m.position.y += s.vy * dt;
          m.rotation.x -= dt * 1.4; m.scale.y += dt * 0.6;
          if (m.position.y < groundAt(ctx, m.position.x, m.position.z) + 0.5) { s.state = 2; burst(s); }
        }
      }
      return open === 0;
    },
  };
}
