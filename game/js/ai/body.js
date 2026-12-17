// Soldier rig + procedural animation (walk/run, crouch, aim, recoil, flinch, reload, throw, death).
import * as THREE from 'three';
import { PLAYER, WEAPON_MODEL } from '../config.js';
import { DIM, WEAPON_MUZZLE_Z, RPG_MUZZLE_Z } from './body-geo.js';
import { clamp, lerp, gaitStep, poseLegs, poseTorso, poseHead, flinchStep } from './body-anim.js';
import { poseArms } from './body-arms.js';

const DOWN = new THREE.Vector3(0, -1, 0);
const _S = new THREE.Vector3(), _H = new THREE.Vector3(), _E = new THREE.Vector3(), _u = new THREE.Vector3();
const _pole = new THREE.Vector3(), _d = new THREE.Vector3(), _g = new THREE.Vector3(), _qi = new THREE.Quaternion();
const _a = new THREE.Vector3(), _b = new THREE.Vector3();

function tagSprite(name, css) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 64;
  const c = cv.getContext('2d');
  c.font = 'bold 36px system-ui, sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.75)'; c.lineJoin = 'round';
  c.strokeText(name, 128, 34);
  c.fillStyle = css;
  c.fillText(name, 128, 34);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true, fog: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(1.1, 0.275, 1);
  sp.position.y = 2.2;
  sp.renderOrder = 20;
  sp.visible = false;
  return sp;
}

export class BotBody {
  /** Pure pivot hierarchy: nothing here is added to the scene; ai/instancing.js draws all bots through shared InstancedMeshes. */
  constructor(team, material, name, tagCss) {
    this.team = team;
    this.root = new THREE.Group();
    this.tilt = new THREE.Group();
    this.hips = new THREE.Bone();
    this.root.add(this.tilt);
    this.tilt.add(this.hips);
    this.thigh = []; this.shin = []; this.ankle=[];
    for (const side of [-1, 1]) {
      const th = new THREE.Bone(); th.position.set(side * DIM.hipX, 0, 0);
      const sh = new THREE.Bone(); sh.position.y = -DIM.thigh;
      th.add(sh);
      const foot=new THREE.Bone();
      foot.name=side<0?'ankle.L':'ankle.R';
      foot.position.y=-DIM.shin;
      sh.add(foot);this.ankle.push(foot);
      this.hips.add(th);
      this.thigh.push(th); this.shin.push(sh);
    }
    this.spine = new THREE.Bone();
    this.spine.position.y = DIM.spineY;
    this.hips.add(this.spine);
    this.shoulder = []; this.elbow = [];
    for (const side of [-1, 1]) {
      const sh = new THREE.Bone(); sh.position.set(side * DIM.shoulderX, DIM.shoulderY, 0);
      const el = new THREE.Bone(); el.position.y = -DIM.upperArm;
      sh.add(el);
      this.spine.add(sh);
      this.shoulder.push(sh); this.elbow.push(el);
    }
    this.weaponPivot = new THREE.Group();
    this.weaponPivot.rotation.order = 'YXZ';     // yaw first: lets the pose cancel the aim-stance twist
    this.spine.add(this.weaponPivot);
    this.muzzles = {};
    for (const id of Object.keys(WEAPON_MUZZLE_Z)) {
      const mz = new THREE.Object3D(); mz.position.z = WEAPON_MUZZLE_Z[id];
      this.weaponPivot.add(mz);
      this.muzzles[id] = mz;
    }
    this.rpgMesh = null; this.rpgMuzzle = null; this.rpgAim = 0;
    this.weaponId = 'rifle';
    this.tag = null;
    if (team === 'A') this.tag = tagSprite(name, tagCss);      // added to the scene by the owner (not a child of root)

    this.phase = Math.random() * 6;
    this.t = Math.random() * 10;
    this.aim = 0;               // smoothed 0 low-ready .. 1 raised
    this.recoil = 0;
    this.flinch = 0; this.flinchS = 0; this.flinchSide = 1; this.flinchFB = 1;   // flinchFB: +1 hit from the front (snap back), -1 from behind
    this.fireHold = 0;
    this.spd = 0; this.fwdS = 0; this.sideS = 0; this.sprintW = 0; this.airW = 0;  // smoothed locomotion
    this.fallVy = 0; this.wasAir = false; this.landDip = 0; this.landTgt = 0; this.exert = 0; this.breathPh = 0; this.breathAmp = 0.012; this.revW = 0;
    this.leanV = 0; this.headYaw = 0; this.headPitch = 0; this.headRoll = 0;
    this.look = new Float32Array(3);            // head yaw / pitch / roll, read by ai/instancing.js (shader turns the head vertices)
    this.crouch = 0;
    this.deathT = 0; this.dead = false; this.deathDir = 1;
    this.throwT = -1;
    this.reloadAnim = 0;
    this.lean = 0;
    this.ragdollMode = false;
    this.rig = [this.hips, this.spine, ...this.shoulder, ...this.elbow, ...this.thigh, ...this.shin];
    // The instanced renderer consumes these rigid bone transforms directly.
    const labels=['pelvis','spine','shoulder.L','shoulder.R','elbow.L','elbow.R','thigh.L','thigh.R','shin.L','shin.R'];
    this.rig.forEach((bone,i)=>bone.name=labels[i]);
    this.root.updateMatrixWorld(true);
    this.skeleton=new THREE.Skeleton([...this.rig,...this.ankle]);
    this.restPos = this.rig.map((o) => o.position.clone());
  }

