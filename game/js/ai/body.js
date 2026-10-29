// Soldier rig + procedural animation (walk/run, crouch, aim, recoil, flinch, reload, throw, death).
import * as THREE from 'three';
import { PLAYER } from '../config.js';
import { DIM, getTemplates, WEAPON_MUZZLE_Z, WEAPON_GRIP, buildRpg, RPG_MUZZLE_Z } from './body-geo.js';

const DOWN = new THREE.Vector3(0, -1, 0);
const _S = new THREE.Vector3(), _H = new THREE.Vector3(), _E = new THREE.Vector3(), _u = new THREE.Vector3();
const _pole = new THREE.Vector3(), _d = new THREE.Vector3(), _g = new THREE.Vector3(), _qi = new THREE.Quaternion();
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;

const LOW = { x: 0.12, y: 0.2, z: -0.1, rx: -0.5 };
const HIGH = { x: 0.07, y: 0.37, z: -0.1, rx: 0.0 };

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
  return sp;
}

export class BotBody {
  constructor(team, material, name, tagCss) {
    const T = getTemplates(team);
    const mesh = (geo) => { const m = new THREE.Mesh(geo, material); m.castShadow = true; m.receiveShadow = false; m.frustumCulled = true; return m; };
    this.root = new THREE.Group();
    this.tilt = new THREE.Group();
    this.hips = new THREE.Group();
    this.root.add(this.tilt);
    this.tilt.add(this.hips);
    this.hips.add(mesh(T.pelvis));
    this.thigh = []; this.shin = [];
    for (const side of [-1, 1]) {
      const th = new THREE.Group(); th.position.set(side * DIM.hipX, 0, 0);
      th.add(mesh(T.thigh));
      const sh = new THREE.Group(); sh.position.y = -DIM.thigh;
      sh.add(mesh(T.shin));
      th.add(sh);
      this.hips.add(th);
      this.thigh.push(th); this.shin.push(sh);
    }
    this.spine = new THREE.Group();
    this.spine.position.y = DIM.spineY;
    this.hips.add(this.spine);
    this.spine.add(mesh(T.torso));
    this.shoulder = []; this.elbow = [];
    [[-1, T.upperL, T.foreL], [1, T.upperR, T.foreR]].forEach(([side, up, fo]) => {
      const sh = new THREE.Group(); sh.position.set(side * DIM.shoulderX, DIM.shoulderY, 0);
      sh.add(mesh(up));
      const el = new THREE.Group(); el.position.y = -DIM.upperArm;
      el.add(mesh(fo));
      sh.add(el);
      this.spine.add(sh);
      this.shoulder.push(sh); this.elbow.push(el);
    });
    this.weaponPivot = new THREE.Group();
    this.spine.add(this.weaponPivot);
    this.weapons = {}; this.muzzles = {};
    for (const id of Object.keys(T.weapons)) {
      const w = mesh(T.weapons[id]);
      w.visible = false;
      this.weaponPivot.add(w);
      const mz = new THREE.Object3D(); mz.position.z = WEAPON_MUZZLE_Z[id];
      w.add(mz);
      this.weapons[id] = w; this.muzzles[id] = mz;
    }
    this.rpgMesh = null; this.rpgMuzzle = null; this.rpgAim = 0;
    this.weaponId = 'rifle';
    this.weapons.rifle.visible = true;
    this.tag = null;
    if (team === 'A') { this.tag = tagSprite(name, tagCss); this.root.add(this.tag); }

    this.phase = Math.random() * 6;
    this.t = Math.random() * 10;
    this.aim = 0;               // smoothed 0 low-ready .. 1 raised
    this.recoil = 0;
    this.flinch = 0; this.flinchSide = 1;
    this.crouch = 0;
    this.deathT = 0; this.dead = false; this.deathDir = 1;
    this.throwT = -1;
    this.reloadAnim = 0;
    this.lean = 0;
    this.ragdollMode = false;
    this.rig = [this.hips, this.spine, ...this.shoulder, ...this.elbow, ...this.thigh, ...this.shin];
    this.restPos = this.rig.map((o) => o.position.clone());
  }

