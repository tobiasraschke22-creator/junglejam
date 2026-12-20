// Shared base of every vehicle (Jeep, Tank, Heli). Holds what all three have in common: team / id / hit points,
// driver (+ second seat hook), repair, the explosion-to-wreck helper, boarding / leaving and clean-up.
// Subclasses keep their own physics, damage rules, models and effects. Contract read by vehicles/index.js, bot crews, classes, ai:
//   kind ('jeep'|'tank'|'heli'), team, id, hp, maxHp, dead, wreck, deadT, driver, lastAttacker, spot, yaw, speed, fwdSpeed, rpm, load,
//   alive, pos, collider, model, setDriver(actor), board(actor), leave(actor), canBoardSecond(actor), repair(n), takeDamage(n, attacker).
import { charModel } from './jeep-model.js';

export class VehicleBase {
  constructor(ctx, team, x, z, yaw, id, maxHp, kind) {
    this.ctx = ctx; this.team = team; this.id = id; this.kind = kind;
    this.spot = { x, z, yaw };
    this.hp = maxHp; this.maxHp = maxHp; this.dead = false; this.wreck = false; this.deadT = 0;
    this.driver = null; this.lastAttacker = null;
    this.yaw = yaw; this.speed = 0; this.fwdSpeed = 0; this.rpm = 0; this.load = 0;
  }

  get alive() { return !this.dead; }
  get pos() { return this.body.position; }

  // ------------------------------------------------------------------ crew
  /** Driver seat. Subclasses with more to show override seatChanged(); helicopter overrides the whole method. */
  setDriver(actor) {
    this.driver = actor;
    this.seatChanged(actor);
    if (!actor) this.clearInput();
  }

  seatChanged(actor) { this.model.driver.visible = !!actor && !this.wreck; }

  clearInput() { const i = this.input; i.throttle = 0; i.steer = 0; i.hand = 0; }

  /** Take a seat (use key). Helicopter: the second seat when the pilot seat is taken. */
  board(actor) { this.setDriver(actor); }

  /** Give up the seat `actor` sits in. */
  leave(actor) { if (this.passenger === actor) this.setPassenger(null); else this.setDriver(null); }

  /** A second occupant may board although the driver seat is taken (only the helicopter's door gun). */
  canBoardSecond() { return false; }

  // ------------------------------------------------------------------ hit points
  repair(amount) {
    if (this.dead || this.wreck || amount <= 0) return 0;
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    return this.hp - before;
  }

  /** The last attacker as a real actor (not a prop / null), who gets the kill. */
  killer() { const a = this.lastAttacker; return a && a.alive !== undefined ? a : null; }

  /**
   * Destruction blast: crew leaves silently, the explosion hits everything near, crew that is still alive dies (kill goes to the
   * last attacker). `crew` = actors to eject + kill (jeep / tank: driver only, helicopter: both seats).
   */
  blast(pos, radius, damage, opts, crew) {
    const ctx = this.ctx, killer = this.killer();
    for (const a of crew) if (a) ctx.vehicles.eject(a, true);
    ctx.weapons.explode(pos, radius, damage, killer, opts);
    for (const a of crew) if (a && a.alive) ctx.match.applyDamage(a, 9999, killer, { weapon: 'explosion', explosive: true });
  }

  /** After the blast: plain cover for bullets / walkers, charred model, nobody visible. `update` = refresh the collider in the grid. */
  becomeWreck(update) {
    if (this.collider) { this.collider.data.vehicle = null; if (update) this.ctx.physics.update(this.collider); }
    charModel(this.model);
    this.model.driver.visible = false;
  }

  // ------------------------------------------------------------------ clean-up
  /** Remove collider + model (shared geometry, flagged userData.shared, stays). Subclasses add their own listeners first. */
  disposeBase() {
    const ctx = this.ctx;
    if (this.collider) ctx.physics.remove(this.collider);
    ctx.scene.remove(this.model.root);
    this.model.root.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.isMesh && o.geometry && !o.userData.shared) o.geometry.dispose(); });
  }
}
