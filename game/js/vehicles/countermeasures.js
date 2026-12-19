// Flare launcher of aircraft (mixin for Jet and Heli, Bauplan 19 E9): 3 charges, one charge = a salvo of 3 flares (weapons/flares.js),
// a spent charge comes back after 20 s. Needs this.ctx, this.team, this.body, this._fwdV. Player key `flares` (X), bots call popFlares too (E10).
import { mixin } from '../core/mixin.js';

export const FLARE = { charges: 3, regen: 20, perSalvo: 3, cooldown: 0.7 };

export class Countermeasures {
  initFlares() { this.flareCharges = FLARE.charges; this.flareCd = 0; }

  /** Per frame: recharge and cool down. */
  tickFlares(dt) {
    this.flareCd -= dt;
    if (this.flareCharges < FLARE.charges) this.flareCharges = Math.min(FLARE.charges, this.flareCharges + dt / FLARE.regen);
  }

  /** Whole charges left. */
  get flareCount() { return Math.floor(this.flareCharges + 1e-6); }

  /** Release a salvo. False when empty, cooling down or destroyed. */
  popFlares(shooter) {
    if (this.dead || this.wreck || this.flareCd > 0 || this.flareCount < 1) return false;
    const fl = this.ctx.weapons && this.ctx.weapons.flares;
    if (!fl) return false;
    this.flareCharges -= 1; this.flareCd = FLARE.cooldown;
    fl.release(this, FLARE.perSalvo);
    this.lastFlareT = this.ctx.time;
    void shooter;
    return true;
  }

  /** A missile is on its way / an enemy seeker is on us (marks set by rocket.js steer and weapons/air-targets.js markLock). */
  get missileWarning() { return this.ctx.time - (this.incomingT || -9) < 0.3; }
  get lockWarning() { return this.ctx.time - (this.lockT || -9) < 0.4 ? (this.lockLevel || 1) : 0; }
}

/** Add the launcher methods to a vehicle class. */
export function addCountermeasures(cls) { mixin(cls, Countermeasures); }
