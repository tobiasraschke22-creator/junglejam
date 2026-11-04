// World reflection probe (medium/high only): a tiny PMREM of a gradient sky + dark ground + sun patch, tinted per
// map and time of day. Assigned per material (metal, glass, glossy paint) - NOT as scene.environment - so diffuse
// surfaces keep the existing hemisphere light (no double ambient) and no draw call or pass is added.
import * as THREE from 'three';

const P = {
  jungle: {
    day:   { top: [0.42, 0.62, 0.86], hor: [0.66, 0.78, 0.7],  gnd: [0.12, 0.17, 0.08], sun: [4.2, 3.6, 2.6], k: 1.0 },
    dusk:  { top: [0.26, 0.32, 0.55], hor: [0.9, 0.55, 0.38],  gnd: [0.1, 0.09, 0.06],  sun: [4.2, 2.0, 0.9], k: 0.8 },
    night: { top: [0.03, 0.05, 0.12], hor: [0.06, 0.1, 0.18],  gnd: [0.02, 0.03, 0.03], sun: [0.5, 0.6, 1.0], k: 0.5 },
  },
  berlin: {
    day:   { top: [0.5, 0.6, 0.74],   hor: [0.72, 0.76, 0.8],  gnd: [0.2, 0.2, 0.21],   sun: [3.2, 3.0, 2.6], k: 1.0 },
    dusk:  { top: [0.3, 0.34, 0.5],   hor: [0.85, 0.58, 0.46], gnd: [0.14, 0.13, 0.14], sun: [3.6, 1.9, 1.0], k: 0.8 },
    night: { top: [0.04, 0.06, 0.12], hor: [0.1, 0.13, 0.2],   gnd: [0.04, 0.05, 0.07], sun: [0.5, 0.6, 1.0], k: 0.55 },
  },
};

/** Returns { map, k } (texture + intensity scale) or null when unsupported. `sunDir` = normalised world sun direction. */
export function buildWorldEnv(renderer, mapId, tod, sunDir) {
  try {
    const p = (P[mapId] || P.jungle)[tod] || (P[mapId] || P.jungle).day;
    const sc = new THREE.Scene();
    const geo = new THREE.SphereGeometry(10, 24, 16);
    const pos = geo.attributes.position, n = pos.count, col = new Float32Array(n * 3);
    const c = new THREE.Color(), a = new THREE.Color(), b = new THREE.Color(), s = new THREE.Color(...p.sun);
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i) / 10, y = pos.getY(i) / 10, z = pos.getZ(i) / 10;
      if (y > 0) c.setRGB(...p.hor).lerp(a.setRGB(...p.top), Math.pow(y, 0.5));
      else c.setRGB(...p.hor).lerp(b.setRGB(...p.gnd), Math.min(1, -y * 3 + 0.35)); // soft horizon, dark floor
      const d = x * sunDir.x + y * sunDir.y + z * sunDir.z;
      if (d > 0.9) c.lerp(s, (d - 0.9) / 0.1);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    sc.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, toneMapped: false })));
    const pm = new THREE.PMREMGenerator(renderer);
    const rt = pm.fromScene(sc, 0.04);
    pm.dispose(); geo.dispose();
    return { map: rt.texture, k: p.k };
  } catch (e) {
    return null;
  }
}

/** Give glossy world materials the probe. `list` = [[material, intensity], ...]. No-op when env is null. */
export function applyWorldEnv(env, list) {
  if (!env) return;
  for (const [m, k] of list) { m.envMap = env.map; m.envMapIntensity = k * env.k; m.needsUpdate = true; }
}

const _cache = new Map();
/** Memoised buildWorldEnv: materials of the destructibles and the ground share ONE probe per map + time of day. */
export function getWorldEnv(renderer, mapId, tod, sunDir) {
  const key = `${mapId}|${tod}`;
  if (!_cache.has(key)) _cache.set(key, buildWorldEnv(renderer, mapId, tod, sunDir));
  return _cache.get(key);
}
