// Levolution for the Berlin map (Battlefield-4 style): the Fernsehturm on Alexanderplatz is a real, damageable structure.
// When its damage pool is used up (once per round) the sphere breaks away, the shaft buckles and topples over the square,
// the sphere smashes the square open and uncovers a U-Bahn station that becomes a new playable area.
//   ctx.levolution = { trigger(), damage(n), update(dt), hp, phase: 'intact'|'collapsing'|'done', ... }
// Files: consts (numbers) | tower-geo (meshes) | tower-hit (colliders, damage intake) | collapse (the fall) |
//        carve (terrain + station colliders) | tunnel-mesh (station visuals) | fx (dust, shake, banner) | sounds.
import * as THREE from 'three';
import { TOWER as T, BREACH as B } from './consts.js';
import { buildTowerGeometry, createTowerMaterial } from './tower-geo.js';
import { buildTunnelMesh } from './tunnel-mesh.js';
import { createCarve } from './carve.js';
import { createLevoFx } from './fx.js';
import { createTowerHit } from './tower-hit.js';
import { createCollapse } from './collapse.js';
import { createTowerInterior } from './tower/index.js';

export function createLevolution(ctx) {
  const ph = ctx.physics;
  const fx = createLevoFx(ctx);
  const L = { ctx, fx, g0: ph.heightAt(T.x, T.z), hp: T.hp, phase: 'intact', attacker: null, cols: {}, mesh: {}, mastLen: 0 };
  const at = new THREE.Vector3(T.x, L.g0, T.z), top = new THREE.Vector3(T.x, L.g0 + 40, T.z);

  // ---------------------------------------------------------------- meshes (pieces stay hidden until the fall)
  const geo = buildTowerGeometry();
  L.mastLen = geo.mastLen;
  const mat = createTowerMaterial();
  L.mat = mat;
  const shadows = !!ctx.quality?.shadows;
  const mk = (g, name, vis) => {
    const m = new THREE.Mesh(g, mat);
    m.name = name; m.visible = vis; m.castShadow = shadows; m.receiveShadow = true;
    ctx.scene.add(m);
    return m;
  };
  L.mesh.intact = mk(geo.intact, 'levo-tower', true); L.mesh.intact.position.copy(at);
  L.mesh.stump = mk(geo.stump, 'levo-stump', false); L.mesh.stump.position.copy(at);
  L.mesh.plinth = mk(geo.plinth, 'levo-plinth', false); L.mesh.plinth.position.copy(at);
  L.mesh.segs = geo.segs.map((g, i) => mk(g, 'levo-seg' + i, false));
  L.mesh.sphere = mk(geo.sphere, 'levo-sphere', false);
  L.mesh.mast = mk(geo.mast, 'levo-mast', false);

  // ---------------------------------------------------------------- station (hidden) + carve + hit + collapse
  const terrainMat = ctx.scene.getObjectByName('terrain')?.children?.[0]?.material;
  const tun = buildTunnelMesh(ctx, terrainMat, (x, z) => ph.heightAt(x, z));
  ctx.scene.add(tun.interior, tun.roofTop);
  L.tunnel = tun;
  L.carve = createCarve(ctx, tun.topY);
  createTowerHit(L);
  L.collapse = createCollapse(L);
  L.tower = createTowerInterior(L);               // walkable inside: lobby, lift, observation level (js/levolution/tower/)
  try { ctx.renderer.compile(ctx.scene, ctx.camera); } catch (e) { /* first draw compiles instead */ }

  // ---------------------------------------------------------------- damage + phases
  let groan50 = false, groan20 = false, trickle = 0;
  L.hurt = (amount, point, attacker) => {
    if (L.phase !== 'intact' || !(amount > 0)) return;
    L.hp = Math.max(0, L.hp - amount);
    if (attacker) L.attacker = attacker;
    const f = L.hp / T.hp;
    mat.color.setScalar(1 - 0.3 * (1 - f));
    fx.health(f);
    if (point) {
      if (amount > 30) fx.cloud(point.x, point.y, point.z, 3, { speed: 2, up: 1, size0: 1.2, size1: 4.5, life: 3, alpha: 0.3 });
      ctx.destruct?._core?.fx?.chips(point.x, point.y, point.z, null, 3, [0.7, 0.7, 0.66], 3);
    }
    if (!groan50 && f <= 0.5) { groan50 = true; fx.sound('levo_groan', top, 0.45); fx.shake(0.5, 1.3, top); }
    if (!groan20 && f <= 0.2) { groan20 = true; fx.sound('levo_groan', top, 0.8); fx.shake(0.8, 1.8, top); }
    if (L.hp <= 0) trigger({});
  };

  function trigger(opts = {}) {
    if (L.phase !== 'intact') return false;
    L.phase = 'collapsing';
    L.hp = 0;
    L.tower?.onCollapse();
    if (opts.attacker) L.attacker = opts.attacker;
    L.mesh.intact.visible = false;
    for (const m of [L.mesh.stump, L.mesh.plinth, ...L.mesh.segs, L.mesh.sphere, L.mesh.mast]) m.visible = true;
    L.mesh.sphere.position.set(T.x, L.g0 + T.sphereY, T.z);
    L.mesh.mast.position.set(T.x, L.g0 + (T.mastY0 + T.mastTop) / 2, T.z);
    mat.color.setScalar(0.72);
    fx.banner('FERNSEHTURM STÜRZT EIN!');
    fx.health(0);
    fx.sound('levo_groan', top);
    fx.sound('levo_rumble', top);
    ctx.events.emit('levolution', { type: 'tower', phase: 'start' });
    return true;
  }

  /** The sphere hit the square: explosion, dust, the ground gives way and the station below is uncovered. */
  L.onSphereImpact = (p) => {
    const c = new THREE.Vector3(B.x, ph.heightAt(B.x, B.z) + 0.5, B.z);
    fx.cloud(p.x, p.y + 0.5, p.z, 120, { speed: 26, up: 5, size0: 4, size1: 26, life: 11, alpha: 0.55, drag: 0.8, spread: 6 });
    fx.cloud(p.x, p.y + 1, p.z, 50, { speed: 4, up: 17, size0: 3, size1: 20, life: 10, alpha: 0.5, spread: 4 });
    fx.shake(3.4, 4, c, 340);
    fx.sound('levo_crash', c, 1.3);
    if (ctx.weapons) ctx.weapons.explode(c, 13, 230, null, { structure: 1800, crater: 0, impulse: 160, lift: 1.5, shake: 1.2, weapon: 'debris' });
    else ctx.destruct?.explode(c, 13, 1800, null);
    L.carve.begin();
    tun.interior.visible = true; tun.roofTop.visible = true;
    L.mesh.plinth.visible = false;
    L.cols.stump.y0 = -4.4;                      // the foundation reaches down to the new floor
    ph.update(L.cols.stump);
    ctx.events.emit('levolution', { type: 'tower', phase: 'breach' });
  };

  return {
    L, trigger,
    damage(n, point) { L.hurt(n, point || null, null); },
    get hp() { return L.hp; },
    get phase() { return L.phase === 'collapsing' && L.collapse.done && L.carve.finished ? 'done' : L.phase; },
    get carve() { return L.carve; },
    get tower() { return L.tower; },
    update(dt) {
      fx.update(dt);
      L.tower?.update(dt);
      if (L.phase === 'intact') {
        if (L.hp < T.hp * 0.35 && (trickle -= dt) <= 0) {
          trickle = 1.1;
          fx.cloud(T.x + (Math.random() - 0.5) * 2, L.g0 + 8 + Math.random() * 50, T.z, 1, { speed: 1, up: 0.2, size0: 1, size1: 5, life: 4, alpha: 0.25, rise: -0.3 });
        }
        return;
      }
      L.collapse.update(dt);
      L.carve.update(dt);
    },
  };
}
