// Gebirge structures built into the world (world/index.js, before the vegetation): the timber road bridge at the Talbruecke flag and
// the power line (steel tube pylons with a crossarm, wires as one line mesh) running down the central valley.
import * as THREE from 'three';
import { ExtraKit } from '../../world/extras-kit.js';
import { RIVER, FLAGS } from './plan.js';
import { spread } from './villages.js';
import { buildDecorHard } from './decor-hard.js';
import { AIRFIELDS } from './airfields.js';
import { afWorld } from '../airfield.js';

const riverX = (z) => RIVER.baseX + RIVER.amp * Math.sin(z / RIVER.period);
const STEEL = [0.42, 0.45, 0.5];

/** Timber road bridge over the river along x at the Talbruecke flag: plank deck 5 m wide, rails (cover), stone piers, steps to the banks. */
function bridge(k) {
  const f = FLAGS[2], z0 = f.z, x0 = riverX(z0);
  const half = 16, top = Math.max(k.h(x0 - half, z0), k.h(x0 + half, z0)) + 0.55;     // deck top just above the higher bank
  const WD = [0.95, 0.82, 0.68];
  k.box('wood', x0, top - 0.3, z0, half, 0.3, 2.6, 0, { tint: WD });
  for (const s of [-1, 1]) {
    k.box('wood', x0, top + 0.5, z0 + s * 2.4, half, 0.5, 0.12, 0, { tint: [0.85, 0.72, 0.6] });             // solid plank rails (cover)
    for (let i = -4; i <= 4; i++) k.cyl('wood', x0 + i * 3.6, top, z0 + s * 2.4, top + 1.15, 0.1, { sides: 6, noCol: true });
    for (const e of [-1, 1]) k.cyl('stone', x0 + e * 7, k.h(x0 + e * 7, z0) - 1, z0 + s * 1.6, top - 0.58, 0.6, { tint: [0.9, 0.85, 0.75], sides: 8 });   // piers on the banks
  }
  for (const e of [-1, 1]) {                                                          // steps from the deck down to the ground
    for (let i = 1; i <= 3; i++) {
      const sx = x0 + e * (half + i * 1.1), ground = k.h(sx, z0), stepTop = top - i * 0.3;
      if (stepTop <= ground + 0.02) break;
      k.box('wood', sx, (stepTop + ground - 0.4) / 2, z0, 0.55, (stepTop - ground + 0.4) / 2, 2.6, 0, { tint: WD });
    }
  }
  k.keep(x0, z0, 5); k.keep(x0 - 10, z0, 4); k.keep(x0 + 10, z0, 4);
}

/** Power line: pylons beside the river every ~60 m (only on flat ground) + three sagging wires between neighbours. */
function powerLine(k) {
  const spots = [];
  for (let z = -170; z <= 170; z += 60) {
    for (let t = 0; t < 8; t++) {                                                        // look a bit along the line for a flat spot
      const zz = z + (t % 2 ? 1 : -1) * Math.ceil(t / 2) * 4, x = riverX(zz) + 26 + (zz < -60 ? 6 : 0);
      if (spread(x, zz, 1.6, 1.6, 0) < 0.7 && Math.abs(x) < 215) { spots.push([x, zz]); break; }
    }
  }
  const H = 17, arm = 3.4, tips = [];
  for (const [x, z] of spots) {
    const y = k.h(x, z);
    k.cyl('stone', x, y - 0.5, z, y + H, 0.55, { r1: 0.2, sides: 8, tint: STEEL, vrep: 6 });
    k.box('stone', x, y + H - 1.2, z, arm, 0.14, 0.14, 0, { tint: STEEL, noCol: true });
    k.box('stone', x, y + H - 4.4, z, arm * 0.8, 0.12, 0.12, 0, { tint: STEEL, noCol: true });
    tips.push([[x - arm, y + H - 1.2, z], [x, y + H + 0.2, z], [x + arm, y + H - 1.2, z]]);
    k.keep(x, z, 3);
  }
  const pos = [];
  for (let i = 0; i + 1 < tips.length; i++) {
    for (let w = 0; w < 3; w++) {
      const a = tips[i][w], b = tips[i + 1][w], n = 10, sag = 1.6;
      for (let s = 0; s < n; s++) {
        const p = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u];
        pos.push(...p(s / n), ...p((s + 1) / n));
      }
    }
  }
  if (!pos.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const line = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x1c1c1e }));
  line.frustumCulled = false;
  k.add(line);
}

/** Runways (Bauplan 19 E9): grey slab on the levelled strip with edge lines, dashed centre line and threshold bars (visual only, the terrain carries). */
function runways(k) {
  const P = {};
  const bar = (F, a, b, hx, hz, y, tint) => { afWorld(F, a, b, P); k.box('stone', P.x, F.height + y, P.z, hx, 0.02, hz, F.yaw, { tint, noCol: true }); };
  for (const F of AIRFIELDS) {
    if (F.height == null) continue;
    bar(F, 0, 0, F.width / 2, F.len / 2, 0.03, [0.3, 0.3, 0.32]);
    for (const s of [-1, 1]) bar(F, 0, s * (F.width / 2 - 0.9), 0.14, F.len / 2 - 2, 0.06, [0.9, 0.9, 0.86]);
    for (let a = -F.len / 2 + 14; a < F.len / 2 - 8; a += 18) bar(F, a, 0, 0.28, 4, 0.06, [0.92, 0.92, 0.88]);
    for (const e of [-1, 1]) for (let b = -9; b <= 9; b += 3) bar(F, e * (F.len / 2 - 5), b, 0.45, 2.6, 0.06, [0.92, 0.92, 0.88]);
    afWorld(F, 0, 0, P); k.keep(P.x, P.z, 8);
  }
}

export function buildExtras(ctx, mats) {
  const k = new ExtraKit(ctx, mats);
  bridge(k);
  powerLine(k);
  buildDecorHard(k);
  runways(k);
  return k.finish();
}
