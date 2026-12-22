// Shared meshes of the streamed vegetation (world/veg-stream.js): one InstancedMesh per plant kind for the near ring (models: veg-kinds.js) and
// crossed-card impostors with a painted silhouette for the far band (one mesh per silhouette group 'conifer' / 'broad'). One draw call each.
import * as THREE from 'three';
import { coniferGeometry, pineGeometry, birchGeometry, oakGeometry, shrubGeometry, reedGeometry, reedTexture, broadTexture } from './veg-kinds.js';
import { CARD_TREES, atlas, cardMaterial } from './veg-trees.js';
import { bakeFar } from './veg-far-bake.js';
import { heatherGeometry, heatherTexture, tuftGeometry, tuftTexture } from './veg-cover-kinds.js';

export const TREE_H = 14, TREE_R = 3.3;   // unit tree of the E4 default kind: height and crown radius (m)

/** Two crossed cards of the unit tree (1 wide, 1 high, base at y = 0), normals up so they light like the ground. */
export function farTreeGeometry() {
  const p = [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0, 0, 0, -0.5, 0, 0, 0.5, 0, 1, 0.5, 0, 1, -0.5];
  const uv = [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(24).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  return geo;
}

/** Silhouette of a conifer (alpha-tested): stacked ragged tiers, darker towards the bottom of every tier. */
function silhouetteTexture() {
  const W = 64, H = 128, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  g.fillStyle = '#4a3624'; g.fillRect(W / 2 - 2, H * 0.72, 4, H * 0.28);                     // trunk
  const tiers = [[0.62, 0.34, 0.46], [0.42, 0.3, 0.37], [0.2, 0.26, 0.28], [0.02, 0.2, 0.18]];
  for (const [top, hh, hw] of tiers) {
    const y0 = H * (top + hh), y1 = H * top, hw2 = W * hw;
    const grad = g.createLinearGradient(0, y1, 0, y0);
    grad.addColorStop(0, '#2d4a2a'); grad.addColorStop(1, '#15301a');
    g.fillStyle = grad;
    g.beginPath(); g.moveTo(W / 2, y1);
    for (let k = 1; k <= 6; k++) g.lineTo(W / 2 + hw2 * (k / 6) * (0.8 + rnd() * 0.3), y1 + (y0 - y1) * (k / 6) + rnd() * 3);
    g.lineTo(W / 2, y0 + 2);
    for (let k = 6; k >= 1; k--) g.lineTo(W / 2 - hw2 * (k / 6) * (0.8 + rnd() * 0.3), y1 + (y0 - y1) * (k / 6) + rnd() * 3);
    g.closePath(); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

const NEAR = { conifer: coniferGeometry, pine: pineGeometry, birch: birchGeometry, oak: oakGeometry, shrub: shrubGeometry, reed: reedGeometry, heather: heatherGeometry, tuft: tuftGeometry };
const CARD_TEX = { reed: reedTexture, heather: heatherTexture, tuft: tuftTexture };   // alpha-tested card kinds (E13: heather / tuft = ground cover)

function prepare(m, cap) {
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
  m.instanceColor.setUsage(THREE.DynamicDrawUsage);
  m.frustumCulled = false; m.count = 0; m.castShadow = false; m.receiveShadow = false;
  return m;
}

/**
 * kinds = [{ geo, far, capNear, capClose }, ...]; far = silhouette group 'conifer' / 'broad', 'bake' (picture of the card tree itself) or null.
 * Returns { nears: [InstancedMesh per kind], closes: [detailed InstancedMesh with shadows | null per kind], fars: { group: InstancedMesh } }.
 */
export function createKindMeshes(ctx, kinds, capFar) {
  const low = ctx.quality.key === 'low', closes = kinds.map(() => null), maps = {};
  const nears = kinds.map((k, i) => {
    const card = CARD_TREES[k.geo];
    if (card) {
      const map = (maps[card.look] ??= atlas(card.look, low)), mat = cardMaterial(map, { clock: low ? null : ctx.canopyClock });
      const m = prepare(new THREE.InstancedMesh(card.geo(1), mat, k.capNear), k.capNear), c = prepare(new THREE.InstancedMesh(card.geo(0), mat, k.capClose), k.capClose);
      m.name = 'veg-near-' + k.geo; c.name = 'veg-close-' + k.geo;
      c.castShadow = c.receiveShadow = !!ctx.quality.shadows;
      closes[i] = c;
      if (k.far === 'bake') { k.baked = bakeFar(ctx.renderer, c.geometry, map); k.unitR = k.baked.unitR; k.unitH = k.baked.unitH; k.far = k.geo; }
      return m;
    }
    const mat = CARD_TEX[k.geo] ? new THREE.MeshLambertMaterial({ map: CARD_TEX[k.geo](), alphaTest: 0.4, side: k.cover ? THREE.FrontSide : THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ vertexColors: true });
    const m = prepare(new THREE.InstancedMesh(NEAR[k.geo](low), mat, k.capNear), k.capNear);
    m.name = 'veg-near-' + k.geo;
    if (CARD_TEX[k.geo]) m.receiveShadow = !!ctx.quality.shadows;   // tufts in the shade must not glow
    return m;
  });
  const fars = {};
  for (const k of kinds) {
    if (!k.far || fars[k.far]) continue;
    const tex = k.baked ? k.baked.tex : k.far === 'broad' ? broadTexture() : silhouetteTexture();
    const mat = k.baked ? cardMaterial(tex, { alphaTest: 0.42 }) : new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.45, side: THREE.DoubleSide });
    if (k.baked) { mat.vertexColors = false; mat.color.setScalar(0.8); }
    fars[k.far] = prepare(new THREE.InstancedMesh(farTreeGeometry(), mat, capFar), capFar);
    fars[k.far].name = 'veg-far-' + k.far;
  }
  return { nears, closes, fars };
}
