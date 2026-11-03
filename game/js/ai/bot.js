// Bot actor: state, movement physics (same model as the player), weapon handling.
import * as THREE from 'three';
import { Actor } from '../core/actor.js';
import { PLAYER, WEAPONS, GRENADE } from '../config.js';
import { BotBody } from './body.js';

const _eye = new THREE.Vector3(), _dir = new THREE.Vector3(), _mz = new THREE.Vector3();
const _vel = new THREE.Vector3();
const GROUND_ACCEL = 45, AIR_ACCEL = 8, FRICTION = 9;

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
    this.lastFiredAt = -99;
    this.sprinting = false;
    this.hitWall = false;

    // character traits
    this.aggr = Math.random();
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
    this.wantX = 0; this.wantZ = 0; this.wantSpeed = 0; this.wantCrouch = false;
    this.wantFire = false; this.aimRaised = 0.3; this.reloadFrac = 0;
    this.lookX = 0; this.lookZ = 0; this.lookY = 0; this.hasLook = false;
    // brain memory
    this.target = null; this.targetSeenT = -99; this.huntUntil = 0; this.fireAfter = 0;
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
    this.objRole = 'roam'; this.objFlag = null;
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
    super.die(info);
    const d = info && info.dir;
    const ragdoll = this.S.ragdolls && this.S.ragdolls.start(this, info);    // uses the current velocity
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

  // ---------------------------------------------------------------- physics
  moveStep(dt) {
    const S = this.S;
    // crouch height
    const targetH = this.wantCrouch ? PLAYER.crouchHeight : PLAYER.height;
    if (targetH > this.height) this.height = Math.min(targetH, this.height + dt * 6);
    else this.height = Math.max(targetH, this.height - dt * 8);
    this.crouching = this.height < PLAYER.height - 0.1;

    let wx = this.wantX, wz = this.wantZ;
    let speed = this.wantSpeed;
    if (this.crouching) speed = Math.min(speed, PLAYER.crouchSpeed);
    if (this.inWater) speed *= 0.6;
    if (this.throwT >= 0 || this.switchT > 0.2) speed *= 0.5;
    this.sprinting = speed > PLAYER.walkSpeed + 0.5;

    // unstick side step overrides direction
    if (this.sideStepT > 0) {
      this.sideStepT -= dt;
      const rx = -wz, rz = wx;
      wx = rx * this.sideDir; wz = rz * this.sideDir;
      if (speed < 2) speed = 3;
    }
    // separation from nearby bots
    let px = 0, pz = 0;
    const bots = S.bots;
    for (let i = 0; i < bots.length; i++) {
      const o = bots[i];
      if (o === this || !o.alive) continue;
      const dx = this.position.x - o.position.x, dz = this.position.z - o.position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < 1.44 && d2 > 1e-4) { const d = Math.sqrt(d2); const k = (1.2 - d) / 1.2; px += (dx / d) * k; pz += (dz / d) * k; }
    }
    // make room for the human player (team mates only)
    const pl = S.ctx.player;
    if (this.team === 'A' && pl && pl.alive) {
      const dx = this.position.x - pl.position.x, dz = this.position.z - pl.position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < 6.25 && d2 > 1e-4) {
        const d = Math.sqrt(d2), k = (2.5 - d) / 2.5;
        const pvx = pl.velocity.x, pvz = pl.velocity.z;
        const toward = pvx * -dx + pvz * -dz > 0.5 * d;           // player is walking toward this bot
        // push sideways relative to the player's motion (or straight away when standing)
        let sx = dx / d, sz = dz / d;
        if (toward) { const pl2 = Math.hypot(pvx, pvz) || 1; const cx = -pvz / pl2, cz = pvx / pl2; const sgn = (cx * dx + cz * dz) >= 0 ? 1 : -1; sx = cx * sgn * 0.8 + sx * 0.4; sz = cz * sgn * 0.8 + sz * 0.4; }
        px += sx * k * (toward ? 5 : 1.5); pz += sz * k * (toward ? 5 : 1.5);
      }
    }
    const v = this.velocity;
    let tx = wx * speed + px * 2.5, tz = wz * speed + pz * 2.5;

    const accel = this.onGround ? GROUND_ACCEL : AIR_ACCEL;
    if (this.onGround) {
      const sp = Math.hypot(v.x, v.z);
      if (sp > 0) { const k = Math.max(0, sp - sp * FRICTION * dt) / sp; v.x *= k; v.z *= k; }
    }
    const dx = tx - v.x, dz = tz - v.z, dl = Math.hypot(dx, dz);
    if (dl > 0) { const st = Math.min(dl, accel * dt); v.x += (dx / dl) * st; v.z += (dz / dl) * st; }

    if (this.jumpT > 0) {
      this.jumpT -= dt;
      if (this.onGround && !this.crouching) { v.y = this.inWater ? PLAYER.jumpSpeed * 0.7 : PLAYER.jumpSpeed; this.onGround = false; this.jumpT = 0; }
    }
    v.y -= PLAYER.gravity * dt;
    this.hitWall = false;
    S.ctx.physics.moveBody(this, dt);
    if (this.position.y < -22) S.ctx.match.applyDamage(this, 999, null, { weapon: 'fall' });

    // footsteps (audio listens); only worth emitting when the player could hear them
    const hsp = Math.hypot(v.x, v.z);
    if (this.onGround && hsp > 1.2) {
      this.stepTimer -= dt * hsp;
      if (this.stepTimer <= 0) {
        this.stepTimer = 2.4;
        const cp = S.camPos, ddx = this.position.x - cp.x, ddz = this.position.z - cp.z;
        if (ddx * ddx + ddz * ddz < 2500) S.ctx.events.emit('footstep', { actor: this, water: this.inWater, sprint: this.sprinting });
      }
    }
    // stuck detection
    if (speed > 1.5 && hsp < speed * 0.3) this.stuckT += dt;
    else this.stuckT = Math.max(0, this.stuckT - dt * 2);
    if (this.stuckT > 0.45 && this.onGround && this.jumpT <= 0 && this.stuckT < 0.6) this.jumpT = 0.15;
    if (this.stuckT > 1.5) {
      this.stuckT = 0; this.stuckCount++;
      S.onStuck(this);
    }
  }

  update(dt) {
    const S = this.S;
    if (!this.alive) { this.body.update(dt, this, S.camPos); return; }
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
    S.think(this, dt);
    this.turn(dt);
    this.moveStep(dt);
    this.body.update(dt, this, S.camPos);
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
