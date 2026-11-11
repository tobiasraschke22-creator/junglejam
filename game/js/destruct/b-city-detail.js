// Extra street detail for the Berlin variants, driven by CITY.detail (data lives in js/maps/<id>/detail.js). Built after the
// clutter (b-city-clutter.js hands over its helpers H = { here, part, green, litter, R }), only into EXISTING instanced pools
// (cmetal, cplaster, cpanel, cglow, drum, wood, cgreen ...) so the draw call count does not grow. Everything is visual only
// (no colliders, low and thin) and a spot is skipped when something solid is already there (ray from above).
// detail keys handled here: puddles, litter, bikes, festoon, weeds, edging; the rest in -site / -nature / -street (facade extras: b-city-decor-extra.js).
import * as THREE from 'three';
import { CITY } from '../world/layout.js';
import { buildBike } from './b-city-bike.js';
import { addSiteDetail } from './b-city-detail-site.js';
import { addNatureDetail } from './b-city-detail-nature.js';
import { addStreetDetail } from './b-city-detail-street.js';

const _q = new THREE.Quaternion(), _z = new THREE.Vector3(0, 0, 1), _d = new THREE.Vector3(), _dn = new THREE.Vector3(0, -1, 0), _o = new THREE.Vector3();
export const rgbOf = (a, k = 1) => ({ r: a[0] * k, g: a[1] * k, b: a[2] * k });
// A/B switch for measurements: ?nodet=1 leaves out the second detail wave (keys below + facade extras)
export const NODET = typeof location !== 'undefined' && /[?&]nodet=1\b/.test(location.search);
const NEW_KEYS = ['manholes', 'doorpots', 'slush', 'lampsnow', 'tracks', 'pbins', 'bags', 'chalk', 'cafe', 'barrows', 'rebar', 'notices', 'lights', 'ruts', 'meadow', 'boxes', 'damage'];
const GLOW = { night: 3.2, dusk: 1.7 };

export function addCityDetail(S, H0) {
  const D = CITY.detail;
  if (!D) return;
  if (NODET) for (const k of NEW_KEYS) delete D[k];
  // A pool that has no instance in this region yet would become one more draw call: such pieces go into cmetal instead.
  const H = { ...H0, part: (o, pool, ...rest) => { const P = S.pools[S.poolKey(pool, o)]; return H0.part(o, P && P.n > 0 ? pool : 'cmetal', ...rest); } };
  const R = H.R, low = S.ctx.quality?.key === 'low', P = S.physics;
  const free = (x, z) => { _o.set(x, P.heightAt(x, z) + 30, z); return !P.raycast(_o, _dn, 60, { terrain: false, colliders: true, actors: false }); };
  /** Thin box from A to B (world points) as one part of `o` (o is placed at the middle of the run, parts use world y). */
  const seg = (o, A, B, th, pool, mat, tn) => {
    _d.set(B.x - A.x, B.y - A.y, B.z - A.z); const l = _d.length(); _d.normalize(); _q.setFromUnitVectors(_z, _d);
    H.part(o, pool, mat, [(A.x + B.x) / 2 - o.x, (A.y + B.y) / 2, (A.z + B.z) / 2 - o.z], [th, th, l], tn, { q: _q.clone(), hp: 10 });
  };
  const green = (x, z, w, h, tn) => { if (CITY.clutter?.green === false) return; H.part(H.here('green', x, z, R() * 6.28), 'cgreen', 'leaf', [0, 0.02, 0], [w, h, w], rgbOf(tn), { hp: 1e9 }); };   // pool-safe version of the clutter's green()
  const K = { S, H, D, R, low, free, seg, green, glow: GLOW[S.ctx.settings?.timeOfDay] || 0.3, c: rgbOf, pick: (a) => a[Math.floor(R() * a.length) % a.length] };

  if (D.puddles) puddles(K, D.puddles);
  if (D.litter) for (const [x0, x1, z0, z1, n] of D.litter) for (let i = 0; i < n; i++) {
    const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0);
    if (free(x, z)) H.litter(x, z, 0.7, 1 + Math.floor(R() * 2));
  }
  if (D.bikes && !low) for (const [x, z, rot, lean = 0.22] of D.bikes) {
    const o = H.here('bike', x, z, rot); buildBike(S, o, R, lean + R() * 0.05);
  }
  if (D.festoon && !low) for (const f of D.festoon) festoon(K, ...f);
  if (D.weeds) for (const [x0, z0, x1, z1, n] of D.weeds) for (let i = 0; i < (low ? n >> 1 : n); i++) {
    const t = R(); green(x0 + (x1 - x0) * t + (R() - 0.5) * 0.5, z0 + (z1 - z0) * t + (R() - 0.5) * 0.5, 0.3 + R() * 0.4, 0.2 + R() * 0.3, K.pick(GREEN));
  }
  if (D.edging) for (const e of D.edging) edging(K, ...e);
  addSiteDetail(K);
  addNatureDetail(K);
  addStreetDetail(K);
}

