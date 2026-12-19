// One attack helicopter. Duck-typed like Jeep / Tank (index.js treats them alike): team, hp, maxHp, dead, wreck, driver,
// passenger, body.{position,velocity,quaternion}, takeDamage, onBullet, onExplosion, repair, update, dispose.
// Flight is arcade-kinematic (flight.js, no rb body), damage + crash (combat.js), guns (guns.js), player control (drive.js).
import * as THREE from 'three';
import { mixin } from '../../core/mixin.js';
import { VehicleBase } from '../base.js';
import { buildHeli } from './model.js';
import { MAX_HP, HULL, GROUND, FLIGHT, PODS, EXIT_SIDES, GUNNER_EXIT } from './consts.js';
import { HeliFlight } from './flight.js';
import { HeliCombat } from './combat.js';
import { HeliGuns } from './guns.js';
import { addCountermeasures } from '../countermeasures.js';

export { MAX_HP };
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _off = new THREE.Vector3();

export class Heli extends VehicleBase {
  constructor(ctx, team, x, z, yaw, id) {
    super(ctx, team, x, z, yaw, id, MAX_HP, 'heli');
    this.isHeli = true;
    this.passenger = null;
    this.reach = 3.0; this.respawnTime = 90; this.engineKey = 'heli' + id;
    this.exitSides = EXIT_SIDES;
    const y = this.groundUnder(x, z, yaw) + GROUND;
    this.body = { position: new THREE.Vector3(x, y, z), velocity: new THREE.Vector3(), quaternion: new THREE.Quaternion() };
    this.pitch = 0; this.roll = 0; this.yawRate = 0;
    this.rotor = 0; this.rotorAngle = 0; this.grounded = true; this.agl = GROUND;
    this.crashCd = 0; this.hitAt = new Map();
    // input: throttle / steer (strafe) / climb -1..1, yawCmd / pitchCmd absolute targets (player: mouse, bot: AI)
    this.input = { throttle: 0, steer: 0, climb: 0, yawCmd: yaw, pitchCmd: 0 };
    this._fwdV = new THREE.Vector3(0, 0, -1); this._upV = new THREE.Vector3(0, 1, 0);
    this.initFlares();
    this.cannonCd = 0; this.doorCd = 0; this.rocketCd = 0; this.rocketIdle = 0; this.rockets = PODS.max; this.pod = 0; this.kick = 0;
    this.gun = { yaw: Math.PI / 2, pitch: 0 };                     // door gun, local yaw from the nose toward the right
    this.model = buildHeli(ctx.weapons.debug.vm.env, team, ctx.quality.key);
    ctx.scene.add(this.model.root);
    this.collider = ctx.physics.addBox(x, y + HULL.oy, z, HULL.hx, HULL.hy, HULL.hz, yaw, { vehicle: this, material: 'metal', rbBody: true });
    this.sync(0);
  }

  /** Highest terrain under the skids (centre, nose, tail). */
  groundUnder(x, z, yaw) {
    const P = this.ctx.physics, s = Math.sin(yaw), c = Math.cos(yaw);
    return Math.max(P.heightAt(x, z), P.heightAt(x - s * 1.6, z - c * 1.6), P.heightAt(x + s * 1.6, z + c * 1.6));
  }

  /** Local point -> world (out). */
  local(p, out) { return out.set(p[0], p[1], p[2]).applyQuaternion(this.body.quaternion).add(this.body.position); }

  /** Exit only close to the ground and slowly (use key); false in the air. */
  canExit() { return this.wreck || (this.agl < GROUND + 2.2 && this.speed < 8); }
  exitSidesFor(actor) { return actor === this.passenger ? GUNNER_EXIT : EXIT_SIDES; }

  setDriver(actor) {
    this.driver = actor;
    this.model.driver.visible = !!actor && !this.wreck && !(actor && actor.isPlayer && this.cockpitView);
    if (!actor) { const i = this.input; i.throttle = 0; i.steer = 0; i.climb = 0; i.yawCmd = this.yaw; i.pitchCmd = this.pitch; }
  }

  /** Pilot seat first, then the door gun (own team only, see canBoardSecond). */
  board(actor) { if (this.driver) this.setPassenger(actor); else this.setDriver(actor); }
  canBoardSecond(actor) { return !this.passenger && !!this.driver && this.driver !== actor && this.driver.team === actor.team; }

  setPassenger(actor) {
    this.passenger = actor;
    this.model.gunner.visible = !!actor && !this.wreck && !(actor && actor.isPlayer);
  }

