// First-person viewmodel: models parented to the camera, with sway, bob, sprint / aim / switch /
// reload / throw poses, recoil springs and a muzzle flash. The whole rig is scaled to 0.25 and
// moved 4x closer to the camera (looks identical, but can never poke into walls).
import * as THREE from 'three';
import { makeMaterials } from './materials.js';
import { makeEnvMap, flashTexture, flashSideTexture } from './textures.js';
import { flashVariants } from './flash-variants.js';
import { buildRifle, buildSniper, buildPistol, buildGrenade } from './models.js';
import { rightGripHand } from './hands.js';
import { buildKnifeRig } from './models-knife.js';
import { buildSmg, buildCarbine } from './guns-class.js';
import { buildRpg } from './guns-launch.js';
import { newAnim, reset, rifleReload, sniperReload, pistolReload, rpgReload, inspectAnim } from './reloadanim.js';
import { animateParts, animateHands } from './viewmodel-parts.js';
import { motion, newMotion, LAND } from './viewmodel-motion.js';
import { buildArsenal, ARSENAL_SET, arsenalReload, arsenalInspect } from './viewmodel-arsenal.js';
import { createAttachView } from './attachments-view.js';
import { createCamo } from './viewmodel-camo.js';

const S = 0.25;
const TAN_BASE = Math.tan((75 * Math.PI) / 360);

// per-weapon poses (camera space, virtual metres) and recoil kick strength
const SET = {
  rifle:  { hip: [0.26, -0.3, -0.76], ads: [0, -0.1, -0.5], ry: 0.07, kz: 0.45, kr: 1.0, bobAds: 0.25 },
  sniper: { hip: [0.26, -0.315, -0.78], ads: [0, -0.095, -0.5], ry: 0.06, kz: 1.4, kr: 2.6, bobAds: 0.15 },
  rpg:    { hip: [0.24, -0.24, -0.7], ads: [0, -0.142, -0.52], ry: 0.05, kz: 1.6, kr: 2.2, bobAds: 0.2 },
  pistol: { hip: [0.17, -0.19, -0.6], ads: [0, -0.056, -0.5], ry: 0.05, kz: 0.7, kr: 1.7, bobAds: 0.3 },
  // class weapons (own models in guns-class.js, viewmodel-arsenal.js)
  smg:     { hip: [0.25, -0.29, -0.7], ads: [0, -0.1, -0.5], ry: 0.07, kz: 0.3, kr: 0.8, bobAds: 0.25 },
  carbine: { hip: [0.26, -0.3, -0.74], ads: [0, -0.1, -0.5], ry: 0.07, kz: 0.4, kr: 0.95, bobAds: 0.25 },
  ...ARSENAL_SET,   // viewmodel-arsenal.js
};

