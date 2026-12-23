// Leaf crowns and hedges of the city maps (pool `cleaf`): one unit geometry of leafy branch cards over an ellipsoid (radius 0.5), instanced and
// scaled per tree. As many triangles as the smooth ball it replaced; same painters as the forest trees (world/leaf-clumps.js).
import * as THREE from 'three';
import { crown } from '../world/plants-crown.js';
import { cellUV } from '../world/leafatlas.js';
import { CLUMPS } from '../world/leaf-clumps.js';

function rand(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

/** cards = number of branch cards (2 triangles each). */
export function crownGeometry(cards) {
  const pos = [], nrm = [], uv = [], col = [], idx = [], [u0, v0, u1, v1] = cellUV('spray');
  const b = {
    v(x, y, z, nx, ny, nz, u, v, r, g, bl) { pos.push(x, y, z); nrm.push(nx, ny, nz); uv.push((u - u0) / (u1 - u0), (v - v0) / (v1 - v0)); col.push(r, g, bl); return pos.length / 3 - 1; },
    quad(p, q, r, s) { idx.push(p, q, r, p, r, s); },
  };
  crown(b, 'spray', 0, 0, 0, 0.46, 0.46, rand(4711), { n: cards, size: cards > 60 ? 0.17 : 0.24, tint: [1, 1, 1], sway: 0, flat: 0.12, dark: 0.42 });
  const g = new THREE.BufferGeometry();
  for (const [k, a, n] of [['position', pos, 3], ['normal', nrm, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  g.setIndex(idx);
  return g;
}

export function crownMaterial(aniso) {
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  x.fillStyle = 'rgba(70,96,42,0.004)'; x.fillRect(0, 0, S, S);         // leaf colour behind the cut-out: no dark fringe in the mip levels
  CLUMPS.spray(x, S, rand(99));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  const m = new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.35, side: THREE.DoubleSide, vertexColors: true, emissive: 0x0a1204 });
  m.customProgramCacheKey = () => 'js-cleaf';
  m.onBeforeCompile = (sh) => {      // both sides of a card are lit like the crown surface
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  return m;
}
