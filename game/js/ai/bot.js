// Bot actor: state, movement physics (same model as the player), weapon handling.
import * as THREE from 'three';
import { Actor } from '../core/actor.js';
import { WEAPONS, GRENADE } from '../config.js';
import { BotBody } from './body.js';
import { BotMove } from './bot-move.js';
import { mixin } from '../core/mixin.js';
import { DEFAULT_PERSONA } from './personality.js';

const _eye = new THREE.Vector3(), _dir = new THREE.Vector3(), _mz = new THREE.Vector3();
const _vel = new THREE.Vector3();

export class Bot extends Actor {
  constructor(S, { name, team, role, material, tagCss }) {
    super({ name, team, isPlayer: false });
    this.S = S;
    this.role = role;                    // 'rifle' | 'sniper'
    this.diff = S.diff;
    this.body = new BotBody(team, material, name, tagCss);
    this.mesh = this.body.root;                 // pivot hierarchy only (drawn through ai/instancing.js)
    if (this.body.tag) S.ctx.scene.add(this.body.tag);
    this.mesh.visible = false;
    this.weapon = role === 'sniper' ? 'sniper' : 'rifle';
    this.post = null; this.postUntil = 0;                                      // floors.js
    this.vehicle = null; this.vehRole = null; this.vehTask = null; this.vehCd = 0; this.vehFail = null; this.drive = null; this.gun = null;   // vehicles/bot (crews)
    this.lastFiredAt = -99;
    this.lodTier = 0;                                                          // ai/lod.js (0 nah, 1 Mitte, 2 fern)
    this.sprinting = false;
    this.hitWall = false;

    // character traits
    this.aggr = Math.random();
    this.persona = DEFAULT_PERSONA;       // ai/personality.js (Faktoren auf vorhandene Werte)
    this.flanker = false;
    this.lane = 'center';
    // ammo bookkeeping
    this.mags = {};
    for (const id of Object.keys(WEAPONS)) this.mags[id] = WEAPONS[id].mag;
    this.classId = 'assault';            // js/classes (assigned on every spawn)
    this.primary = this.weapon;          // main weapon of the class
    this.reloadT = 0; this.reloadDur = 1;
    this.fireCd = 0; this.burstLeft = 0; this.burstPause = 0;
    this.switchT = 0;
    this.throwT = -1; this.pendingThrow = null;
    // navigation
    this.path = null; this.pathIdx = 0; this.pathVersion = 0;
    this.pathReq = null; this.pathQueued = false; this.pathFail = false; this.lastPathReq = -9;
    this.goalX = 0; this.goalZ = 0; this.hasGoal = false;
    this.stuckT = 0; this.stuckCount = 0; this.sideStepT = 0; this.sideDir = 1; this.jumpT = 0;
    // intent (set by brain each frame)
    this.wantX = 0; this.wantZ = 0; this.wantSpeed = 0; this.wantCrouch = false; this.wantProne = false;
    this.wantFire = false; this.aimRaised = 0.3; this.reloadFrac = 0;
    this.lookX = 0; this.lookZ = 0; this.lookY = 0; this.hasLook = false;
    // brain memory
    this.target = null; this.targetSeenT = -99; this.huntUntil = 0; this.job = null; this.pinnedUntil = 0; this.callT = 0; this.fireAfter = 0;
    this.lastKnown = new THREE.Vector3(); this.lastKnownT = -99;
    this.spot = new Map();
    this.scanT = Math.random() * 0.2;
    this.alertT = -99; this.alertX = 0; this.alertZ = 0; this.alertR = 0; this.alertY = undefined;
    this.holdT = 0; this.holdYaw = 0; this.goalWait = 0;
    this.strafeT = 0; this.strafeDir = 0; this.combatCrouch = false;
    this.cs = 0; this.csT = 0; this.cx = 0; this.cz = 0; this.waitT = 0; this.peekT = 0; this.cycles = 0; this.coverCd = 0;
    this.coverCheckT = 0;
    this.retreatUntil = 0; this.retreatX = 0; this.retreatZ = 0;
    this.grenadeCd = 0;
    this.aimBiasY = 0; this.aimBiasP = 0; this.biasT = 0; this.trackT = 0;
    this.lastHitT = -99;
    this.relocate = false;
    this.needPlan = true;
    this.stepTimer = 0;
    // misc brain state
    this.reqX = 0; this.reqZ = 0; this.reqY = undefined; this.replan = false; this.pathPartial = false; this.gy = undefined;
    this.gx = 0; this.gz = 0; this.goalActive = false; this.goalMode = 'push'; this.lastWp = null; this.spotIdx = 0;
    this.holdCrouch = false; this.retreatCd = 0; this.strafeFlipT = 0; this.noSeeT = 0;
    this.firePosX = 0; this.firePosZ = 0; this.tgx = 0; this.tgy = 0; this.tgz = 0;
    this.grenadeCheckT = 0; this.climbCd = 0; this.barrelC = null; this.barrelUntil = 0; this.barrelCheckT = 0;
    this.objRole = 'roam'; this.objFlag = null; this.orderDone = null;   // orderDone: Befehlsobjekt, das dieser Bot schon ausgeführt hat (ai/orders.js)
    this.dodgeT = 0; this.dodgeX = 0; this.dodgeZ = 0; this.dodgeCheckT = 0; this.dodgeDecideT = 0; this.jeepGrenCheckT = 0;
    this.rpgRole = false; this.rockets = 0; this.rpgT = 0; this.rpgCd = 0; this.rpgCheckT = 0; this.rpgDeadline = 0; this.rpgAtPlayer = false; this.rpgPoint = new THREE.Vector3(); this.losCheckT = 0; this.losOk = true; this.sigma = 0.03; this.seePoint = 0; this.turnErr = 0; this.pathFailT = 0;
  }

