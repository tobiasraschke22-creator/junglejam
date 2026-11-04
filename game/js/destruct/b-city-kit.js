// Small helper for the map-specific city props (b-city-yard / -park / -site / -river): an object standing on the ground
// plus short part / cell / link shortcuts. `base` can be [r,g,b] multipliers (jittered) or a ready { r, g, b } tint.
import * as THREE from 'three';
import { groundRange, tint } from './util.js';

export const col = (hex) => { const c = new THREE.Color(hex); return { r: c.r, g: c.g, b: c.b }; };

/** y = fixed base height (e.g. water level); otherwise the lowest ground under the footprint (hx, hz half sizes). */
export function kit(S, p, rnd, type, hx, hz, y = null) {
  const obj = S.obj(type, p, (y ?? groundRange(S.physics, p.x, p.z, hx, hz, p.rot || 0).min) - 0.02);
  const part = (pool, at, size, hp, mat, base, o = {}) => S.part(obj, {
    pool, at, size, hp, mat, tint: Array.isArray(base) ? tint(rnd, base, o.jit ?? 0.08) : base, frag: o.frag ?? 1, rot: o.rot, q: o.q, kind: o.kind || '', hide: o.hide,
  });
  const cell = (parts, o) => S.cell(obj, Array.isArray(parts) ? parts : [parts], o);
  /** Part + collider cell in one go. */
  const solid = (pool, at, size, hp, mat, base, o = {}) => { const q = part(pool, at, size, hp, mat, base, o); cell(q, { material: o.cellMat || mat }); return q; };
  return { obj, part, cell, solid, link: S.link };
}
