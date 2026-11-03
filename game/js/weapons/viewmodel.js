// First-person viewmodel: models parented to the camera, with sway, bob, sprint / aim / switch /
// reload / throw poses, recoil springs and a muzzle flash. The whole rig is scaled to 0.25 and
// moved 4x closer to the camera (looks identical, but can never poke into walls).
import * as THREE from 'three';
import { makeMaterials } from './materials.js';
import { makeEnvMap, flashTexture, flashSideTexture } from './textures.js';
import { buildRifle, buildSniper, buildPistol, buildGrenade } from './models.js';
import { rightGripHand } from './hands.js';
import { buildKnifeRig } from './models-knife.js';
import { buildRpg } from './models-rpg.js';
import { newAnim, reset, rifleReload, sniperReload, pistolReload, rpgReload, sstep } from './reloadanim.js';

const S = 0.25;
const TAN_BASE = Math.tan((75 * Math.PI) / 360);

// per-weapon poses (camera space, virtual metres) and recoil kick strength
const SET = {
  rifle:  { hip: [0.26, -0.3, -0.76], ads: [0, -0.1, -0.5], ry: 0.07, kz: 0.45, kr: 1.0, bobAds: 0.25 },
  sniper: { hip: [0.26, -0.315, -0.78], ads: [0, -0.095, -0.5], ry: 0.06, kz: 1.4, kr: 2.6, bobAds: 0.15 },
  rpg:    { hip: [0.24, -0.24, -0.7], ads: [0, -0.19, -0.52], ry: 0.05, kz: 1.6, kr: 2.2, bobAds: 0.2 },
  pistol: { hip: [0.17, -0.19, -0.6], ads: [0, -0.056, -0.5], ry: 0.05, kz: 0.7, kr: 1.7, bobAds: 0.3 },
  // class weapons borrow the rifle model, shortened (SMG, carbine)
  smg:     { hip: [0.25, -0.29, -0.7], ads: [0, -0.1, -0.5], ry: 0.07, kz: 0.3, kr: 0.8, bobAds: 0.25 },
  carbine: { hip: [0.26, -0.3, -0.74], ads: [0, -0.1, -0.5], ry: 0.07, kz: 0.4, kr: 0.95, bobAds: 0.25 },
};