  // ------------------------------------------------------------------ per frame (after rb.update)
  update(dt) {
    if (dt <= 0) return;
    const ctx = this.ctx;
    this.tickFlares(dt);
    this.crashCd -= dt; this.cannonCd -= dt; this.doorCd -= dt; this.rocketCd -= dt;
    this.kick = Math.max(0, this.kick - dt * 3);
    if (this.wreck) this.deadT += dt;
    else if (this.dead) this.crashStep(dt);
    else this.flightStep(dt);
    this.tickGuns(dt);
    // clear view from the player's seat: the glass panes only show from outside (frame, pillars and console stay)
    const pl = this.ctx.player;
    const inside = !!(pl && pl.vehicle === this && (this.passenger === pl || this.cockpitView));
    this.model.glass.visible = !inside; this.model.frame.visible = !inside;
    // nobody at the controls in the air (pilot killed): the machine falls
    if (!this.driver && !this.dead && !this.grounded && this.agl > 4) { this.emptyT = (this.emptyT || 0) + dt; if (this.emptyT > 1.2) this.takeDamage(MAX_HP * 2, null); } else this.emptyT = 0;
    // rotor: spins up while somebody sits in it, winds down otherwise
    const on = (this.driver || this.passenger) && !this.dead;
    const rate = on ? 1 / FLIGHT.spinUp : -1 / (this.dead && !this.wreck ? 18 : FLIGHT.spinDown);
    this.rotor = Math.max(0, Math.min(1, this.rotor + rate * dt));
    this.rotorAngle += this.rotor * dt * 28;
    this.rpm = this.rotor; this.load = Math.min(1, this.speed / FLIGHT.vmax + Math.abs(this.body.velocity.y) / 10);
    this.sync(dt);
    this.effects();
    this.engineSound(ctx);
  }

  engineSound(ctx) {
    if (!ctx.audio) return;
    if (this.rotor < 0.04 || this.wreck) { ctx.audio.engineStop(this.engineKey); return; }
    const p = this.body.position, c = ctx.camera.position;
    const own = (this.driver && this.driver.isPlayer) || (this.passenger && this.passenger.isPlayer);
    const vol = own ? 0.9 : Math.max(0, 1 - Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) / 140);
    if (vol < 0.05) ctx.audio.engineStop(this.engineKey);
    else ctx.audio.engine(this.engineKey, 0.35 + this.rotor * 0.5, this.load, vol * this.rotor, 0.5);
  }

  /** Copy state to the model, door gun and hull collider. */
  sync() {
    const b = this.body, m = this.model;
    _q.setFromEuler(_e.set(this.pitch, this.yaw, this.roll, 'YXZ'));
    b.quaternion.copy(_q);
    m.root.position.copy(b.position); m.root.quaternion.copy(_q);
    this._fwdV.set(0, 0, -1).applyQuaternion(_q); this._upV.set(0, 1, 0).applyQuaternion(_q);
    m.rotor.rotation.y = this.rotorAngle;
    m.disc.visible = this.rotor > 0.5 && !this.wreck;
    m.disc.material.opacity = 0.16 * Math.max(0, this.rotor - 0.5) * 2;
    m.tailRotor.rotation.x = this.rotorAngle * 1.6;
    m.doorYaw.rotation.y = -this.gun.yaw; m.doorPitch.rotation.x = this.gun.pitch;
    const c = this.collider;
    if (c && !this.wreck) {
      const off = _off.set(0, HULL.oy, 0).applyQuaternion(_q);
      c.cx = b.position.x + off.x; c.cy = b.position.y + off.y; c.cz = b.position.z + off.z;
      c.yaw = this.yaw;
      this.ctx.physics.update(c);
    }
  }

  dispose() {
    const ctx = this.ctx;
    ctx.audio && ctx.audio.engineStop(this.engineKey);
    this.disposeBase();
    this.model.disc.material.dispose(); this.model.glass.dispose();
  }
}
mixin(Heli, HeliFlight);   // flightStep, crashStep, collide
mixin(Heli, HeliCombat);   // takeDamage, onBullet, onExplosion, repair, explodeNow, effects
mixin(Heli, HeliGuns);     // fireCannon, fireRocket, fireDoor, aimDoor, aimDoorAt, tickGuns
addCountermeasures(Heli);  // popFlares, tickFlares, flareCount, missileWarning (Bauplan 19 E9)
