// One fighter jet (Bauplan 19 E9). Duck-typed like Heli / Tank (vehicles/index.js treats them alike): team, hp, maxHp, dead, wreck, driver,
// body.{position,velocity,quaternion}, takeDamage, onBullet, onExplosion, repair, update, dispose.
// Flight = arcade kinematics (flight.js, no rb body), obstacles (collide.js), damage + crash (combat.js), guns (guns.js), seeker (lock.js),
// flares (countermeasures.js), player control (drive.js). Only the player flies in E9; bot pilots follow in E10.
import * as THREE from 'three';
import { mixin } from '../../core/mixin.js';
import { VehicleBase } from '../base.js';
import { buildJet } from './model.js';
import { MAX_HP, HULL, GEAR, FLIGHT, EXIT_SIDES } from './consts.js';
import { JetFlight } from './flight.js';
import { JetCollide } from './collide.js';
import { JetCombat } from './combat.js';
import { JetGuns } from './guns.js';
import { JetLock } from './lock.js';
import { lockHint } from '../../weapons/air-targets.js';
import { addCountermeasures } from '../countermeasures.js';

export { MAX_HP };
const _e = new THREE.Euler(), _off = new THREE.Vector3(), _l = new THREE.Vector3();

export class Jet extends VehicleBase {
  constructor(ctx, team, x, z, yaw, id) {
    super(ctx, team, x, z, yaw, id, MAX_HP, 'jet');
    this.isJet = true;
    this.passenger = null;
    this.reach = 5; this.respawnTime = 180; this.engineKey = 'jet' + id;
    this.exitSides = EXIT_SIDES;
    this.q = new THREE.Quaternion().setFromEuler(_e.set(0, yaw, 0, 'YXZ'));
    this._fwdV = new THREE.Vector3(0, 0, -1); this._rightV = new THREE.Vector3(1, 0, 0); this._upV = new THREE.Vector3(0, 1, 0);
    this.attitude();
    const y = this.groundUnder(x, z) + GEAR;
    this.body = { position: new THREE.Vector3(x, y, z), velocity: new THREE.Vector3(), quaternion: this.q.clone() };
    this.prevPos = new THREE.Vector3(x, y, z);
    this.grounded = true; this.agl = GEAR; this.onStrip = true; this.power = 0; this.sink = 0; this.lift = 1; this.bank = 0; this.pitch = 0;
    this.gear = true; this.ab = false; this.crashCd = 0; this.cockpitView = false;
    // input: thr (throttle lever 0..1), ab (afterburner), brake, pitch / roll / yaw -1..1 (roll = bank command)
    this.input = { thr: 0, ab: false, brake: true, pitch: 0, roll: 0, yaw: 0 };
    this.initFlares();
    this.cannonCd = 0; this.missileCd = 0; this.missileIdle = 0; this.missiles = 4;
    this.lockS = { target: null, t: 0 };
    this.model = buildJet(ctx.weapons.debug.vm.env, team, ctx.quality.key);
    ctx.scene.add(this.model.root);
    this.collider = ctx.physics.addBox(x, y + HULL.oy, z, HULL.hx, HULL.hy, HULL.hz, yaw, { vehicle: this, material: 'metal', rbBody: true });
    this.sync();
  }

  /** Local point -> world (out). */
  local(p, out) { return out.set(p[0], p[1], p[2]).applyQuaternion(this.body.quaternion).add(this.body.position); }
  syncQuat() { this.body.quaternion.copy(this.q); }

  /** Aboard and on the runway, slow: may get out. */
  canExit() { return this.wreck || (this.grounded && this.speed < 6); }

  seatChanged(actor) { this.model.driver.visible = !!actor && !this.wreck && !(actor && actor.isPlayer && this.cockpitView); }
  leave(actor) { super.leave(actor); if (actor && actor.isPlayer) lockHint(''); }
  clearInput() { const i = this.input; i.thr = 0; i.ab = false; i.brake = true; i.pitch = 0; i.roll = 0; i.yaw = 0; }

  update(dt) {
    if (dt <= 0) return;
    const ctx = this.ctx;
    this.tickFlares(dt);
    this.crashCd -= dt; this.cannonCd -= dt; this.missileCd -= dt;
    if (this.wreck) this.deadT += dt;
    else if (this.dead) this.crashStep(dt);
    else this.flightStep(dt);
    this.tickGuns(dt);
    // nobody at the controls in the air (pilot killed): the jet falls
    if (!this.driver && !this.dead && !this.grounded && this.agl > 6) { this.emptyT = (this.emptyT || 0) + dt; if (this.emptyT > 1.2) this.takeDamage(MAX_HP * 2, null); } else this.emptyT = 0;
    this.rpm = this.power; this.load = Math.min(1, this.speed / FLIGHT.vTop);
    this.sync();
    this.effects();
    this.engineSound(ctx);
  }

  engineSound(ctx) {
    if (!ctx.audio) return;
    const on = (this.driver || this.power > 0.05 || this.speed > 4) && !this.wreck;
    if (!on) { ctx.audio.engineStop(this.engineKey); return; }
    const p = this.body.position, c = ctx.camera.position;
    const own = this.driver && this.driver.isPlayer;
    const vol = own ? 0.9 : Math.max(0, 1 - Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) / 260);
    if (vol < 0.05) ctx.audio.engineStop(this.engineKey);
    else ctx.audio.engine(this.engineKey, 0.3 + this.power * 0.6 + (this.ab ? 0.1 : 0), this.ab ? 1 : this.power, vol, 1.9);
  }

  /** Copy state to the model and the hull collider. */
  sync() {
    const b = this.body, m = this.model;
    b.quaternion.copy(this.q);
    m.root.position.copy(b.position); m.root.quaternion.copy(this.q);
    m.gear.visible = this.gear;
    const flame = !this.wreck && !this.dead && this.power > 0.25;
    m.burner.visible = flame && (this.ab || this.power > 0.8);
    if (m.burner.visible) m.burner.scale.setScalar(this.ab ? 1 : 0.55);
    const inside = !!(this.ctx.player && this.ctx.player.vehicle === this && this.cockpitView);
    m.glass.visible = !inside;
    const c = this.collider;
    if (c && !this.wreck) {
      const off = _off.set(0, HULL.oy, 0).applyQuaternion(this.q);
      c.cx = b.position.x + off.x; c.cy = b.position.y + off.y; c.cz = b.position.z + off.z;
      c.yaw = this.yaw;
      this.ctx.physics.update(c);
    }
    void _l;
  }

  dispose() {
    const ctx = this.ctx;
    ctx.audio && ctx.audio.engineStop(this.engineKey);
    this.disposeBase();
    this.model.glass.dispose();
  }
}
mixin(Jet, JetFlight);     // flightStep, airSteer, groundContact, crashStep, attitude
mixin(Jet, JetCollide);    // collide, probe, crashNow
mixin(Jet, JetCombat);     // takeDamage, onBullet, onExplosion, explodeNow, effects
mixin(Jet, JetGuns);       // fireCannon, fireMissile, tickGuns
mixin(Jet, JetLock);       // seek, takeLock
addCountermeasures(Jet);   // popFlares, tickFlares, flareCount, warnings