const GREEN = [[0.85, 1.0, 0.7], [0.7, 0.95, 0.6], [1.05, 1.0, 0.6], [0.6, 0.85, 0.55], [0.95, 1.05, 0.75]];

/** Flat reflective puddles (dark glossy boxes catch the sky probe of the metal material); winter: pale ice patches. */
function puddles(K, cfg) {
  const { H, R, free, c, low } = K, ice = CITY.snow > 0, n = low ? Math.ceil(cfg.n / 2) : cfg.n;
  for (let i = 0, tries = 0; i < n && tries < n * 6; tries++) {
    const [x0, x1, z0, z1] = K.pick(cfg.rects), x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0);
    if (!free(x, z) || !free(x + 1.2, z) || !free(x - 1.2, z)) continue;
    i++;
    const o = H.here('puddle', x, z, R() * 6.28), w = 1.3 + R() * 1.9, d = 0.8 + R() * 1.0;
    const tn = ice ? c([0.78, 0.9, 1.0]) : c(cfg.tint || [0.09, 0.11, 0.15], 0.85 + R() * 0.3);
    H.part(o, 'cmetal', 'metal', [0, 0.03, 0], [w, 0.012, d], tn, { hp: 1e9 });
    H.part(o, 'cmetal', 'metal', [w * 0.32, 0.03, d * 0.28], [w * 0.55, 0.012, d * 0.7], tn, { hp: 1e9, rot: [0, 0.7, 0] });
  }
}

/** String of warm bulbs on a sagging wire between two points (hof: across the yards, lights up at dusk / night). */
function festoon(K, x0, z0, x1, z1, y, sag = 1.1) {
  const { S, H, seg, c } = K, len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(4, Math.round(len / 1.3));
  const o = S.obj('festoon', { x: (x0 + x1) / 2, z: (z0 + z1) / 2, rot: 0 }, 0);
  const at = (t) => ({ x: x0 + (x1 - x0) * t, y: y - sag * 4 * t * (1 - t), z: z0 + (z1 - z0) * t });
  const wire = c([0.05, 0.05, 0.05]);
  for (let i = 0; i < n; i++) seg(o, at(i / n), at((i + 1) / n), 0.02, 'cmetal', 'metal', wire);
  for (let i = 1; i < n; i++) {
    const p = at(i / n), k = K.glow;
    H.part(o, 'cglow', 'metal', [p.x - o.x, p.y - 0.1, p.z - o.z], [0.13, 0.13, 0.13], { r: 1.0 * k, g: 0.8 * k, b: 0.45 * k }, { hp: 10 });
  }
}

/** Low kerb / coping strip from (x0,z0) to (x1,z1), width w, height h (cpanel, pale stone). */
function edging(K, x0, z0, x1, z1, w = 0.2, h = 0.1) {
  const { H, R, c } = K, len = Math.hypot(x1 - x0, z1 - z0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  const o = H.here('edging', mx, mz, Math.atan2(-(z1 - z0), x1 - x0));
  const n = Math.max(1, Math.round(len / 4));
  for (let i = 0; i < n; i++) H.part(o, 'cpanel', 'concrete', [-len / 2 + (i + 0.5) * (len / n), h / 2 - 0.01, 0], [len / n - 0.04, h, w], c([0.82, 0.8, 0.76], 0.9 + R() * 0.15), { hp: 200 });
}