  /** A physical ragdoll takes over: bones are driven in world space, so the root goes to the origin. */
  beginRagdoll() {
    this.dead = true; this.ragdollMode = true;
    this.root.position.set(0, 0, 0); this.root.rotation.set(0, 0, 0);
    this.tilt.rotation.set(0, 0, 0); this.tilt.position.set(0, 0, 0);
    if (this.tag) this.tag.visible = false;
  }

  restoreRig() {
    this.rig.forEach((o, i) => { o.position.copy(this.restPos[i]); o.quaternion.identity(); o.scale.set(1, 1, 1); });
  }

  /** Show / hide the shoulder launcher (created lazily, one mesh per carrier). */
  setRpg(on) {
    if (on && !this.rpgMesh) {
      BotBody.rpgGeo = BotBody.rpgGeo || buildRpg();
      const m = new THREE.Mesh(BotBody.rpgGeo, this.weapons.rifle.material);
      m.castShadow = true;
      m.position.set(0.24, 0.5, 0.06);
      this.spine.add(m);
      const mz = new THREE.Object3D(); mz.position.z = RPG_MUZZLE_Z; m.add(mz);
      this.rpgMesh = m; this.rpgMuzzle = mz;
    }
    if (this.rpgMesh) this.rpgMesh.visible = !!on;
  }

  setWeapon(id) {
    if (id === this.weaponId || !this.weapons[id]) return;
    this.weapons[this.weaponId].visible = false;
    this.weapons[id].visible = true;
    this.weaponId = id;
  }

  kick(amount = 1) { this.recoil = Math.min(1.5, this.recoil + amount); }
  doFlinch() { this.flinch = 1; this.flinchSide = Math.random() < 0.5 ? -1 : 1; }
  startThrow() { this.throwT = 0; }

  die(dirX, dirZ, yaw) {
    this.dead = true; this.deathT = 0;
    // fall backwards if hit from the front, forwards otherwise
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    this.deathDir = (dirX * fx + dirZ * fz) < 0 ? 1 : -1;   // dir = travel direction of the bullet
    this.deathTwist = (Math.random() - 0.5) * 0.9;
  }

