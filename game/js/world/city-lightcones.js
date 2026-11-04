// Berlin street-lamp light cones + warm pools on the pavement at dusk / night: ONE merged additive mesh (1 draw call,
// ~20 triangles per lamp, vertex colours only, no lights). Lamp heads are found in the 'destruct-cglow' pool once the
// buildings exist; a cone disappears when its lamp is shot down.
import * as THREE from 'three';

const SEG = 10;
const near = (v, t) => Math.abs(v - t) < 0.02;

export function createLightCones(ctx, atmo) {
  const tod = atmo.tod;
  if (tod !== 'dusk' && tod !== 'night') return null;
  const k = tod === 'night' ? 1 : 0.55;
  let mesh = null, heads = null, t = 0, warm = 0, built = false;

  function build(glow) {
    const m = glow.instanceMatrix.array, found = [];
    for (let i = 0; i < glow.count; i++) {
      const o = i * 16, sx = Math.hypot(m[o], m[o + 1], m[o + 2]), sy = Math.hypot(m[o + 4], m[o + 5], m[o + 6]), sz = Math.hypot(m[o + 8], m[o + 9], m[o + 10]);
      if (near(sx, 0.55) && near(sy, 0.1) && near(sz, 0.3)) found.push({ i, x: m[o + 12], y: m[o + 13], z: m[o + 14], on: true });
    }
    if (!found.length) return;
    const per = SEG * 3 * 2, pos = new Float32Array(found.length * per * 3), col = new Float32Array(found.length * per * 3);
    found.forEach((h, n) => {
      const gy = ctx.physics.heightAt(h.x, h.z) + 0.04, R = 3.2, top = h.y - 0.08;
      let o = n * per * 3;
      const push = (x, y, z, c) => { pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; col[o] = 1.0 * c * k; col[o + 1] = 0.68 * c * k; col[o + 2] = 0.32 * c * k; o += 3; };
      for (let s = 0; s < SEG; s++) {
        const a0 = (s / SEG) * Math.PI * 2, a1 = ((s + 1) / SEG) * Math.PI * 2;
        const x0 = h.x + Math.cos(a0) * R, z0 = h.z + Math.sin(a0) * R, x1 = h.x + Math.cos(a1) * R, z1 = h.z + Math.sin(a1) * R;
        push(h.x, top, h.z, 0.07); push(x0, gy + 0.1, z0, 0.0); push(x1, gy + 0.1, z1, 0.0);      // soft cone (bright at the lamp, fading out)
        push(h.x, gy, h.z, 0.24); push(x0, gy, z0, 0.0); push(x1, gy, z1, 0.0);                    // warm pool on the ground
      }
      h.n = n; h.per = per;
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    mesh.frustumCulled = false; mesh.name = 'city-lightcones'; mesh.renderOrder = 4;
    ctx.scene.add(mesh);
    heads = found;
  }

  return {
    /** Build the cones right away (match-start warm-up draws them once, so the first dusk frame does not compile their material). */
    prime() {
      if (built) return;
      const glow = ctx.scene.getObjectByName('destruct-cglow');
      if (glow && glow.count > 0) { built = true; build(glow); }
    },
    update(dt) {
      if (!built) {
        warm += dt;
        if (warm < 0.7) return;
        const glow = ctx.scene.getObjectByName('destruct-cglow');
        if (!glow || glow.count < 1) { warm = 0; return; }
        built = true; build(glow);
        return;
      }
      if (!mesh) return;
      t += dt;
      if (t < 1.5) return;
      t = 0;
      const glow = ctx.scene.getObjectByName('destruct-cglow');
      if (!glow) return;
      const m = glow.instanceMatrix.array, col = mesh.geometry.attributes.color;
      let dirty = false;
      for (const h of heads) {
        if (!h.on) continue;
        const o = h.i * 16;
        if (Math.abs(m[o + 12] - h.x) < 0.5 && Math.abs(m[o + 14] - h.z) < 0.5 && Math.abs(m[o + 13] - h.y) < 0.5 && m[o] !== 0) continue;
        h.on = false; dirty = true;                                  // lamp shot down / fell: switch its cone off
        col.array.fill(0, h.n * h.per * 3, (h.n + 1) * h.per * 3);
      }
      if (dirty) col.needsUpdate = true;
    },
  };
}