  spawn(x, y, z, yaw) {
    super.spawn(x, y, z, yaw);
    if (this.S.ragdolls) this.S.ragdolls.stop(this);
    this.body.reset();
    this.mesh.visible = true;
    for (const id of Object.keys(WEAPONS)) this.mags[id] = WEAPONS[id].mag;
    this.weapon = this.role === 'sniper' ? 'sniper' : 'rifle';
    this.body.setWeapon(this.weapon);
    this.reloadT = 0; this.fireCd = 0.3; this.burstLeft = 0; this.burstPause = 0; this.switchT = 0;
    this.throwT = -1; this.pendingThrow = null;
    this.vehTask = null; this.drive = null; this.gun = null;
    this.path = null; this.pathReq = null; this.pathFail = false; this.hasGoal = false;
    this.stuckT = 0; this.stuckCount = 0; this.sideStepT = 0;
    this.target = null; this.huntUntil = 0; this.spot.clear(); this.barrelC = null;
    this.dodgeT = 0; this.rockets = this.rpgRole ? 2 : 0; this.rpgT = 0; this.rpgCd = this.S.time + 8 + Math.random() * 8; this.body.setRpg(this.rockets > 0);
    this.alertT = -99; this.holdT = 0.5 + Math.random() * 1.5; this.holdYaw = yaw;
    this.cs = 0; this.coverCd = 0; this.retreatUntil = 0; this.relocate = false; this.goalActive = false; this.replan = false;
    this.grenadeCd = this.S.time + 6 + Math.random() * 8;
    this.lastHitT = -99;
    this.crouching = false;
    this.wantFire = false;
    this.needPlan = true;
    this.S.onBotSpawn(this);
  }

  die(info) {
    if (this.vehicle) this.S.ctx.vehicles.eject(this, true);       // a dead crew member falls out of the vehicle first
    super.die(info);
    const d = info && info.dir;
    const ragdoll = this.S.ragdolls && (!this.S.lod || this.S.lod.allowRagdoll(this)) && this.S.ragdolls.start(this, info);    // uses the current velocity; Großschlacht: nur in Kameranähe (lod.js)
    if (!ragdoll) this.body.die(d ? d.x : 0, d ? d.z : 0, this.yaw);
    this.velocity.set(0, 0, 0);
    this.cs = 0; this.target = null; this.throwT = -1; this.rpgT = 0;
  }

  // -------------------------------------------------------------- navigation
  setPath(p, gx, gz) {
    this.pathVersion = this.S.nav.version;
    if (!p) { this.path = null; this.pathFail = true; this.pathFailT = this.S.time; return; }
    this.path = p; this.pathIdx = 0; this.pathFail = false; this.pathPartial = !!p.partial;
    this.goalX = gx; this.goalZ = gz;
  }

  /** Does the remaining path pass through the changed rectangle? (navChanged) */
  pathTouches(r) {
    if (!this.path) return false;
    for (let i = this.pathIdx * 2; i < this.path.length; i += 2) {
      if (this.path[i] > r.minX - 4 && this.path[i] < r.maxX + 4 && this.path[i + 1] > r.minZ - 4 && this.path[i + 1] < r.maxZ + 4) return true;
    }
    return false;
  }

  // ----------------------------------------------------------------- weapons
  get ammo() { return this.mags[this.weapon]; }

  startReload() {
    if (this.reloadT > 0 || this.mags[this.weapon] >= WEAPONS[this.weapon].mag) return;
    this.reloadDur = WEAPONS[this.weapon].reload * (this.diff.reaction > 0.5 ? 1.15 : 1);
    this.reloadT = this.reloadDur;
  }

  switchWeapon(id) {
    if (this.weapon === id) return;
    this.weapon = id;
    this.body.setWeapon(id);
    this.switchT = 0.45;
    this.reloadT = 0; this.burstLeft = 0;
  }

