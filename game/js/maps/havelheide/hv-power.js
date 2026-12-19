// Havelheide high-voltage line (Bauplan 19 E6 b): tapered steel pylons with two crossarms along sites.js POWER_LINE (positions: settlements.js
// PYLONS, every ~170 m) and three sagging wires per span as ONE line mesh. Pylons in water are skipped (the wires still span them).
import * as THREE from 'three';
import { PYLONS } from './settlements.js';
import { wetAt } from './hv-place.js';
import { STEEL } from './hv-kit.js';

const H = 30, ARM = 5.5;

export function buildPower(k) {
  const tips = [];
  PYLONS.forEach(([x, z], i) => {
    const a = PYLONS[Math.max(0, i - 1)], b = PYLONS[Math.min(PYLONS.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
    const y = k.h(x, z);
    if (!wetAt(x, z, 2)) {
      k.cyl('stone', x, y - 0.5, z, y + H, 0.7, { r1: 0.25, sides: 6, tint: STEEL, vrep: 8 });
      k.box('stone', x, y + H - 1.2, z, ARM, 0.15, 0.15, Math.atan2(-nz, nx), { tint: STEEL, noCol: true });
      k.box('stone', x, y + H - 6, z, ARM * 0.75, 0.13, 0.13, Math.atan2(-nz, nx), { tint: STEEL, noCol: true });
      k.keep(x, z, 4);
    }
    tips.push([[x - nx * ARM, y + H - 1.2, z - nz * ARM], [x, y + H + 0.3, z], [x + nx * ARM, y + H - 1.2, z + nz * ARM]]);
  });
  const pos = [];
  for (let i = 0; i + 1 < tips.length; i++) {
    for (let w = 0; w < 3; w++) {
      const a = tips[i][w], b = tips[i + 1][w], n = 12, sag = 3.2;
      const p = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u];
      for (let s = 0; s < n; s++) pos.push(...p(s / n), ...p((s + 1) / n));
    }
  }
  if (!pos.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const line = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x1c1c1e }));
  line.frustumCulled = false; line.name = 'power-line';
  k.add(line);
}
