// Park, river-bank and winter detail (berlin-park / berlin-spree / berlin-winter), part of b-city-detail.js. Visual only.
// detail keys: beds [[x,z]] (flower beds), picnics [[x,z,rot]], signs [[x,z,rot]], moor [[x,z]] (mooring bollards),
// meadow n (wild flowers + tall grass scattered over the lawn), rings [[x,z,rot]] (life-ring posts), poles [[x,z]] (lamp posts on the bridge deck), snowmen [[x,z]], drifts n (snow banks per facade).
import * as THREE from 'three';
import { CITY } from '../world/layout.js';

const BLOSSOM = [[0.95, 0.2, 0.25], [0.98, 0.85, 0.2], [0.75, 0.35, 0.9], [0.96, 0.96, 0.92], [0.98, 0.5, 0.15]];
const BLANKET = [[0.85, 0.2, 0.2], [0.25, 0.45, 0.8], [0.9, 0.8, 0.3], [0.3, 0.65, 0.4]];
const WHITE = [1.6, 1.65, 1.7];
const _o = new THREE.Vector3(), _dn = new THREE.Vector3(0, -1, 0);

export function addNatureDetail(K) {
  const { H, D, R, free, c, S, low } = K;
  if (D.beds) for (const [x, z] of D.beds) {
    if (!free(x, z)) continue;
    const col = K.pick(BLOSSOM);
    for (let i = 0; i < (low ? 3 : 6); i++) {
      const a = (i / 6) * 6.28 + R(), r = 0.3 + R() * 0.7;
      H.green(x + Math.cos(a) * r, z + Math.sin(a) * r, 0.5 + R() * 0.3, 0.35 + R() * 0.25, [0.8, 1.0, 0.65]);
      if (!low) { const o = H.here('bloom', x + Math.cos(a) * r, z + Math.sin(a) * r, 0); H.part(o, 'cplaster', 'plaster', [0, 0.36 + R() * 0.12, 0], [0.16, 0.1, 0.16], c(col, 0.9 + R() * 0.2)); }
    }
  }
  if (D.meadow) {                                                                                 // flowers and tall grass in the lawn (not on the paths)
    const L = (CITY.lawn || [])[0], sq = CITY.SQUARES || [];
    for (let i = 0, n = low ? D.meadow >> 2 : D.meadow; L && i < n; i++) {
      const x = L.x0 + R() * (L.x1 - L.x0), z = L.z0 + R() * (L.z1 - L.z0);
      if (sq.some((q) => x > q.x0 - 1 && x < q.x1 + 1 && z > q.z0 - 1 && z < q.z1 + 1) || !free(x, z)) continue;
      H.green(x, z, 0.35 + R() * 0.3, 0.4 + R() * 0.4, [0.8, 1.05, 0.6]);
      if (!low && R() < 0.55) { const o = H.here('bloom', x + 0.1, z, 0); H.part(o, 'cplaster', 'plaster', [0, 0.42 + R() * 0.25, 0], [0.11, 0.08, 0.11], c(K.pick(BLOSSOM), 0.9 + R() * 0.2)); }
    }
  }
  if (D.picnics && !low) for (const [x, z, rot] of D.picnics) {
    if (!free(x, z)) continue;
    const o = H.here('picnic', x, z, rot);
    H.part(o, 'cplaster', 'plaster', [0, 0.02, 0], [2.0, 0.025, 1.6], c(K.pick(BLANKET)));
    H.part(o, 'wood', 'wood', [0.3, 0.14, 0.2], [0.42, 0.24, 0.3], c([0.75, 0.55, 0.35]));
    H.part(o, 'cplaster', 'plaster', [-0.5, 0.06, -0.3], [0.5, 0.07, 0.4], c([0.95, 0.95, 0.9]));
  }
  if (D.signs) for (const [x, z, rot] of D.signs) {
    if (!free(x, z)) continue;
    const o = H.here('infosign', x, z, rot);
    for (const s of [-1, 1]) H.part(o, 'cmetal', 'metal', [s * 0.65, 0.7, 0], [0.07, 1.4, 0.07], c([0.2, 0.3, 0.22]));
    H.part(o, 'cmetal', 'metal', [0, 1.3, 0.02], [1.5, 0.9, 0.05], c([0.1, 0.35, 0.2]));
    H.part(o, 'cplaster', 'plaster', [0, 1.3, 0.055], [1.3, 0.7, 0.01], c([0.92, 0.92, 0.85]));
  }
  if (D.moor) for (const [x, z] of D.moor) {
    const o = H.here('mooring', x, z, 0);
    H.part(o, 'drum', 'metal', [0, 0.22, 0], [0.3, 0.44, 0.3], c([0.1, 0.1, 0.11]));
    H.part(o, 'drum', 'metal', [0, 0.46, 0], [0.4, 0.08, 0.4], c([0.1, 0.1, 0.11]));
  }
  if (D.rings) for (const [x, z, rot] of D.rings) {
    const o = H.here('lifering', x, z, rot);
    H.part(o, 'cmetal', 'metal', [0, 0.65, 0], [0.06, 1.3, 0.06], c([0.85, 0.85, 0.85]));
    H.part(o, 'drum', 'metal', [0, 1.1, 0.12], [0.7, 0.1, 0.7], c([0.9, 0.12, 0.1]), { rot: [Math.PI / 2, 0, 0] });
    H.part(o, 'drum', 'metal', [0, 1.1, 0.13], [0.72, 0.07, 0.72], c([0.95, 0.95, 0.92]), { rot: [Math.PI / 2, 0, 0.0] });
    H.part(o, 'drum', 'metal', [0, 1.1, 0.15], [0.3, 0.1, 0.3], c([0.4, 0.4, 0.4]), { rot: [Math.PI / 2, 0, 0] });
  }
  if (D.poles) for (const [x, z] of D.poles) {                                                    // on the bridge deck: stand on whatever is below
    _o.set(x, S.physics.heightAt(x, z) + 30, z);
    const hit = S.physics.raycast(_o, _dn, 60, { terrain: false, colliders: true, actors: false });
    if (!hit) continue;
    const o = S.obj('bridgelamp', { x, z, rot: 0 }, hit.point.y);
    H.part(o, 'cmetal', 'metal', [0, 2.3, 0], [0.12, 4.6, 0.12], c([0.16, 0.2, 0.18]));
    H.part(o, 'cglow', 'metal', [0, 4.6, 0], [0.4, 0.12, 0.4], { r: 1.0 * K.glow, g: 0.86 * K.glow, b: 0.62 * K.glow });
  }
  if (D.snowmen) for (const [x, z] of D.snowmen) {
    if (!free(x, z)) continue;
    const o = H.here('snowman', x, z, R() * 6.28), w = c(WHITE);
    H.part(o, 'drum', 'plaster', [0, 0.3, 0], [0.95, 0.6, 0.95], w);
    H.part(o, 'drum', 'plaster', [0, 0.85, 0], [0.7, 0.5, 0.7], w);
    H.part(o, 'drum', 'plaster', [0, 1.3, 0], [0.5, 0.4, 0.5], w);
    H.part(o, 'cmetal', 'metal', [0, 1.3, 0.3], [0.06, 0.06, 0.3], c([1.0, 0.45, 0.05]));          // carrot
    for (const s of [-1, 1]) H.part(o, 'cmetal', 'metal', [s * 0.1, 1.4, 0.25], [0.05, 0.05, 0.03], c([0.03, 0.03, 0.03]));
    H.part(o, 'cplaster', 'plaster', [0, 1.1, 0], [0.58, 0.08, 0.58], c([0.8, 0.12, 0.1]));        // scarf
    H.part(o, 'drum', 'metal', [0, 1.58, 0], [0.4, 0.2, 0.4], c([0.06, 0.06, 0.07]));              // hat
  }
  if (D.drifts) for (const o of S.objs.filter((b) => b.type === 'apt')) {
    const { w, d } = o.p;
    for (const s of [1, -1]) for (let i = 0; i < D.drifts; i++) {
      const lx = (R() - 0.5) * (w - 3), wp = o.toWorld(lx, 0, s * (d / 2 + 0.9));
      if (!free(wp.x, wp.z)) continue;
      const b = H.here('drift', wp.x, wp.z, o.yaw), len = 1.8 + R() * 2.4;
      H.part(b, 'cpanel', 'concrete', [0, 0.12, 0], [len, 0.26, 0.9 + R() * 0.3], c(WHITE), { hp: 200 });
      H.part(b, 'cpanel', 'concrete', [R() - 0.5, 0.28, 0], [len * 0.55, 0.16, 0.6], c(WHITE, 1.05), { hp: 200 });
    }
  }
}
