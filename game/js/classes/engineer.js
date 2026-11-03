// Engineer: anti-tank mines (explode under enemy vehicles) and vehicle repair.
import * as THREE from 'three';
import { MAP } from '../config.js';
import { MINE } from './defs.js';
import { MAX_HP as JEEP_HP } from '../vehicles/jeep.js';

const _o = new THREE.Vector3(), _down = new THREE.Vector3(0, -1, 0), _pos = new THREE.Vector3();
let mat = null;
function materials() {
  if (mat) return mat;
  mat = {
    body: new THREE.MeshStandardMaterial({ color: 0x3b4430, roughness: 0.8, metalness: 0.3 }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xff3b2a, toneMapped: false }),
    bodyGeo: new THREE.CylinderGeometry(0.3, 0.32, 0.08, 14),
    lampGeo: new THREE.SphereGeometry(0.045, 8, 6),
  };
  return mat;
}

export const vehPos = (v) => (v.body ? v.body.position : v.position);
export const vehMax = (v) => v.maxHp || v.maxHP || JEEP_HP;
const usable = (v) => v && !v.dead && !v.wreck;

export function createEngineer(K) {
  const ctx = K.ctx;
  const mines = [];

  function remove(m) {
    const i = mines.indexOf(m);
    if (i >= 0) mines.splice(i, 1);
    ctx.scene.remove(m.mesh);
  }

  function detonate(m, victim) {
    remove(m);
    _pos.set(m.x, m.y + 0.2, m.z);
    if (victim && victim.takeDamage) victim.takeDamage(victim.isTank ? MINE.tankDamage : MINE.damage, m.owner);
    ctx.weapons.explode(_pos, MINE.radius, MINE.blast, m.owner, { structure: 150, crater: 0.35, impulse: 30, lift: 0.8, shake: 0.8, weapon: 'mine' });
  }

  return {
    mines,
    /** Place a mine on the ground in front of `owner`. Returns false when there is no suitable ground. */
    placeMine(owner) {
      const f = owner.flatForward(new THREE.Vector3());
      const x = owner.position.x + f.x * 1.1, z = owner.position.z + f.z * 1.1;
      _o.set(x, owner.position.y + 1.4, z);
      const h = ctx.physics.raycast(_o, _down, 4, { actors: false });
      if (!h || h.point.y < MAP.waterLevel + 0.15) return false;
      const M = materials();
      const g = new THREE.Group();
      g.add(new THREE.Mesh(M.bodyGeo, M.body));
      const lamp = new THREE.Mesh(M.lampGeo, M.lamp); lamp.position.y = 0.05; g.add(lamp);
      g.position.set(h.point.x, h.point.y + 0.03, h.point.z);
      g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), h.normal);
      ctx.scene.add(g);
      const m = { owner, team: owner.team, x: h.point.x, y: h.point.y, z: h.point.z, t: 0, mesh: g, lamp };
      mines.push(m);
      const own = mines.filter((q) => q.owner === owner);
      if (own.length > MINE.max) remove(own[0]);
      ctx.audio && ctx.audio.play('switch', g.position);
      return true;
    },
    /** Damaged friendly vehicle within r metres of the actor (repair target), or null. */
    damagedVehicleNear(actor, r = 4.2) {
      const list = ctx.vehicles && ctx.vehicles.list;
      if (!list) return null;
      let best = null, bd = r;
      for (const v of list) {
        if (!usable(v) || v.team !== actor.team) continue;
        if (v.hp >= vehMax(v) - 0.5) continue;
        const p = vehPos(v), d = Math.hypot(p.x - actor.position.x, p.z - actor.position.z) - (v.isTank ? 1.3 : 0);   // tanks are bigger
        if (d < bd && Math.abs(p.y - actor.position.y) < 4) { bd = d; best = v; }
      }
      return best;
    },
    repair(v, amount) {
      if (v.repair) return v.repair(amount);
      v.hp = Math.min(vehMax(v), v.hp + amount);
      return amount;
    },
    update(dt) {
      const list = ctx.vehicles && ctx.vehicles.list;
      const pl = ctx.player;
      for (let i = mines.length - 1; i >= 0; i--) {
        const m = mines[i];
        m.t += dt;
        m.mesh.visible = !pl || m.team === pl.team;                       // enemy mines are invisible to the other team
        m.lamp.visible = m.t > MINE.arm && (Math.floor(m.t * 1.6) % 2 === 0);
        if (m.t < MINE.arm || !list) continue;
        for (const v of list) {
          if (!usable(v) || v.team === m.team) continue;
          const p = vehPos(v);
          if (Math.hypot(p.x - m.x, p.z - m.z) < MINE.trigger && Math.abs(p.y - m.y) < 2.4) { detonate(m, v); break; }
        }
      }
    },
  };
}
