// First-person viewmodel, per-frame helpers (called from update in viewmodel.js): moving weapon parts
// (magazine, charging handle, hands, slide, bolt), grenade-throw arm and knife slash.
import { sstep } from './reloadanim.js';

/** Magazine / charge / hands / slide / bolt of the current model `cur` from the animation state A. */
export function animateParts(cur, models, A, s, aim, dt, G) {
  if (cur.mag) { cur.mag.position.set(A.magX, A.magY, A.magZ); cur.mag.visible = A.magVis && (!(cur === models.pistol || cur.pistolLike) || s.reloadP >= 0); cur.mag.rotation.set(A.magRx, 0, A.magRz); }
  if (cur.rear) cur.rear.visible = aim < 0.8;   // stock: hidden while aiming, the camera would cut it open
  if (cur.magRear && aim >= 0.8 && s.reloadP < 0) cur.mag.visible = false;   // bullpup: the magazine sits in the hidden rear part
  if (cur.warhead) cur.warhead.visible = s.loaded !== false;
  if (cur.charge) cur.charge.position.z = cur.charge.userData.rest.z + A.chargeZ;
  const pAds = cur === models.pistol || cur.pistolLike ? aim : 0;      // keep the hands out of the sight picture
  if (cur.handL) {
    const r = cur.handL.userData.rest;
    cur.handL.position.set(r.x + A.lhx + G.L[0], r.y + A.lhy - 0.05 * pAds + G.L[1], r.z + A.lhz + G.L[2]);
  }
  if (cur.handR) { const r = cur.handR.userData.rest; cur.handR.position.set(r.x + G.R[0], r.y - 0.04 * pAds + G.R[1], r.z + G.R[2]); }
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
}

/** Grenade throw and knife slash rigs. V: { st, rig, throwRig, handGrenade, knifeRig }. */
export function animateHands(V, s, xMul) {
  const { st, rig, throwRig, handGrenade, knifeRig } = V;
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

  // knife: alternating forehand / backhand slash with wrist roll and a short thrust at the peak
  const mp = s.meleeP;
  if (mp >= 0 && st.prevMelee < 0) st.meleeAlt = -st.meleeAlt;
  st.prevMelee = mp;
  if (mp >= 0 && !st.hidden) {
    const d = st.meleeAlt;
    knifeRig.visible = true;
    const wind = sstep(0, 0.28, mp), slash = sstep(0.28, 0.58, mp), back = sstep(0.62, 1, mp);
    const arc = Math.sin(Math.PI * slash), peak = (1 - back) * arc;
    const x0 = d > 0 ? 0.28 : -0.1, x1 = d > 0 ? -0.24 : 0.3;
    const gx = ((x0 + (x1 - x0) * slash + (d > 0 ? 0.04 : -0.04) * (1 - wind)) * (1 - back) + 0.3 * back) * xMul;
    const gy = -0.44 + 0.2 * wind - 0.1 * slash + 0.05 * arc - 0.3 * back;
    const gz = -0.5 + 0.06 * wind - 0.08 * slash - 0.16 * peak;
    knifeRig.position.set(gx, gy, gz);
    knifeRig.rotation.set(-1.15 + 0.25 * slash - 0.15 * wind,
      d * (-0.5 * wind + 1.5 * slash - 1.0 * back),
      d * (-0.35 * wind + 0.9 * slash - 0.5 * back) + (d > 0 ? 0 : 0.4 * slash));
    const lowM = sstep(0, 0.2, mp) * (1 - sstep(0.75, 1, mp));
    rig.position.y += -0.4 * lowM; rig.position.x += 0.08 * lowM; rig.rotation.x += -0.6 * lowM;
  } else {
    knifeRig.visible = false;
  }
}
