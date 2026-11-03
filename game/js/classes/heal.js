// Medic heal packs: thrown, land, then heal every team mate nearby for HEAL.total hp over HEAL.time seconds.
import * as THREE from 'three';
import { HEAL } from './defs.js';

const GRAV = 16;
const _d = new THREE.Vector3(), _n = new THREE.Vector3();

let sharedMat = null;
function materials() {
  if (sharedMat) return sharedMat;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#26b04c'; g.fillRect(25, 10, 14, 44); g.fillRect(10, 25, 44, 14);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  sharedMat = {
    box: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }),
    aura: new THREE.MeshBasicMaterial({ color: 0x38e070, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
    boxGeo: new THREE.BoxGeometry(0.36, 0.22, 0.28),
    auraGeo: new THREE.RingGeometry(0.2, HEAL.radius, 40),
  };
  sharedMat.auraGeo.rotateX(-Math.PI / 2);
  return sharedMat;
}

export function createHeal(K) {
  const ctx = K.ctx;
  const packs = [];

  function drop(owner, origin, vel) {
    const M = materials();
    const box = new THREE.Mesh(M.boxGeo, M.box);
    const aura = new THREE.Mesh(M.auraGeo, M.aura);
    aura.visible = false; aura.renderOrder = 2;
    ctx.scene.add(box, aura);
    const p = { owner, team: owner.team, pos: origin.clone(), vel: vel.clone(), landed: false, t: 0, box, aura };
    box.position.copy(p.pos);
    packs.push(p);
    if (packs.length > 8) remove(packs[0]);
    return p;
  }

  function remove(p) {
    const i = packs.indexOf(p);
    if (i >= 0) packs.splice(i, 1);
    ctx.scene.remove(p.box, p.aura);
  }

  function step(p, dt) {
    const P = ctx.physics;
    _d.copy(p.vel).multiplyScalar(dt);
    const len = _d.length();
    let land = false;
    if (len > 1e-4) {
      _n.copy(_d).divideScalar(len);
      const h = P.raycast(p.pos, _n, len + 0.1, { actors: false });
      if (h) { p.pos.copy(h.point).addScaledVector(h.normal, 0.12); land = true; } else p.pos.add(_d);
    }
    p.vel.y -= GRAV * dt;
    const gy = P.heightAt(p.pos.x, p.pos.z) + 0.12;
    if (p.pos.y <= gy) { p.pos.y = gy; land = true; }
    p.box.position.copy(p.pos);
    p.box.rotation.y += dt * 6;
    if (land) { p.landed = true; p.t = 0; p.vel.set(0, 0, 0); p.box.rotation.set(0, p.box.rotation.y, 0); p.aura.position.set(p.pos.x, P.heightAt(p.pos.x, p.pos.z) + 0.08, p.pos.z); p.aura.visible = true; }
  }

  return {
    packs,
    /** Throw a pack from `origin` with velocity `vel`. */
    throwPack(owner, origin, vel) { return drop(owner, origin, vel); },
    update(dt) {
      for (let i = packs.length - 1; i >= 0; i--) {
        const p = packs[i];
        if (!p.landed) { step(p, dt); continue; }
        p.t += dt;
        if (p.t < HEAL.time) {
          const k = (HEAL.total / HEAL.time) * dt;
          for (const a of ctx.match.actors) {
            if (!a.alive || a.team !== p.team || a.health >= a.maxHealth) continue;
            if (Math.hypot(a.position.x - p.pos.x, a.position.z - p.pos.z) > HEAL.radius || Math.abs(a.position.y - p.pos.y) > 2.6) continue;
            a.health = Math.min(a.maxHealth, a.health + k);
            if (p.owner && p.owner !== a) p.owner.healed = (p.owner.healed || 0) + k;
          }
          p.aura.material.opacity = 0.16 + 0.1 * Math.sin(p.t * 8);
        } else if (p.t > HEAL.time + 0.6) { remove(p); continue; }
        else { p.box.scale.setScalar(Math.max(0.01, 1 - (p.t - HEAL.time) / 0.6)); p.aura.visible = false; }
        if (p.t >= HEAL.time) p.aura.visible = false;
      }
    },
  };
}
