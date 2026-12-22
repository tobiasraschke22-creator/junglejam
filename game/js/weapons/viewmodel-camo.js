// Camo on the first-person weapon: swaps colour / map of the shared body materials (metal, dark, polymer) for the active weapon.
// No new meshes or materials, so no extra draw calls. Wood, rubber, glass, hands stay as they are.
import { camoFor, cosmeticsVersion } from '../career/cosmetics.js';
import { camoTexture } from './camo-tex.js';

const BODY = ['metal', 'dark', 'polymer', 'tan'];

export function createCamo(M) {
  const orig = {};
  for (const k of BODY) { const m = M[k]; if (m) orig[k] = { map: m.map, c: m.userData.base.c.clone(), metal: m.metalness, rough: m.roughness }; }
  let key = '', ver = -1;
  return {
    /** Apply the camo of weapon `id` (cheap when nothing changed). Returns true when materials changed. */
    apply(id, shade = 1) {
      const v = cosmeticsVersion(), d = camoFor(id), k = d ? d.id : '';
      if (k === key && v === ver) return false;
      key = k; ver = v;
      for (const n of BODY) {
        const m = M[n], o = orig[n];
        if (!m || !o) continue;
        const b = m.userData.base;
        if (d) {
          m.map = camoTexture(d.pat);
          b.c.set(0xffffff);
          if (d.pat === 'gold') { m.metalness = 1; m.roughness = 0.28; } else { m.metalness = o.metal; m.roughness = o.rough; }
        } else { m.map = o.map; b.c.copy(o.c); m.metalness = o.metal; m.roughness = o.rough; }
        m.color.copy(b.c).multiplyScalar(shade);
        m.needsUpdate = true;
      }
      return true;
    },
  };
}