/** att = weapon attachments (attachments.js): shown on the model, muzzle flash follows a suppressor / brake. */
export function createViewmodel(ctx, att) {
  const env = makeEnvMap(ctx.renderer);
  const richGfx = ctx.quality?.key !== 'low';   // Mittel+: worn-metal shader, flash variants
  const M = makeMaterials(env, richGfx);
  const matList = Object.values(M).filter((m) => m.isMeshStandardMaterial);
  for (const m of matList) m.userData.base = { c: m.color.clone(), e: m.envMapIntensity };

  const scaleGroup = new THREE.Group();
  scaleGroup.scale.setScalar(S);
  ctx.camera.add(scaleGroup);

  const models = { rifle: buildRifle(M), sniper: buildSniper(M), pistol: buildPistol(M), rpg: buildRpg(M), smg: buildSmg(M), carbine: buildCarbine(M), ...buildArsenal(M) };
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
  let motionScale = 1;
  const st = {
    id: 'rifle', hidden: false, flashT: 0, t: 0,
    stride: 0, swayX: 0, swayY: 0, swayPX: 0, swayPY: 0,
    kz: 0, kzv: 0, kr: 0, krv: 0, krz: 0, krzv: 0,
    sprint: 0, fov: 75, shade: 1,
    ld: 0, ldv: 0, prevLand: 0, meleeAlt: 1, prevMelee: -1, insp: 0, inspP: 0, strafe: 0, drawT: 0, ...newMotion(),
  };
  const attachView = createAttachView(M);
  const camo = createCamo(M);
  let cur = models.rifle;
  const hands = { st, rig, throwRig, handGrenade, knifeRig };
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
    applyAttach();
    camo.apply(id, st.shade);
  }
  /** Redraw the attachments of the current weapon (weapon change or new choice). */
  function applyAttach() {
    flash.position.z = -attachView.apply(cur, st.id, att ? att.choice(st.id) : null, -SET[st.id].ads[1]);
    st.flashMul = att ? att.stats(st.id).flashMul || 1 : 1;
    st.attV = att ? att.version : 0;
  }
  setWeapon('rifle');

  const spring = (x,v,k,c,dt) => {
    const t=Math.min(dt,0.12), n=Math.max(1,Math.ceil(t*120)), h=t/n;
    for(let i=0;i<n;i++){v+=(-x*k-v*c)*h;x+=v*h;}
    return [x,v];
  };

  return {
    models, materials: M, SET, env, muzzleObject: () => flashHome,
    setWeapon,
    get id() { return st.id; },
    get hidden() { return !!st.hidden; },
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
      if (richGfx) {   // Mittel+: another star shape and a differently long side cone each shot
        const fv = flashVariants();
        flashMat.map = fv[(Math.random() * fv.length) | 0];
        side1.scale.x = side2.scale.x = 0.75 + Math.random() * 0.8;
      }
      const k = c.fk != null ? c.fk : st.id === 'rpg' ? 2.2 : st.id === 'sniper' ? 1.5 : st.id === 'pistol' ? 0.75 : st.id === 'smg' ? 0.8 : 1;
      flash.scale.setScalar(k * (st.flashMul || 1) * (0.75 + Math.random() * 0.5));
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
     *      onGround, vy, landKick, aspect, fov, dead, reloadEmpty, inspectP (-1 none), strafe (-1..1), swPhase }
     */
    update(dt, s) {
      st.t += dt;
      motionScale = document.documentElement.classList.contains('steady-view') ? 0.28 : 1;   // Option „Ruhigere Egoansicht“
      if (att && att.version !== st.attV) applyAttach();
      camo.apply(st.id, st.shade);
      const cfg = SET[st.id];
      const aim = s.aimT * s.aimT * (3 - 2 * s.aimT);
      reset(A);
      if (s.reloadP >= 0) {
        (arsenalReload(st.id) || (st.id === 'sniper' ? sniperReload : st.id === 'rpg' ? rpgReload : st.id === 'pistol' ? pistolReload : rifleReload))(A, s.reloadP, s.reloadEmpty !== false);
      } else if (s.inspectP >= 0 || st.insp > 0.001) {
        // inspect: weight eases in/out so cancelling (fire, aim, sprint ...) never pops
        if (s.inspectP >= 0) st.inspP = s.inspectP;
        st.insp += ((s.inspectP >= 0 ? 1 : 0) - st.insp) * Math.min(1, dt * 12);
        const kind = SET[st.id].fk != null ? arsenalInspect(st.id) : st.id === 'pistol' ? 'pistol' : st.id === 'sniper' ? 'sniper' : st.id === 'rpg' ? 'rpg' : 'rifle';
        inspectAnim(A, st.inspP, kind);
        const w = st.insp;
        for (const k of ['px', 'py', 'pz', 'rx', 'ry', 'rz', 'lhx', 'lhy', 'lhz', 'chargeZ', 'boltZ', 'boltRot', 'slideZ']) A[k] *= w;
      }
      // camera fov compensation + aspect adaption
      scaleGroup.scale.setScalar(S * Math.tan((s.fov * Math.PI) / 360) / TAN_BASE);
      const xMul = Math.min(1, s.aspect / 1.65);

      // sway from look input (weapon lags behind view)
      const mass=st.id==='pistol'?0.68:st.id==='smg'?.82:st.id==='rpg'||st.id==='sniper'?1.32:1;
      const turnLag = -Math.expm1(-dt * 11/mass);
      st.swayY += (s.lookX * 0.55 - st.swayY) * turnLag;
      st.swayX += (-s.lookY * 0.55 - st.swayX) * turnLag;
      const lag = -Math.expm1(-dt * 8);
      st.swayPX += (-s.lookX * 0.5 - st.swayPX) * lag;
      st.swayPY += (s.lookY * 0.5 - st.swayPY) * lag;
      const sy = Math.max(-0.07, Math.min(0.07, st.swayY)) * (1 - aim * 0.6) * motionScale;
      const sx = Math.max(-0.05, Math.min(0.05, st.swayX)) * (1 - aim * 0.6) * motionScale;
      st.swayY *= Math.exp(-dt * 8); st.swayX *= Math.exp(-dt * 8);
      st.swayPX *= Math.exp(-dt * 6); st.swayPY *= Math.exp(-dt * 6);

      // springs
      [st.kz, st.kzv] = spring(st.kz, st.kzv, 190, 19, dt);
      [st.kr, st.krv] = spring(st.kr, st.krv, 170, 16, dt);
      [st.krz, st.krzv] = spring(st.krz, st.krzv, 170, 16, dt);

      // bob
      // Ease into the stride and settle more slowly on stopping.
      st.stride += (s.bobAmt - st.stride) * -Math.expm1(-dt * (s.bobAmt > st.stride ? 16 : 10));
      const bobK = (1 - aim * (1 - cfg.bobAds)) * st.stride * motionScale;
      const bobX = Math.cos(s.bobT-.12*mass) * 0.012 * bobK;
      const settle=s.reloadP>.73&&s.reloadP<1?Math.sin((s.reloadP-.73)*Math.PI/.27)**2*motionScale*(1-aim):0;
      const bobY = (1 - Math.cos(2 * s.bobT - 0.28)) * -0.007 * bobK;
      const bobRz = Math.cos(s.bobT) * 0.014 * bobK, bobRy = Math.sin(s.bobT) * 0.009 * bobK, bobRx = Math.sin(s.bobT * 2) * 0.007 * bobK;
      // strafe lean: the weapon rolls against the movement direction
      st.strafe += ((s.strafe || 0) - st.strafe) * -Math.expm1(-dt * 8);
      // landing dip: spring kicked by the landing impulse
      if (s.landKick > st.prevLand + 0.004) st.ldv -= s.landKick * LAND.impulse * motionScale;
      st.prevLand = s.landKick;
      [st.ld, st.ldv] = spring(st.ld, st.ldv, LAND.k, LAND.c, dt);
      const M = motion(st, s, dt), breathe = M.breath;
      st.breathAmp = M.breathAmp;
      const targetAir=s.onGround ? 0 : Math.max(-0.04, Math.min(0.04,-s.vy*0.005));
      st.air=(st.air||0)+(targetAir-(st.air||0))*-Math.expm1(-dt*17);
      const air=st.air*motionScale;

      // base pose: hip -> ads
      const hx = cfg.hip[0] * xMul;
      let x = hx + (cfg.ads[0] - hx) * aim;
      let y = cfg.hip[1] + (cfg.ads[1] - attachView.lift - cfg.hip[1]) * aim;
      let z = cfg.hip[2] + (cfg.ads[2] - cfg.hip[2]) * aim;
      let rx = 0, ry = cfg.ry * (1 - aim), rz = 0;

      // sprint pose
      const sp = s.sprintT * (1-aim);
      x += -0.07 * sp; y += -0.05 * sp; z += 0.02 * sp;
      rx += -0.32 * sp; ry += 0.62 * sp; rz += 0.22 * sp;
      const sprintBob = sp * Math.sin(s.bobT * 2) * 0.014 * s.bobAmt * motionScale;
      y += sprintBob;
      x += sp * Math.sin(s.bobT) * 0.016 * s.bobAmt * motionScale;                 // side-to-side swing in rhythm with the steps
      ry += sp * Math.sin(s.bobT) * 0.07 * s.bobAmt * motionScale;
      rz += sp * Math.cos(s.bobT * 2) * 0.03 * s.bobAmt * motionScale;
      rx += sp * Math.sin(s.bobT * 2 + 1) * 0.03 * s.bobAmt * motionScale;

      // switching: lower the weapon
      const L = s.lower*s.lower*(3-2*s.lower);
      if (s.swPhase === 2) {       // draw: comes up from low right, rolls level, small overshoot at the end
        const o = Math.sin(Math.PI * L) * 0.03;
        y += -0.36 * L + o; rx += -0.9 * L - o * 3; z += 0.06 * L; x += 0.1 * L; rz += 0.55 * L; ry += -0.3 * L;
      } else {                     // holster: tips down and away fast
        y += -0.34 * L; rx += -0.8 * L; z += 0.05 * L; x += 0.08 * L; rz += 0.35 * L; ry += 0.2 * L;
      }

      x += bobX + Math.max(-0.032, Math.min(0.032, st.swayPX * 0.4)) * (1 - 0.72 * aim) * motionScale + A.px - st.strafe * 0.012 * (1 - aim * 0.7);
      y += bobY + breathe + Math.max(-0.024, Math.min(0.024, st.swayPY * 0.3)) * (1 - 0.72 * aim) * motionScale + st.ld + air + A.py + M.rigY;
      z += -st.kz + A.pz + .018*mass*settle;
      rx -= .021*settle;
      rz += .024*settle;
      rx += sx + st.kr + A.rx + air * 2 + bobRx + st.ld * -1.6 + M.rigRx + M.breath * 6;
      ry += sy + A.ry + bobRy;
      rz += st.krz + A.rz + st.swayY * 0.4 * motionScale + bobRz - st.strafe * 0.04 * (1 - aim * 0.7);
      rig.position.set(x, y, z);
      rig.rotation.set(rx, ry, rz);

      animateParts(cur, models, A, s, aim, dt, M);   // moving parts (viewmodel-parts.js)
      animateHands(hands, s, xMul);              // grenade throw + knife slash

      // muzzle flash
      if (st.flashT > 0) {
        st.flashT -= dt;
        if (st.flashT <= 0) flash.visible = false;
      }
      return st.flashT > 0;
    },
    get flashOn() { return st.flashT > 0; },
    get breathAmp() { return st.breathAmp; },
    get landDip() { return st.ld; },
  };
}
