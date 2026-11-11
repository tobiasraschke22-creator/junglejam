// Helicopter damage and destruction (mixed into Heli): bullets are partly shrugged off, explosions hurt a lot,
// at 0 hp the machine loses its rotor power and falls (flight.js crashStep), the impact explodes (damaging everything near,
// killing the crew) and leaves a burning wreck. Engineers repair an intact helicopter through repair().
import * as THREE from 'three';
import { charModel } from '../jeep-model.js';
import { MAX_HP, BULLET, BLAST } from './consts.js';

const _P = new THREE.Vector3();

export class HeliCombat {
  /** attacker = actor or null (crash, wreck). Same-team fire never counts. */
  takeDamage(amount, attacker) {
    if (this.dead || amount <= 0) return;
    if (attacker && attacker.team === this.team) return;
    this.hp -= amount;
    if (attacker) this.lastAttacker = attacker;
    if (this.hp <= 0) {
      this.hp = 0; this.dead = true;
      const i = this.input; i.throttle = 0; i.steer = 0; i.climb = 0;
      this.ctx.audio && this.ctx.audio.play('vehicle_crash', this.body.position, { volume: 1.4 });
    }
  }

  /** Called from weapons/ballistics through collider.data.vehicle. */
  onBullet(amount, shooter) { this.takeDamage(amount * BULLET, shooter); }

  onExplosion(position, radius, owner) {
    if (this.dead) return;
    const p = this.body.position;
    const d = Math.max(0, Math.hypot(position.x - p.x, position.y - p.y, position.z - p.z) - 2.2);
    if (d >= radius) return;
    this.takeDamage(radius * radius * BLAST * (1 - d / radius), owner);
  }

  repair(amount) {
    if (this.dead || this.wreck || amount <= 0) return 0;
    const before = this.hp;
    this.hp = Math.min(MAX_HP, this.hp + amount);
    return this.hp - before;
  }

  /** Impact of the falling machine: blast, crew dies, charred wreck stays as cover. */
  explodeNow() {
    if (this.wreck) return;
    const ctx = this.ctx, b = this.body, gy = this.groundUnder(b.position.x, b.position.z, this.yaw);
    this.wreck = true; this.deadT = 0; this.dead = true;
    b.velocity.set(0, 0, 0);
    b.position.y = Math.min(Math.max(b.position.y, gy + 0.6), gy + 1.2);
    this.agl = b.position.y - gy;
    this.pitch = -0.12; this.roll = Math.max(-0.5, Math.min(0.5, this.roll % 0.8));
    const pos = new THREE.Vector3(b.position.x, b.position.y + 0.4, b.position.z);
    const killer = this.lastAttacker && this.lastAttacker.alive !== undefined ? this.lastAttacker : null;
    const crew = [this.driver, this.passenger];
    for (const a of crew) if (a) ctx.vehicles.eject(a, true);
    ctx.weapons.explode(pos, 8, 150, killer, { structure: 320, crater: 0.5, impulse: 70, lift: 1.2, shake: 1.3, weapon: 'heli' });
    for (const a of crew) if (a && a.alive) ctx.match.applyDamage(a, 9999, killer, { weapon: 'explosion', explosive: true });
    if (this.collider) { this.collider.data.vehicle = null; this.ctx.physics.update(this.collider); }   // plain cover from now on
    this.model.disc.visible = false;
    charModel(this.model);
    this.model.driver.visible = false; this.model.gunner.visible = false;
    ctx.audio && ctx.audio.engineStop(this.engineKey);
  }

  /** Smoke when damaged, fire when low, a flaming trail while falling, a burning wreck afterwards. */
  effects() {
    const ctx = this.ctx, fx = ctx.weapons.fx;
    if (!fx || ctx.paused) return;
    const p = this.body.position;
    if (this.wreck) {
      if (this.deadT < 50 && Math.random() < 0.3) {
        _P.set(p.x + (Math.random() - 0.5) * 2, p.y + 0.6, p.z + (Math.random() - 0.5) * 2);
        fx.smoke(_P, 1.3, 3.2); if (Math.random() < 0.5) fx.flame(_P, 0.8);
      }
      return;
    }
    if (this.dead) {
      _P.set(p.x, p.y + 0.5, p.z); fx.flame(_P, 1.0); fx.flame(_P, 0.7); fx.smoke(_P, 1.5, 4);
      return;
    }
    const f = this.hp / MAX_HP;
    if (f < 0.5 && Math.random() < (0.5 - f) * 1.2) { this.local([0, 1.1, 1.0], _P); fx.smoke(_P, 0.7 + (0.5 - f), 2.5); }
    if (f < 0.25 && Math.random() < 0.3) { this.local([0, 1.0, 1.2], _P); fx.flame(_P, 0.6); }
    // rotor wash close to the ground
    if (this.agl < 9 && this.rotor > 0.7 && Math.random() < 0.6) {
      const gy = p.y - this.agl;
      _P.set(p.x + (Math.random() - 0.5) * 6, gy + 0.1, p.z + (Math.random() - 0.5) * 6);
      fx.dust(_P, (_P.x - p.x) * 1.5, (_P.z - p.z) * 1.5, 0.5 + (9 - this.agl) * 0.08);
    }
  }
}