export function createViewmodel(ctx) {
  const env = makeEnvMap(ctx.renderer);
  const M = makeMaterials(env);
  const matList = Object.values(M).filter((m) => m.isMeshStandardMaterial);
  for (const m of matList) m.userData.base = { c: m.color.clone(), e: m.envMapIntensity };

  const scaleGroup = new THREE.Group();
  scaleGroup.scale.setScalar(S);
  ctx.camera.add(scaleGroup);

  const models = { rifle: buildRifle(M), sniper: buildSniper(M), pistol: buildPistol(M), rpg: buildRpg(M), smg: buildRifle(M), carbine: buildRifle(M) };
  models.smg.root.scale.set(1, 1, 0.78);
  models.carbine.root.scale.set(1, 1, 0.9);
  const rig = new THREE.Group();            // pose root
  scaleGroup.add(rig);
  for (const m of Object.values(models)) { m.root.visible = false; rig.add(m.root); }

  // muzzle flash (front star + side cone), parented to each muzzle
  const flashMat = new THREE.MeshBasicMaterial({ map: flashTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const sideMat = new THREE.MeshBasicMaterial({ map: flashSideTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
  const flash = new THREE.Group();
  const star = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), flashMat);
  star.position.z = -0.03;
  const side1 = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.14), sideMat);
  side1.position.x = 0.0; side1.position.z = -0.12; side1.rotation.y = Math.PI / 2;
  const side2 = side1.clone(); side2.rotation.set(Math.PI / 2, Math.PI / 2, 0);
  flash.add(star, side1, side2);
  for (const o of flash.children) o.frustumCulled = false;
  flash.visible = false;

  // grenade-in-hand rig
  const throwRig = new THREE.Group();
  const throwHand = rightGripHand(M, 0);
  throwHand.rotation.set(0, 0, 0);
  const handGrenade = buildGrenade(M);
  handGrenade.position.set(0.0, 0.0, -0.012);
  throwRig.add(throwHand, handGrenade);
  throwRig.visible = false;
  scaleGroup.add(throwRig);

  const knifeRig = new THREE.Group();
  knifeRig.add(buildKnifeRig(M));
  knifeRig.visible = false;
  scaleGroup.add(knifeRig);

  const A = newAnim();
  const st = {
    id: 'rifle', hidden: false, flashT: 0, t: 0,
    swayX: 0, swayY: 0, swayPX: 0, swayPY: 0,
    kz: 0, kzv: 0, kr: 0, krv: 0, krz: 0, krzv: 0,
    sprint: 0, fov: 75, shade: 1,
  };
  let cur = models.rifle;
  let flashHome = null;

  function setWeapon(id) {
    if (!models[id]) return;
    for (const k in models) models[k].root.visible = k === id && !st.hidden;
    st.id = id;
    cur = models[id];
    cur.muzzle.add(flash);
    flashHome = cur.muzzle;
    flash.visible = false;
    st.flashT = 0;
  }
  setWeapon('rifle');

  const spring = (x, v, k, c, dt) => { v += (-x * k - v * c) * dt; return [x + v * dt, v]; };

  return {
    models, materials: M, SET, env, muzzleObject: () => flashHome,
    setWeapon,
    get id() { return st.id; },
    setHidden(h) {
      if (st.hidden === h) return;
      st.hidden = h;
      cur.root.visible = !h;
      if (h) { throwRig.visible = false; knifeRig.visible = false; flash.visible = false; }
    },
    /** Recoil impulse + muzzle flash. */
    shot() {
      const c = SET[st.id];
      st.kzv += c.kz * (0.8 + Math.random() * 0.4);
      st.krv += c.kr * (0.8 + Math.random() * 0.4);
      st.krzv += (Math.random() - 0.5) * c.kr * 0.8;
      st.flashT = 0.055;
      star.rotation.z = Math.random() * 6.28;
      const k = st.id === 'rpg' ? 2.2 : st.id === 'sniper' ? 1.5 : st.id === 'pistol' ? 0.75 : st.id === 'smg' ? 0.8 : 1;
      flash.scale.setScalar(k * (0.75 + Math.random() * 0.5));
      flash.visible = !st.hidden;
      if (cur.slide) cur.slide.userData.kick = 1;
      if (cur.bolt) cur.bolt.userData.cycle = 0.0001;
    },
    /** World position of the muzzle tip (call after update). */
    muzzleWorld(out) { return cur.muzzle.getWorldPosition(out); },
    /** Dim the weapon when standing in shade (0..1). */
    setShade(s) {
      if (Math.abs(s - st.shade) < 0.01) return;
      st.shade = s;
      for (const m of matList) {
        const b = m.userData.base;
        m.color.copy(b.c).multiplyScalar(s);
        m.envMapIntensity = b.e * (0.35 + 0.65 * s);
      }
    },
    /**
     * s: { aimT, sprintT, reloadP (-1 none), lower (0..1), throwP (-1 none), lookX, lookY, bobT, bobAmt,
     *      onGround, vy, landKick, aspect, fov, dead }
     */
    update(dt, s) {
      st.t += dt;
      const cfg = SET[st.id];
      const aim = s.aimT * s.aimT * (3 - 2 * s.aimT);
      reset(A);
      if (s.reloadP >= 0) {
        (st.id === 'sniper' ? sniperReload : st.id === 'rpg' ? rpgReload : st.id === 'pistol' ? pistolReload : rifleReload)(A, s.reloadP);
      }
      // camera fov compensation + aspect adaption
      scaleGroup.scale.setScalar(S * Math.tan((s.fov * Math.PI) / 360) / TAN_BASE);
      const xMul = Math.min(1, s.aspect / 1.65);

      // sway from look input (weapon lags behind view)
      st.swayY += (s.lookX * 0.55 - st.swayY) * Math.min(1, dt * 10);
      st.swayX += (-s.lookY * 0.55 - st.swayX) * Math.min(1, dt * 10);
      const lag = Math.min(1, dt * 7);
      st.swayPX += (-s.lookX * 0.5 - st.swayPX) * lag;
      st.swayPY += (s.lookY * 0.5 - st.swayPY) * lag;
      const sy = Math.max(-0.07, Math.min(0.07, st.swayY)) * (1 - aim * 0.6);
      const sx = Math.max(-0.05, Math.min(0.05, st.swayX)) * (1 - aim * 0.6);
      st.swayY *= Math.exp(-dt * 8); st.swayX *= Math.exp(-dt * 8);
      st.swayPX *= Math.exp(-dt * 6); st.swayPY *= Math.exp(-dt * 6);

      // springs
      [st.kz, st.kzv] = spring(st.kz, st.kzv, 190, 19, dt);
      [st.kr, st.krv] = spring(st.kr, st.krv, 170, 16, dt);
      [st.krz, st.krzv] = spring(st.krz, st.krzv, 170, 16, dt);

      // bob
      const bobK = (1 - aim * (1 - cfg.bobAds)) * s.bobAmt;
      const bobX = Math.cos(s.bobT) * 0.012 * bobK;
      const bobY = Math.abs(Math.sin(s.bobT)) * -0.014 * bobK;
      const breathe = Math.sin(st.t * 1.7) * 0.0025;
      const air = s.onGround ? 0 : Math.max(-0.04, Math.min(0.04, -s.vy * 0.005));

      // base pose: hip -> ads
      const hx = cfg.hip[0] * xMul;
      let x = hx + (cfg.ads[0] - hx) * aim;
      let y = cfg.hip[1] + (cfg.ads[1] - cfg.hip[1]) * aim;
      let z = cfg.hip[2] + (cfg.ads[2] - cfg.hip[2]) * aim;
      let rx = 0, ry = cfg.ry * (1 - aim), rz = 0;

      // sprint pose
      const sp = s.sprintT;
      x += -0.07 * sp; y += -0.05 * sp; z += 0.02 * sp;
      rx += -0.32 * sp; ry += 0.62 * sp; rz += 0.22 * sp;
      const sprintBob = sp * Math.sin(s.bobT * 2) * 0.012;
      y += sprintBob;

      // switching: lower the weapon
      const L = s.lower;
      y += -0.32 * L; rx += -0.75 * L; z += 0.05 * L;

      x += bobX + st.swayPX * 0.4 + A.px;
      y += bobY + breathe + st.swayPY * 0.3 - s.landKick * 0.8 + air + A.py + sprintBob * 0.0;
      z += -st.kz + A.pz;
      rx += sx + st.kr + A.rx + air * 2;
      ry += sy + A.ry;
      rz += st.krz + A.rz + st.swayY * 0.4;
      rig.position.set(x, y, z);
      rig.rotation.set(rx, ry, rz);

      // moving parts
      if (cur.mag) { cur.mag.position.set(A.magX, A.magY, 0); cur.mag.visible = A.magVis && (cur !== models.pistol || s.reloadP >= 0); cur.mag.rotation.x = A.magY * 0.5; }
      if (cur.warhead) cur.warhead.visible = s.loaded !== false;
      if (cur.charge) cur.charge.position.z = cur.charge.userData.rest.z + A.chargeZ;
      const pAds = cur === models.pistol ? aim : 0;      // keep the hands out of the sight picture
      if (cur.handL) {
        const r = cur.handL.userData.rest;
        cur.handL.position.set(r.x + A.lhx, r.y + A.lhy - 0.05 * pAds, r.z + A.lhz);
      }
      if (cur.handR) { const r = cur.handR.userData.rest; cur.handR.position.set(r.x, r.y - 0.04 * pAds, r.z); }
      if (cur.slide) {
        const k = cur.slide.userData.kick || 0;
        cur.slide.userData.kick = Math.max(0, k - dt * 14);
        cur.slide.position.z = A.slideZ + k * 0.032;
      }
      if (cur.bolt) {
        // after a shot the bolt is cycled (bolt-action feel)
        let c = cur.bolt.userData.cycle || 0;
        if (c > 0) c += dt / 0.9;
        if (c >= 1) c = 0;
        cur.bolt.userData.cycle = c;
        const cyc = c > 0 ? Math.sin(Math.min(1, Math.max(0, (c - 0.15) / 0.7)) * Math.PI) : 0;
        const rot = Math.min(1, cyc * 2.2);
        cur.bolt.position.z = cur.bolt.userData.rest.z + cyc * 0.075 + A.boltZ;
        cur.bolt.rotation.z = -1.2 * rot + A.boltRot;
      }

      // grenade throw
      const tp = s.throwP;
      if (tp >= 0 && !st.hidden) {
        throwRig.visible = true;
        const up = sstep(0, 0.22, tp), back = sstep(0.22, 0.44, tp), fwd = sstep(0.44, 0.58, tp), away = sstep(0.62, 0.9, tp);
        const gx = (0.17 - 0.03 * back + 0.04 * fwd) * xMul, gy = -0.46 + 0.26 * up + 0.08 * back - 0.14 * fwd - 0.25 * away;
        const gz = -0.58 + 0.14 * back - 0.45 * fwd;
        throwRig.position.set(gx, gy, gz);
        throwRig.rotation.set(-0.3 * back + 0.9 * fwd, -0.2, 0.15 - 0.35 * back);
        handGrenade.visible = tp < 0.5;
        // weapon goes out of the way
        const lowW = sstep(0, 0.18, tp) * (1 - sstep(0.7, 1, tp));
        rig.position.y += -0.38 * lowW; rig.position.x += 0.06 * lowW; rig.rotation.x += -0.6 * lowW;
      } else {
        throwRig.visible = false;
      }

      // knife slash: wind up low right, sweep across to the left, recover
      const mp = s.meleeP;
      if (mp >= 0 && !st.hidden) {
        knifeRig.visible = true;
        const wind = sstep(0, 0.28, mp), slash = sstep(0.28, 0.58, mp), back = sstep(0.62, 1, mp);
        const gx = ((0.26 - 0.5 * slash) * (1 - back) + 0.3 * back) * xMul;
        const gy = -0.42 + 0.14 * wind - 0.06 * slash - 0.3 * back;
        const gz = -0.5 - 0.1 * slash + 0.05 * wind;
        knifeRig.position.set(gx, gy, gz);
        knifeRig.rotation.set(-1.15 + 0.2 * slash, -0.5 * wind + 1.5 * slash - 1.0 * back, -0.3 * wind + 0.5 * slash);
        const lowM = sstep(0, 0.2, mp) * (1 - sstep(0.75, 1, mp));
        rig.position.y += -0.4 * lowM; rig.position.x += 0.08 * lowM; rig.rotation.x += -0.6 * lowM;
      } else {
        knifeRig.visible = false;
      }

      // muzzle flash
      if (st.flashT > 0) {
        st.flashT -= dt;
        if (st.flashT <= 0) flash.visible = false;
      }
      return st.flashT > 0;
    },
    get flashOn() { return st.flashT > 0; },
  };
}