  canFire() {
    return this.alive && this.reloadT <= 0 && this.fireCd <= 0 && this.switchT <= 0 && this.throwT < 0 && this.mags[this.weapon] > 0;
  }

  /** Fire one bullet along the current view direction plus the bot's aim error. sigma = angular error (rad). */
  fire(sigma) {
    const S = this.S, ctx = S.ctx, def = WEAPONS[this.weapon];
    this.eyePosition(_eye);
    // clustered bias (re-rolled by the brain) + small per-shot jitter
    const jy = this.aimBiasY + (Math.random() - 0.5) * sigma * 0.6;
    const jp = this.aimBiasP + (Math.random() - 0.5) * sigma * 0.6;
    const yaw = this.yaw + jy, pitch = this.pitch + jp, cp = Math.cos(pitch);
    _dir.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
    this.body.muzzleWorld(_mz);
    this.mags[this.weapon]--;
    this.fireCd = 60 / def.rpm;
    this.lastFiredAt = ctx.time;
    this.body.kick(this.weapon === 'sniper' ? 1.4 : 0.7);
    S.onBotShot(this, _eye, _dir);
    ctx.weapons.fireBullet(this, _eye, _dir, this.weapon, _mz);
    if (this.mags[this.weapon] <= 0) this.startReload();
  }

  /** Release the pending grenade. */
  releaseGrenade() {
    const p = this.pendingThrow;
    this.pendingThrow = null;
    if (!p || this.grenades <= 0) return;
    this.grenades--;
    this.eyePosition(_eye);
    const f = this.flatForward(_dir);
    _eye.addScaledVector(f, 0.5); _eye.y -= 0.15;
    _vel.set(p.x, p.y, p.z);
    this.S.ctx.weapons.throwGrenade(this, _eye.clone(), _vel.clone());
  }

  update(dt) {
    const S = this.S;
    if (!this.alive) { const bd = S.lod ? S.lod.bodyDt(this, dt) : dt; if (bd > 0) this.body.update(bd, this, S.camPos); return; }
    // timers
    if (this.fireCd > 0) this.fireCd -= dt;
    if (this.switchT > 0) this.switchT -= dt;
    if (this.reloadT > 0) {
      this.reloadT -= dt;
      this.reloadFrac = Math.max(0.001, 1 - this.reloadT / this.reloadDur);
      if (this.reloadT <= 0) { this.mags[this.weapon] = WEAPONS[this.weapon].mag; this.reloadFrac = 0; this.reloadT = 0; }
    } else this.reloadFrac = 0;
    if (this.throwT >= 0) {
      this.throwT += dt;
      if (this.throwT > 0.4 && this.pendingThrow) this.releaseGrenade();
      if (this.throwT > 0.7) this.throwT = -1;
    }
    const crews = S.ctx.vehicles && S.ctx.vehicles.crews;
    const mode = crews ? crews.step(this, dt) : 0;                  // 0 = normal, 1 = seated (handled), 2 = walking to a vehicle
    if (mode === 1) return;
    if (mode === 0) {
      if (this.stunUntil > S.ctx.time) { this.wantSpeed = 0; this.wantFire = false; this.hasLook = false; }   // Blendknall (classes/gadgets/fx-flash.js)
      else S.think(this, dt);
    }
    else this.wantProne = this.wantCrouch = false;                  // unterwegs zum Fahrzeug: aufstehen
    this.turn(dt);
    this.moveStep(dt);
    const bd = S.lod ? S.lod.bodyDt(this, dt) : dt;           // Bauplan 19 E2: Körperanimation nach Kameraabstand
    if (bd > 0) this.body.update(bd, this, S.camPos);
  }

  /** Smooth view toward the look target (or the movement direction). */
  turn(dt) {
    const rate = this.hasLook ? this.diff.aimSpeed : 6;
    let ty = this.yaw, tp = 0;
    if (this.hasLook) {
      const dx = this.lookX - this.position.x, dz = this.lookZ - this.position.z;
      const dh = Math.hypot(dx, dz);
      if (dh > 0.05) ty = Math.atan2(-dx, -dz);
      this.eyePosition(_eye);
      tp = Math.atan2(this.lookY - _eye.y, Math.max(0.1, dh));
    } else if (Math.hypot(this.wantX, this.wantZ) > 0.1 && this.wantSpeed > 0.5) {
      ty = Math.atan2(-this.wantX, -this.wantZ);
    }
    let d = ty - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    const k = 1 - Math.exp(-rate * 1.6 * dt);
    // constant-speed component so far-away targets are reached in bounded time
    const maxStep = (rate * 0.9 + 2) * dt;
    this.yaw += Math.abs(d * k) > maxStep ? Math.sign(d) * maxStep : d * k;
    this.turnErr = Math.abs(d);
    this.pitch += (tp - this.pitch) * Math.min(1, rate * 1.4 * dt);
  }
}

export { GRENADE };
mixin(Bot, BotMove);   // moveStep
