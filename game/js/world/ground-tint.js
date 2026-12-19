// Ground colour map for big maps (Bauplan 19 E6a, map hook FEATURES.groundTint = { res, fn }): the map paints its land cover (forest floor, heath,
// fields, meadows, shores) into one RGBA texture over the whole map (res x res, ~3 m per texel at 1024). terrain-shader.js blends it over the
// grass / soil layers only (roads, rock, mud and pads keep their own colour). fn(x, z, h, ny, rgba) fills rgba = [r, g, b, a] in 0..1; the
// colour is a linear albedo, a = how strongly it replaces the splat grass colour.
import * as THREE from 'three';

/** g = physics height grid ({ data, n, step, half }), cfg = { res, fn }. Returns the DataTexture (world xz / size + 0.5 = uv). */
export function createGroundTint(g, cfg) {
  const res = cfg.res, size = g.half * 2, n = g.n, gs = g.step || 1, data = new Uint8Array(res * res * 4), px = [0, 0, 0, 0];
  const at = (x, z) => g.data[Math.min(n - 1, Math.max(0, Math.round((z + g.half) / gs))) * n + Math.min(n - 1, Math.max(0, Math.round((x + g.half) / gs)))];
  for (let j = 0; j < res; j++) {
    const z = (j + 0.5) / res * size - g.half;
    for (let i = 0; i < res; i++) {
      const x = (i + 0.5) / res * size - g.half, h = at(x, z), d = 3;
      const ny = 2 * d / Math.hypot(at(x - d, z) - at(x + d, z), 2 * d, at(x, z - d) - at(x, z + d));
      cfg.fn(x, z, h, ny, px);
      const o = (j * res + i) * 4;
      data[o] = px[0] * 255; data[o + 1] = px[1] * 255; data[o + 2] = px[2] * 255; data[o + 3] = px[3] * 255;
    }
  }
  const tex = new THREE.DataTexture(data, res, res, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}