  /** A physical ragdoll takes over: bones are driven in world space, so the root goes to the origin. */
  beginRagdoll() {
    for(const foot of this.ankle)foot.quaternion.identity();
    this.dead = true; this.ragdollMode = true;
    this.root.position.set(0, 0, 0); this.root.rotation.set(0, 0, 0);
    this.tilt.rotation.set(0, 0, 0); this.tilt.position.set(0, 0, 0);
    this.look.fill(0);
    if (this.tag) this.tag.visible = false;
  }

  restoreRig() {
    this.rig.forEach((o, i) => { o.position.copy(this.restPos[i]); o.quaternion.identity(); o.scale.set(1, 1, 1); });
  }

  /** Show / hide the shoulder launcher (a pivot only; drawn by the instanced renderer). */
  setRpg(on) {
    if (on && !this.rpgMesh) {
      const m = new THREE.Group();
      m.position.set(0.24, 0.5, 0.06);
      this.spine.add(m);
      const mz = new THREE.Object3D(); mz.position.z = RPG_MUZZLE_Z; m.add(mz);
      this.rpgMesh = m; this.rpgMuzzle = mz;
    }
    if (this.rpgMesh) this.rpgMesh.visible = !!on;
  }

  setWeapon(id) {
    id = WEAPON_MODEL[id] || id;
    if (id === this.weaponId || !this.muzzles[id]) return;
    this.weaponId = id;
  }

  kick(amount = 1) { this.recoil = Math.min(1.5, this.recoil + amount); this.fireHold = 0.45; }
  /** Hit reaction. bot + from (a world position, optional) pick the side and front/back of the reaction. */
  doFlinch(bot, from) {
    this.flinch = 1; this.flinchSide = Math.random() < 0.5 ? -1 : 1; this.flinchFB = 1;
    if (!bot || !from) return;
    const dx = from.x - bot.position.x, dz = from.z - bot.position.z;
    const sy = Math.sin(bot.yaw), cy = Math.cos(bot.yaw);
    const fwd = -dx * sy - dz * cy, right = dx * cy - dz * sy;
    this.flinchFB = fwd >= 0 ? 1 : -1;
    this.flinchSide = right >= 0 ? -1 : 1;           // twist away from the shooter
  }
  startThrow() { this.throwT = 0; }

  die(dirX, dirZ, yaw) {
    this.dead = true; this.deathT = 0;
    this.look.fill(0);
    // fall backwards if hit from the front, forwards otherwise
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    this.deathDir = (dirX * fx + dirZ * fz) < 0 ? 1 : -1;   // dir = travel direction of the bullet
    this.deathTwist = Math.max(-.64,Math.min(.64,dirX*Math.cos(yaw)-dirZ*Math.sin(yaw)))*.78;
  }

  reset() {
    for(const foot of this.ankle)foot.quaternion.identity();
    if (this.ragdollMode) { this.ragdollMode = false; this.restoreRig(); }
    this.dead = false; this.deathT = 0;
    this.tilt.rotation.set(0, 0, 0);
    this.tilt.position.set(0, 0, 0);
    this.recoil = 0; this.flinch = 0; this.flinchS = 0; this.throwT = -1; this.fireHold = 0;
    this.spd = 0; this.sprintW = 0; this.airW = 0; this.landDip = 0; this.landTgt = 0; this.exert = 0; this.revW = 0; this.leanV = 0;
    this.look.fill(0); this.headYaw = this.headPitch = this.headRoll = 0;
    this.root.visible = true;
  }

  muzzleWorld(out) { return this.muzzles[this.weaponId].getWorldPosition(out); }

