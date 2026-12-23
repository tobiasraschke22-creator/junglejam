import {outfit} from '../career/profile.js';
// Draws every bot through a handful of shared InstancedMeshes (one per part type + one far silhouette).
// The bots' pivot hierarchies (BotBody) are never added to the scene; their world matrices are copied here.
import * as THREE from 'three';
import { TEAMS } from '../config.js';
import { getTemplates } from './body-geo.js';
import { liteTemplates } from './body-lite.js';

const CAP = 176;                // bots (Großschlacht 80 gegen 80 = 159 Bots + Puffer; Frontlinie 32 gegen 32 = 63 Bots; Puffer darf nie kleiner als die Zahl der Instanzen sein, sonst zeichnet die GPU das ganze Buendel nicht)
const kitIndex={medic:1,engineer:2,recon:3,assault:0};
const DETAIL = 55;              // m: full model (casts shadows) up to here, silhouette beyond
const NEAR_ALWAYS = 40;         // m: kept even when off screen (their shadows may be visible)
const TYPES = [
  ['pelvis', 1], ['torso', 1], ['upper', 2], ['fore', 2], ['thigh', 2], ['shin', 2], ['boot',2],
  ['rifle', 1], ['sniper', 1], ['pistol', 1], ['rpg', 1], ['far', 1],
  ['pelvis_l', 1], ['torso_l', 1], ['upper_l', 2], ['fore_l', 2], ['thigh_l', 2], ['shin_l', 2], ['boot_l', 2],   // lite body (ai/body-lite.js) for the mid-range detail bots
];
const FULL_CAP = { low: 6, medium: 6 };   // Bauplan 19 E13: only the nearest N bots get the full body in the big battles on Low/Medium, the rest of the near-detail ring the lite one

