// Temple building kit: stone material and the stone box / cylinder helpers. While a breakable group is open
// (beginGroup .. endGroup, see temple.js brk), every collider is recorded in it so destruct can swap it for rigid bodies.
import * as THREE from 'three';
import { addBox } from './meshbuild.js';
import { buildStoneTexture } from './texgen.js';

const STONE = { static: true, material: 'stone' };

export function makeStoneMaterial(ctx) {
  const aniso = Math.min(ctx.renderer.capabilities.getMaxAnisotropy(), 8);
  const tex = buildStoneTexture(ctx.quality.key === 'low' ? 256 : 512, aniso);
  const m = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 2.5, roughness: 0.93, metalness: 0, vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWNs;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz; vWNs = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWNs;')
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float mn = texture2D(map, vWP.xz * 0.083 + vWP.y * 0.051).a;
  float mn2 = texture2D(map, vWP.xz * 0.31 + vWP.y * 0.17).a;
  float up = clamp(normalize(vWNs).y, 0.0, 1.0);
  float moss = smoothstep(0.42, 0.78, mn * 0.7 + mn2 * 0.4 - 0.1) * (0.25 + 0.75 * up);
  moss = max(moss, up * smoothstep(0.35, 0.7, mn2) * 0.8);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.27, 0.07), clamp(moss, 0.0, 1.0) * 0.72);
}`);
  };
  return m;
}


// Breakable groups (columns, arches, ruin walls): exported so destruct can swap them for rigid bodies.
let cur = null;
/** Open a breakable group: colliders added until endGroup() belong to it. */
export function beginGroup(grp) { cur = grp; return grp; }
export function endGroup() { cur = null; }
function stoneData() { return cur ? { static: true, material: 'stone', breakable: true, group: cur.id } : STONE; }

/** Add a stone box: visual + collider. */
export function solid(ctx, sb, cx, cy, cz, hx, hy, hz, yaw = 0, o = {}, collide = true) {
  addBox(sb, cx, cy, cz, hx, hy, hz, yaw, { uvScale: 2.4, bottomDark: 0.35, tint: o.tint ?? [1, 1, 1], topTint: o.topTint ?? [0.95, 1, 0.9], ...o });
  if (collide) {
    const c = ctx.physics.addBox(cx, cy, cz, hx, hy, hz, yaw, stoneData());
    if (cur) { cur.colliders.push(c); cur.shapes.push({ kind: 'box', cx, cy, cz, hx, hy, hz, yaw }); }
  }
}
export function cylCollider(ctx, x, z, y0, y1, r) {
  const c = ctx.physics.addCylinder(x, z, y0, y1, r, stoneData());
  if (cur) { cur.colliders.push(c); cur.shapes.push({ kind: 'cyl', cx: x, cz: z, y0, y1, r }); }
  return c;
}
