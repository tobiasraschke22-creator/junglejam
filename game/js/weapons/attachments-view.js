// Shows the chosen attachments on the first-person model: red dot / scope on the rail, suppressor / brake on the muzzle, bigger or
// quick magazine. Meshes are built once per weapon + option and re-parented; apply() swaps them when the weapon or the choice changes.
import * as THREE from 'three';
import { ANCHORS } from './attachments-anchors.js';
import { sightHeight, redDot, scopeTube, opticRing, suppressor, brake, speedTab, pouch, gripPad, SUPPRESSOR_LEN, BRAKE_LEN } from './attachments-parts.js';

export function createAttachView(M) {
  const cache = new Map();
  let active = [], magRef = null, optic = null, lift = 0;

  const memo = (key, make) => { let g = cache.get(key); if (!g) { g = make(); cache.set(key, g); } return g; };
  const put = (obj, parent) => { parent.add(obj); active.push([obj, parent]); };

  function clear() {
    for (const [obj, parent] of active) parent.remove(obj);
    active = [];
    if (magRef) magRef.scale.set(1, 1, 1);
    magRef = null;
    if (optic) optic.visible = true;
    optic = null; lift = 0;
  }

  function magBounds(mag) {
    const box = new THREE.Box3();
    mag.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox); } });
    return box;
  }

  /**
   * Put the attachments of `choice` ({ sight, barrel, mag }, null = none) on model `cur` of weapon `id`.
   * lineY = height of the sight line above the model origin (from the ADS pose). Returns how far the muzzle flash moves forward (m).
   */
  function apply(cur, id, choice, lineY) {
    clear();
    const a = ANCHORS[id];
    if (!a || !choice) return 0;
    if (choice.sight && a.rail) {
      const [ry, rz] = a.rail;
      if (choice.sight === 'scope' && a.ring) {
        const [y, z, r] = a.ring;
        const g = memo(id + '|ring', () => { const o = opticRing(M, r); o.position.set(0, y, z); return o; });
        put(g, cur.root);
      } else {
        const off = !!a.offset;
        const g = memo(id + '|' + choice.sight, () => {
          const o = choice.sight === 'scope' ? scopeTube(M, lineY - ry) : redDot(M, off ? 0.03 : lineY - ry);
          o.position.set(off ? 0.03 : 0, ry, rz);
          if (off) o.rotation.z = -0.55;
          return o;
        });
        put(g, cur.root);
        if (!off) { lift = ry + sightHeight(choice.sight, lineY - ry) - lineY; if (cur.optic) { optic = cur.optic; optic.visible = false; } }   // replaces the built-in sights
      }
    }
    let shift = 0;
    if (choice.barrel && cur.muzzle) {
      const sup = choice.barrel === 'suppressor';
      put(memo('muzzle|' + choice.barrel, () => (sup ? suppressor(M) : brake(M))), cur.muzzle);
      shift = sup ? SUPPRESSOR_LEN : BRAKE_LEN * 0.8;
    }
    if (choice.mag) {
      const fast = choice.mag === 'fast';
      if (a.pad) put(memo(id + '|pad' + choice.mag, () => gripPad(M, fast)), cur.root);
      else if (cur.mag) {
        if (!fast) { cur.mag.scale.set(1, 1.35, 1); magRef = cur.mag; }
        else put(memo(id + '|tab', () => speedTab(M, magBounds(cur.mag))), cur.mag);
      } else if (a.side) {
        put(memo(id + '|pouch' + choice.mag, () => { const o = pouch(M, fast); o.position.set(...a.side); return o; }), cur.root);
      }
    }
    return shift;
  }

  return { apply, clear, /** Mounted sight line above (+) / below the built-in one (m), for the aim pose. */ get lift() { return lift; } };
}
