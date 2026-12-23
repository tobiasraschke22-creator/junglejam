// Stahlbauteile der Koralleninsel (FEATURES.steel): ein gemeinsamer Vorrat `steel` für Frachter, Container und Küstengeschütz.
import * as THREE from 'three';
import { Pool } from './pool.js';
import { unitBox } from './geoms.js';
import { patch, WALL_UV } from './materials.js';
import { tex } from './city-mat-tex.js';
import { fbm, clamp01, mix } from './noise.js';
import { applyWorldEnv } from '../render/envmap.js';
import { REGION_POOLS, REGION_N } from './core-mats.js';

/** Lack mit Roststellen, Laufspuren und einer Nietreihe; die Farbe kommt je Bauteil dazu. */
const paint = (aniso) => tex(256, 256, (u, v, o) => {
  const n = fbm(u, v, 5, 5, 4, 12), f = fbm(u, v, 48, 48, 2, 7), run = fbm(u, v, 26, 2, 3, 41);
  const rust = clamp01((n + (run - 0.5) * 0.5 - 0.56) * 5), k = 0.84 + (f - 0.5) * 0.22 - Math.max(0, run - 0.6) * 0.6;
  const rivet = (v < 0.02 && Math.abs((u * 12) % 1 - 0.5) < 0.2) ? 1.12 : v < 0.03 ? 0.9 : 1;
  o[0] = mix(236 * k * rivet, 170, rust * 0.75); o[1] = mix(236 * k * rivet, 104, rust * 0.75); o[2] = mix(232 * k * rivet, 62, rust * 0.75);
}, aniso);

export function addSteel(ctx, m, pools) {
  const low = ctx.quality?.key === 'low', map = paint(Math.min(4, ctx.renderer.capabilities.getMaxAnisotropy?.() || 1));
  const mat = patch(new THREE.MeshStandardMaterial({ map, roughness: 0.62, metalness: 0.25, ...(low ? {} : { bumpMap: map, bumpScale: 0.8 }) }), WALL_UV, 0.3);
  if (!low) applyWorldEnv(m.env, [[mat, 0.6]]);
  if (!REGION_POOLS.includes('steel')) REGION_POOLS.push('steel');
  for (let r = 0; r < REGION_N * REGION_N; r++) pools[`steel@${r}`] = new Pool(`steel@${r}`, unitBox(), mat, 24);
}