  reset() {
    if (this.ragdollMode) { this.ragdollMode = false; this.restoreRig(); }
    this.dead = false; this.deathT = 0;
    this.tilt.rotation.set(0, 0, 0);
    this.tilt.position.set(0, 0, 0);
    this.recoil = 0; this.flinch = 0; this.throwT = -1;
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
    root.rotation.y = bot.yaw + (this.dead ? this.deathTwist : 0);

    if (this.dead) { this._updateDeath(dt, bot); this._tag(bot, camPos); return; }

    const vx = bot.velocity.x, vz = bot.velocity.z;
    const hsp = Math.hypot(vx, vz);
    const sy = Math.sin(bot.yaw), cy = Math.cos(bot.yaw);
    const fwd = hsp > 0.1 ? (-vx * sy - vz * cy) / hsp : 0;
    const side = hsp > 0.1 ? (vx * cy - vz * sy) / hsp : 0;
    this.phase += dt * (hsp * 1.35 + 0.0);
    const moving = clamp(hsp / 2, 0, 1);
    const amp = clamp(hsp * 0.11, 0, 0.72);
    const targetCrouch = clamp((PLAYER.height - bot.height) / (PLAYER.height - PLAYER.crouchHeight), 0, 1);
    this.crouch += (targetCrouch - this.crouch) * Math.min(1, dt * 14);
    const c = this.crouch;
    this.recoil *= Math.exp(-dt * 14);
    this.flinch = Math.max(0, this.flinch - dt * 4);

    // ---- legs
    let drop = 0;
    for (let i = 0; i < 2; i++) {
      const ph = this.phase + i * Math.PI;
      const s = Math.sin(ph), k = amp * (1 - 0.45 * c) * moving;
      let ax = s * k * fwd + c * 1.25;
      let ay = -(Math.max(0, -Math.cos(ph + 0.4)) * k * 1.5 * Math.max(Math.abs(fwd), 0.3)) - c * 2.0 - 0.04;
      let az = (i === 0 ? -1 : 1) * 0.04 + s * k * 0.7 * side * (i === 0 ? 1 : 1);
      if (!bot.onGround) { ax = 0.35 * (i ? 1 : -0.4) + c * 0.6; ay = -0.7; }
      const th = this.thigh[i];
      th.rotation.set(ax, 0, az);
      this.shin[i].rotation.set(ay, 0, 0);
      const dz = DIM.thigh * Math.cos(ax) + DIM.shin * Math.cos(ax + ay) + DIM.foot * 0.9;
      if (dz > drop) drop = dz;
    }
    const bob = Math.abs(Math.sin(this.phase)) * 0.03 * moving * (1 - c);
    this.hips.position.y = drop + bob + (bot.onGround ? 0 : 0);

    // ---- torso
    const sprint = bot.sprinting ? 1 : 0;
    this.lean += ((sprint * 0.2 + c * 0.22) - this.lean) * Math.min(1, dt * 8);
    const breathe = Math.sin(this.t * 1.7 + bot.id) * 0.012;
    this.spine.rotation.set(
      clamp(bot.pitch, -1.2, 1.2) * 0.6 - this.lean + this.recoil * 0.04 + breathe + this.flinch * 0.28,
      Math.sin(this.phase) * 0.07 * moving * fwd + 0.1 * (1 - this.aim),
      this.flinch * this.flinchSide * 0.18 + side * -0.05 * moving,
    );

    // ---- weapon pose
    const aimT = bot.aimRaised;
    this.aim += (aimT - this.aim) * Math.min(1, dt * 7);
    const a = this.aim;
    const wp = this.weaponPivot;
    let rx = lerp(LOW.rx, HIGH.rx, a) + bot.pitch * 0.4 + this.recoil * 0.09;
    let wy = lerp(LOW.y, HIGH.y, a);
    const rl = bot.reloadFrac;
    if (rl > 0) rx += Math.sin(Math.min(1, rl) * Math.PI) * 0.45 - 0.2;
    wp.position.set(lerp(LOW.x, HIGH.x, a), wy, lerp(LOW.z, HIGH.z, a) + this.recoil * 0.05);
    wp.rotation.set(rx, 0, rl > 0 ? Math.sin(rl * Math.PI) * 0.25 : 0);
    wp.updateMatrix();

    const grip = WEAPON_GRIP[this.weaponId];
    // right hand
    _g.set(grip.right[0], grip.right[1], grip.right[2]).applyQuaternion(wp.quaternion).add(wp.position);
    if (this.throwT >= 0) {
      this.throwT += dt;
      const p = this.throwT / 0.65;
      if (p >= 1) this.throwT = -1;
      else if (p < 0.5) { const q = p / 0.5; _g.lerp(_H.set(0.3, 0.98, 0.14), q * q * (3 - 2 * q)); }
      else { const q = (p - 0.5) / 0.5; _g.copy(_H.set(0.3, 0.98, 0.14)).lerp(_a.set(0.2, 0.5, -0.7), Math.min(1, q * 2)); }
    }
    this._solveArm(1, 1, _g);
    // left hand
    if (rl > 0.2 && rl < 0.7) _g.set(0.0, -0.22, -0.12);
    else _g.set(grip.left[0], grip.left[1], grip.left[2]);
    _g.applyQuaternion(wp.quaternion).add(wp.position);
    this._solveArm(0, -1, _g);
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
    const e = 1 - (1 - p) * (1 - p);
    this.tilt.rotation.x = this.deathDir * (Math.PI / 2 - 0.12) * e;
    this.tilt.position.y = 0.1 * e;
    this.tilt.position.z = this.deathDir * -0.15 * e;
    for (let i = 0; i < 2; i++) {
      this.thigh[i].rotation.set(0.7 * e * (i ? 1 : 0.4), 0, (i ? 0.2 : -0.2) * e);
      this.shin[i].rotation.set(-0.9 * e, 0, 0);
    }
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

  updateTag(bot, camPos) { this._tag(bot, camPos); if (this.tag && !this.dead) this.tag.position.y = bot.height + 0.4; }
}