export function createBotRenderer(S, material) {
  const ctx = S.ctx;
  const T = getTemplates(), LT = liteTemplates(T);
  const meshes = {}, counts = {};
  for (const [key, per] of TYPES) {
    const cap = CAP * per;
    const geo = (key.endsWith('_l') ? LT[key.slice(0, -2)] : T[key]).clone();
    const accent = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    accent.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aAccent', accent);
    geo.setAttribute('aVar', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1));   // per-bot look variation 0..1 (body-fabric.js)
    geo.setAttribute('aFx', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1));    // hit flash 0..1 (body.flinch, body-vary.js)
    geo.setAttribute('aLook', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3));   // head yaw/pitch/roll (torso only; zeros elsewhere)
    const m = new THREE.InstancedMesh(geo, material, cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.count = 0; m.visible = false; m.frustumCulled = false;
    m.castShadow = key !== 'far'; m.receiveShadow = false;
    m.name = 'bots-' + key;
    ctx.scene.add(m);
    meshes[key] = m; counts[key] = 0;
  }
  const accentRGB = {};
  for (const t of ['A', 'B']) { const c = new THREE.Color(TEAMS[t].color); accentRGB[t] = [c.r, c.g, c.b]; }

  const frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), sph = new THREE.Sphere();
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _e = new THREE.Euler();

  const uniformId=outfit();
  // Child-local inverse relative rotation maps the parent-weighted cuff rings
  // to the parent's orientation while preserving the joint position.
  const jointQuat=new THREE.Quaternion(),jointLook=[0,0,0];
  function joint(key,bone,rgb){
    jointQuat.copy(bone.quaternion).invert().normalize();
    const sign=jointQuat.w<0?-1:1;
    jointLook[0]=jointQuat.x*sign;jointLook[1]=jointQuat.y*sign;jointLook[2]=jointQuat.z*sign;
    put(key,bone.matrixWorld,rgb,jointLook);
  }
  let curVar = 0, curFx = 0;
  function put(key, matrix, rgb, look) {
    const m = meshes[key];
    if (counts[key] >= m.instanceMatrix.count) return;   // Kapazitaet nie ueberschreiten
    const i = counts[key]++;
    matrix.toArray(m.instanceMatrix.array, i * 16);
    const a = m.geometry.attributes.aAccent.array;
    a[i * 3] = rgb[0]; a[i * 3 + 1] = rgb[1]; a[i * 3 + 2] = rgb[2];
    m.geometry.attributes.aVar.array[i] = curVar;
    m.geometry.attributes.aFx.array[i] = curFx;
    if (look) { const l = m.geometry.attributes.aLook.array; l[i * 3] = look[0]; l[i * 3 + 1] = look[1]; l[i * 3 + 2] = look[2]; }
  }

  // Bauplan 19 E2 / 19.4: Nahdetail-Obergrenze je Stufe (nur bei aktiven KI-Stufen, ai/lod.js); liefert die Abstands-Schwelle².
  const DETAIL_CAP = { low: 12, medium: 18, high: 24, ultra: 24 }, _d2 = [];
  let fullD2 = Infinity;                                        // bots nearer than this (squared) get the full body, the others of the near-detail ring the lite one
  function detailLimit(cp, det2) {
    fullD2 = Infinity;
    if (!S.lod || !S.lod.active) return det2;
    const q = ctx.quality?.key, cap = Math.max(4, Math.round((DETAIL_CAP[q] || 24) * (ctx.perf?.botDetail ?? 1))), full = Math.min(cap, FULL_CAP[q] || 0);   // perf.botDetail: Auto-Stufe (render/quality.js)
    _d2.length = 0;
    for (const b of S.bots) {
      if (!b.body.root.visible) continue;                       // Gefallene zählen mit (sonst sammeln sich bei Gefechten über 40 volle Leichen)
      const dx = b.position.x - cp.x, dy = b.position.y - cp.y, dz = b.position.z - cp.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 <= det2) _d2.push(d2);
    }
    if (_d2.length <= cap && !(full && _d2.length > full)) return det2;
    _d2.sort((a, b) => a - b);
    if (full && _d2.length > full) fullD2 = _d2[full - 1];
    return _d2.length <= cap ? det2 : _d2[cap - 1];
  }

  return {
    meshes,
    update() {
      const cam = ctx.camera;
      cam.updateMatrixWorld();
      pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      frustum.setFromProjectionMatrix(pv);
      const cp = cam.position, far = Math.min(cam.far, (ctx.quality && ctx.quality.viewDist ? ctx.quality.viewDist : 200) + 40);
      const far2 = far * far, near2 = NEAR_ALWAYS * NEAR_ALWAYS, det2 = (ctx.quality?.key==='low'?(S.bots.length>24?28:34):DETAIL)**2;
      for (const k in counts) counts[k] = 0;
      const bots = S.bots;
      const lim = detailLimit(cp, det2);           // Großschlacht: höchstens N Bots mit vollem Körper (die nächsten), Rest Silhouette
      for (let bi = 0; bi < bots.length; bi++) {
        const bot = bots[bi], body = bot.body;
        if (!body.root.visible) continue;
        const dx = bot.position.x - cp.x, dz = bot.position.z - cp.z, dy = bot.position.y - cp.y;
        const d2 = dx * dx + dz * dz + dy * dy;
        if (d2 > far2) continue;
        if (d2 > near2) { sph.center.set(bot.position.x, bot.position.y + 1, bot.position.z); sph.radius = 2.4; if (!frustum.intersectsSphere(sph)) continue; }
        const rgb = accentRGB[bot.team];
        curVar = (bi * 0.6180339 + 0.17) % 1 + (bot.team===ctx.player?.team?uniformId:0)+8*(kitIndex[bot.classId]||0);
        curFx = body.dead ? 0 : Math.min(1, body.flinch * 1.25) ** 2;
        if (d2 <= det2 && d2 <= lim) {          // Nahdetail-Obergrenze gilt auch für Gefallene (ohne KI-Stufen ist lim = det2: Gefallene in der Nähe bleiben sichtbar)
          body.root.updateMatrixWorld(true);
          const bones=body.skeleton.bones; // rigid segments already in bone-local coordinates
          const l = d2 > fullD2 ? '_l' : '';                      // lite body behind the nearest few (Low/Medium, big battles)
          put('pelvis' + l, bones[0].matrixWorld, rgb);
          put('torso' + l, bones[1].matrixWorld, rgb, body.look);
          for (let s = 0; s < 2; s++) {
            put('upper' + l, bones[2+s].matrixWorld, rgb);
            joint('fore' + l, bones[4+s], rgb);
            put('thigh' + l, bones[6+s].matrixWorld, rgb);
            joint('shin' + l, bones[8+s], rgb);
            joint('boot' + l, bones[10+s], rgb);
          }
          if (!body.dead || body.ragdollMode) put(body.weaponId, body.weaponPivot.matrixWorld, rgb);
          if (body.rpgMesh && body.rpgMesh.visible) put('rpg', body.rpgMesh.matrixWorld, rgb);
        } else if (bot.alive) {
          _p.set(bot.position.x, bot.position.y, bot.position.z);
          _q.setFromEuler(_e.set(0, bot.yaw, 0));
          _s.set(1, bot.lying ? 0.33 : bot.crouching ? 0.65 : 1, 1);
          _m.compose(_p, _q, _s);
          put('far', _m, rgb);
        }
      }
      for (const [key] of TYPES) {
        const m = meshes[key], n = counts[key];
        m.count = n; m.visible = n > 0;
        if (n > 0) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aAccent.needsUpdate = true; m.geometry.attributes.aVar.needsUpdate = true; m.geometry.attributes.aFx.needsUpdate = true; if (['torso','fore','shin','boot'].includes(key.replace('_l',''))) m.geometry.attributes.aLook.needsUpdate = true; }
      }
    },
  };
}
