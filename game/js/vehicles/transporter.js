// Troop transporter (Bauplan 19 E11): jeep physics (suspension, tyres, damage, wreck: jeep.js) with its own hull, wheelbase, top speed and hit
// points, and SIX seats: driver, front passenger and four riders on the benches of the load bed.
// Interface for the rest of the game: v.driver, v.passenger (front seat, like a jeep), v.cargo[4] (bench seats), v.transporter = true.
// setPassenger(actor) fills the front seat first, then the benches (bots board through it); leave(actor) frees whichever seat the actor holds.
import { Jeep } from './jeep.js';
import { buildTransporter, T_MOUNTS, T_SEATS, T_HULL } from './transporter-model.js';
import { TRANSPORTER } from './balance.js';

const SPEC = { build: buildTransporter, hull: T_HULL, mounts: T_MOUNTS, maxSpeed: TRANSPORTER.maxSpeed, maxHp: TRANSPORTER.hp };
const SIDE = { left: [[-1.9, 1.3], [-1.9, 0.3], [-1.9, 2.2], [0, 3.5], [1.9, 1.3], [1.9, 0.3]], right: [[1.9, 1.3], [1.9, 0.3], [1.9, 2.2], [0, 3.5], [-1.9, 1.3], [-1.9, 0.3]] };

export class Transporter extends Jeep {
  constructor(ctx, team, x, z, yaw, id) {
    super(ctx, team, x, z, yaw, id, SPEC);
    this.transporter = true;
    this.passenger = null;
    this.cargo = [null, null, null, null];
    this.reach = 0.3;
  }

  /** 0 driver, 1 front passenger, 2..5 benches; -1 when the actor sits nowhere. */
  seatIndex(actor) {
    if (!actor) return -1;
    if (this.driver === actor) return 0;
    if (this.passenger === actor) return 1;
    const i = this.cargo.indexOf(actor);
    return i < 0 ? -1 : i + 2;
  }

  /** Free passenger seats (front + benches). */
  seatsFree() { return (this.passenger ? 0 : 1) + this.cargo.filter((a) => !a).length; }

  /** Number of occupied passenger seats (front + benches). */
  riderCount() { return (this.passenger ? 1 : 0) + this.cargo.filter(Boolean).length; }

  setPassenger(actor) {
    if (actor && this.passenger && this.passenger !== actor) { this.addRider(actor); return; }
    this.passenger = actor || null;
    this.model.passenger.visible = !!actor && !this.wreck && !this.dead;
  }

  addRider(actor) {
    const i = this.cargo.indexOf(null);
    if (i < 0) return false;
    this.cargo[i] = actor;
    this.model.riders[i].visible = !this.wreck && !this.dead;
    return true;
  }

  leave(actor) {
    const i = this.cargo.indexOf(actor);
    if (i >= 0) { this.cargo[i] = null; this.model.riders[i].visible = false; return; }
    super.leave(actor);
  }

  /** Hull-local seat anchor of an occupant (vehicles/bot/seat.js syncSeat). */
  seatOffset(actor) { return T_SEATS[Math.max(0, this.seatIndex(actor))]; }

  exitSidesFor(actor) {
    const i = this.seatIndex(actor);
    if (i === 0) return [[-2.0, -1.2], [-2.0, 0.0], [-2.0, 1.4], [0, 3.5], [2.0, -1.2]];
    if (i === 1) return [[2.0, -1.2], [2.0, 0.0], [2.0, 1.4], [0, 3.5], [-2.0, -1.2]];
    return i < 0 || T_SEATS[i][0] < 0 ? SIDE.left : SIDE.right;
  }

  crewList() { return [this.driver, this.passenger, ...this.cargo]; }

  becomeWreck(update) {
    super.becomeWreck(update);
    this.model.passenger.visible = false;
    for (const r of this.model.riders) r.visible = false;
  }
}