  // ---------------------------------------------------------------- IK
  _solveArm(i, side, target) {
    const sh = this.shoulder[i], el = this.elbow[i];
    _S.copy(sh.position);
    _d.subVectors(target, _S);
    const a = DIM.upperArm, b = 0.27;
    let d = _d.length();
    d = clamp(d, 0.12, a + b - 0.01);
    _u.copy(_d).normalize();
    const x = (a * a - b * b + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, a * a - x * x));
    _pole.set(side * 0.8, -1, 0.35);
    _pole.addScaledVector(_u, -_pole.dot(_u)).normalize();
    _E.copy(_S).addScaledVector(_u, x).addScaledVector(_pole, h);
    _a.subVectors(_E, _S).normalize();
    sh.quaternion.setFromUnitVectors(DOWN, _a);
    _H.copy(_S).addScaledVector(_u, d);
    _b.subVectors(_H, _E).normalize();
    _qi.copy(sh.quaternion).invert();
    _b.applyQuaternion(_qi);
    el.quaternion.setFromUnitVectors(DOWN, _b);
  }

  // ------------------------------------------------------------- per frame
  /**
   * bot: Bot (position, velocity, yaw, pitch, height, onGround, alive, weapon..., body inputs:
   *  aimRaised 0..1, reloadFrac (0 = not reloading), sprinting)
   */
  update(dt, bot, camPos) {
    this.t += dt;
    const root = this.root;
    if (this.ragdollMode) return;                        // bones are driven by the ragdoll manager
    root.position.copy(bot.position);
    root.rotation.y = bot.yaw + (this.dead ? this.deathTwist*Math.min(1,this.deathT/.5) : 0);

    if (this.dead) { this._updateDeath(dt, bot); this._tag(bot, camPos); return; }

    const moving = gaitStep(this, dt, bot);
    const targetCrouch = clamp((PLAYER.height - bot.height) / (PLAYER.height - PLAYER.crouchHeight), 0, 1);
    this.crouch += (targetCrouch - this.crouch) * Math.min(1, dt * 14);
    this.recoil *= Math.exp(-dt * 14);
    flinchStep(this, dt);

    const drop = poseLegs(this, bot, this.crouch, moving);
    poseTorso(this, dt, bot, this.crouch, moving, drop);
    poseArms(this, dt, bot);
    poseHead(this, dt, bot);
    if (this.rpgMesh && this.rpgMesh.visible) {
      this.rpgAim += ((bot.rpgT > 0 ? 1 : 0) - this.rpgAim) * Math.min(1, dt * 6);
      this.rpgMesh.rotation.x = lerp(0.95, bot.pitch * 0.4, this.rpgAim);
      this.rpgMesh.position.set(lerp(0.24, 0.2, this.rpgAim), lerp(0.5, 0.55, this.rpgAim), lerp(0.06, -0.05, this.rpgAim));
    }
    this.updateTag(bot, camPos);
  }

  _updateDeath(dt, bot) {
    this.deathT += dt;
    const p = clamp(this.deathT / 0.65, 0, 1);
    const e = p*p*(3-2*p);
    this.tilt.rotation.z=this.deathTwist*.42*Math.sin(p*Math.PI);
    this.tilt.rotation.x = this.deathDir * (Math.PI / 2 - 0.12) * e;
    this.tilt.position.y = .1*e-.085*Math.sin(p*Math.PI);
    this.tilt.position.z = this.deathDir * -0.15 * e;
    for (let i = 0; i < 2; i++) {
      this.thigh[i].rotation.set(0.7 * e * (i ? 1 : 0.4), 0, (i ? 0.2 : -0.2) * e);
      this.shin[i].rotation.set(-0.9 * e, 0, 0);this.ankle[i].rotation.x=-.18*e;
    }
    this.hips.position.x = 0; this.hips.rotation.set(0, 0, 0);
    this.hips.position.y = lerp(this.hips.position.y, 0.5, Math.min(1, dt * 10));
    this.spine.rotation.set(0.1 * e, 0, 0);
    this.weaponPivot.position.set(0.14, 0.1, -0.1);
    this.weaponPivot.rotation.set(-0.5, 0, 0.3);
    this.weaponPivot.updateMatrix();
    _g.set(0.28, 0.15, -0.15); this._solveArm(1, 1, _g);
    _g.set(-0.28, 0.1, -0.2); this._solveArm(0, -1, _g);
  }

  _tag(bot, camPos) {
    if (!this.tag) return;
    const dx = bot.position.x - camPos.x, dz = bot.position.z - camPos.z;
    this.tag.visible = !this.dead && dx * dx + dz * dz < 1600;
  }

  updateTag(bot, camPos) {
    this._tag(bot, camPos);
    if (this.tag && this.tag.visible) this.tag.position.set(bot.position.x, bot.position.y + bot.height + 0.4, bot.position.z);
  }
}
