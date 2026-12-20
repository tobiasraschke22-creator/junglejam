// Jet vs obstacles (mixed into Jet): probe spheres along the hull. Airborne or fast = crash; slow on the ground = bump back.
// Destructible things (trees, walls) take the hit first.
import * as THREE from 'three';
import { PROBES } from './consts.js';

const _p = new THREE.Vector3(), _dir = new THREE.Vector3(), _ov = [];

export class JetCollide {
  /** First hull probe that overlaps something other than this jet: { c, x, y, z } or null. */
  probe() {
    const P = this.ctx.physics;
    for (const [lx, ly, lz, r] of PROBES) {
      this.local([lx, ly, lz], _p);
      P.overlapSphere(_p.x, _p.y, _p.z, r, _ov);
      for (const c of _ov) {
        if (!c.active || (c.data && c.data.vehicle === this)) continue;
        return { c, x: _p.x, y: _p.y, z: _p.z };
      }
    }
    return null;
  }

  probeHit() { return !!this.probe(); }

  collide() {
    this.syncQuat();
    const hit = this.probe();
    if (!hit) return false;
    const b = this.body, v = b.velocity, sp = this.speed, c = hit.c;
    if (c.data && c.data.destructible && this.ctx.destruct) {
      _dir.copy(v).normalize();
      this.ctx.destruct.damage(c, 200 + sp * 12, _p.set(hit.x, hit.y, hit.z), _dir, this.driver);
    }
    if (this.grounded && sp < 14) {                           // taxiing into something: bump back
      b.position.copy(this.prevPos);
      this.speed = 0; v.set(0, 0, 0);
      this.hurt(sp * 3, 'bump');
      return true;
    }
    this.crashWhat = `${c.kind} ${c.data ? (c.data.prop || c.data.kind || c.data.material || Object.keys(c.data).join(',')) : ''} top ${((c.kind === 'cyl' ? c.y1 : c.cy + c.hy) | 0)}`;
    this.crashNow('hit');
    return true;
  }

  /** Immediate destruction (hard impact): no falling phase. */
  crashNow(kind) {
    if (this.wreck) return;
    this.crashKind = kind;
    this.hp = 0; this.dead = true;
    this.ctx.events.emit('vehicleCrash', { vehicle: this, speed: this.speed, kind });
    this.explodeNow();
  }
}
