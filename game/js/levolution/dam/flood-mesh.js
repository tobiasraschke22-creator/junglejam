// Water sheet of the flood: ONE mesh with a clone of the river material of world/water.js (same shader program, same
// shared uniforms: time, normals, sky, fog, ripples), only the colour is muddy. Geometry = ribbon over the valley
// rows; per vertex the height follows the row's surface and `aDepth` = surface - ground (the shader fades the
// water out where the ground is dry and draws foam at the shore). Hidden (no draw call) until the flood starts.
import * as THREE from 'three';

function floodMaterial(ctx) {
  const src = ctx.scene.getObjectByName('water')?.material;
  if (!src?.isShaderMaterial) {
    console.warn('[dam] no river water material found: plain flood fallback');
    return new THREE.MeshBasicMaterial({ color: 0x6a5a3c, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide });
  }
  const m = src.clone();
  for (const k in src.uniforms) m.uniforms[k] = src.uniforms[k];       // share everything the river updates
  m.uniforms.uDeep = { value: new THREE.Color(0x2b2519) };
  m.uniforms.uShallow = { value: new THREE.Color(0x6a5a3c) };
  return m;
}

/** rows: [{x, z, nx, nz}], nc = vertices across (odd), step = metres between them. */
export function createFloodMesh(ctx, rows, nc, step) {
  const ph = ctx.physics, n = rows.length, mid = (nc - 1) / 2, V = n * nc;
  const px = new Float32Array(V), pz = new Float32Array(V), pos = new Float32Array(V * 3), dep = new Float32Array(V);
  for (let j = 0; j < n; j++) for (let i = 0; i < nc; i++) {
    const v = j * nc + i, o = (i - mid) * step;
    px[v] = rows[j].x + rows[j].nx * o; pz[v] = rows[j].z + rows[j].nz * o;
    pos[v * 3] = px[v]; pos[v * 3 + 2] = pz[v];
  }
  const idx = new Uint32Array((n - 1) * (nc - 1) * 6);
  let t = 0;
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < nc - 1; i++) {
    const a = j * nc + i, b = a + 1, c = a + nc, d = c + 1;
    idx[t++] = a; idx[t++] = c; idx[t++] = b; idx[t++] = b; idx[t++] = c; idx[t++] = d;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aDepth', new THREE.BufferAttribute(dep, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const mesh = new THREE.Mesh(geo, floodMaterial(ctx));
  mesh.name = 'flood-water'; mesh.renderOrder = 5; mesh.frustumCulled = false; mesh.visible = false;
  ctx.scene.add(mesh);
  return {
    mesh,
    /** Y[j] = surface height of row j. Re-reads the ground (craters, felled objects do not matter, terrain does). */
    refresh(Y) {
      for (let j = 0; j < n; j++) for (let i = 0; i < nc; i++) {
        const v = j * nc + i;
        pos[v * 3 + 1] = Y[j];
        dep[v] = Math.max(0, Y[j] - ph.heightAt(px[v], pz[v]));
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.aDepth.needsUpdate = true;
    },
  };
}
