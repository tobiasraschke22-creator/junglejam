// Jet damage and destruction (mixed into Jet). Same contract as the helicopter: bullets are partly shrugged off, missiles / explosions
// hurt a lot, at 0 hp the jet falls (flight.js crashStep), the impact explodes (kills the pilot) and leaves a burning wreck.
import * as THREE from 'three';
import { MAX_HP, BULLET, BLAST, BLAST_REACH } from './consts.js';

const _P = new THREE.Vector3();

export class JetCombat {
  takeDamage(amount, attacker) {
    if (this.dead || amount <= 0) return;
    if (attacker && attacker.team === this.team) return;
    this.hp -= amount;
    if (attacker) this.lastAttacker = attacker;
    if (this.hp <= 0) {
      this.hp = 0; this.dead = true;
      const i = this.input; i.pitch = 0; i.roll = 0; i.yaw = 0; i.ab = false;
      this.ctx.audio && this.ctx.audio.play('vehicle_crash', this.body.position, { volume: 1.4 });
      if (this.grounded) this.explodeNow();                    // burns on the runway
    }
  }

  onBullet(amount, shooter) { this.takeDamage(amount * BULLET, shooter); }

  onExplosion(position, radius, owner) {
    if (this.dead) return;
    const p = this.body.position;
    const d = Math.max(0, Math.hypot(position.x - p.x, position.y - p.y, position.z - p.z) - BLAST_REACH);
    if (d >= radius) return;
    this.takeDamage(radius * radius * BLAST * (1 - d / radius), owner);
  }

  explodeNow() {
    if (this.wreck) return;
    const ctx = this.ctx, b = this.body, gy = this.groundUnder(b.position.x, b.position.z);
    this.wreck = true; this.deadT = 0; this.dead = true;
    b.velocity.set(0, 0, 0);
    b.position.y = Math.min(Math.max(b.position.y, gy + 0.7), gy + 1.4);
    this.agl = b.position.y - gy; this.speed = 0; this.grounded = true; this.burnerOn = false;
    const pos = new THREE.Vector3(b.position.x, b.position.y + 0.4, b.position.z);
    this.blast(pos, 9, 160, { structure: 380, crater: 0.6, impulse: 80, lift: 1.2, shake: 1.4, weapon: 'jet' }, [this.driver]);
    this.becomeWreck(true);
    this.model.burner.visible = false;
    ctx.audio && ctx.audio.engineStop(this.engineKey);
  }

  /** Smoke when damaged, fire when low, flaming trail while falling, burning wreck. */
  effects() {
    const ctx = this.ctx, fx = ctx.weapons.fx;
    if (!fx || ctx.paused) return;
    const p = this.body.position;
    if (this.wreck) {
      if (this.deadT < 50 && Math.random() < 0.3) {
        _P.set(p.x + (Math.random() - 0.5) * 3, p.y + 0.6, p.z + (Math.random() - 0.5) * 3);
        fx.smoke(_P, 1.3, 3.2); if (Math.random() < 0.5) fx.flame(_P, 0.8);
      }
      return;
    }
    if (this.dead) { _P.copy(p); fx.flame(_P, 1.2); fx.flame(_P, 0.8); fx.smoke(_P, 1.6, 4); return; }
    const f = this.hp / MAX_HP;
    if (f < 0.5 && Math.random() < (0.5 - f) * 1.2) { this.local([0, 0.3, 3.0], _P); fx.smoke(_P, 0.7 + (0.5 - f), 2.5); }
    if (f < 0.25 && Math.random() < 0.3) { this.local([0.8, 0.3, 2.5], _P); fx.flame(_P, 0.6); }
  }
}
