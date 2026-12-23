// Procedural locomotion + torso + head animation for BotBody (transform maths only: no meshes, no materials).
import { DIM } from './body-geo.js';
import { extraStep } from './body-extra.js';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
const wrap = (d) => Math.atan2(Math.sin(d), Math.cos(d));
const sstep = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export { sstep };

/** Smoothed locomotion parameters, so speed / direction / stance changes blend instead of snapping. */
export function gaitStep(b, dt, bot) {
  const vx = bot.velocity.x, vz = bot.velocity.z;
  const hsp = Math.hypot(vx, vz);
  const sy = Math.sin(bot.yaw), cy = Math.cos(bot.yaw);
  if (hsp > 0.3) {
    const k = -Math.expm1(-dt * 10);
    b.fwdS += ((-vx * sy - vz * cy) / hsp - b.fwdS) * k;
    b.sideS += ((vx * cy - vz * sy) / hsp - b.sideS) * k;
  }
  b.spd += (hsp - b.spd) * -Math.expm1(-dt * (hsp < b.spd ? 13 : 10));
  b.sprintW += ((bot.sprinting ? sstep((hsp - 1.6) / 2.2) : 0) - b.sprintW) * -Math.expm1(-dt * 7);
  b.airW += ((bot.onGround ? 0 : 1) - b.airW) * -Math.expm1(-dt * (bot.onGround ? 14 : 22));
  // landing dip: remember the fall speed while airborne, kick a decaying dip on touchdown
  if (!bot.onGround) b.fallVy = bot.velocity.y;
  else if (b.wasAir) b.landTgt = Math.min(1, Math.max(b.landTgt, -b.fallVy / 9));
  b.wasAir = !bot.onGround;
  b.landTgt *= Math.exp(-dt * 6);                                                   // slower release: a soft settle
  b.landDip += (b.landTgt - b.landDip) * -Math.expm1(-dt * 29);                      // eased onset instead of a pop
  b.phase += dt * (1 - 0.84 * b.airW) * b.spd * (1.46 - 0.34 * b.sprintW + .28*b.crouch);
  extraStep(b, dt, bot);
  return clamp(b.spd / 2, 0, 1);                             // 0 idle .. 1 moving
}

/** Legs. Returns the hip height that keeps the feet on the ground. */
export function poseLegs(b, bot, c, moving) {
  const sp = b.sprintW, air = b.airW;
  const amp = clamp(b.spd * 0.105, 0, 0.5) + 0.22 * sp;
  const gait=sstep(moving);
  const k = amp * (1 - 0.53 * c) * gait * (1-.7*air);
  const ascent=clamp(bot.velocity.y/5,-1,1);
  const landing=b.landDip*(1-air);
  const aimStance = b.aim * (1 - moving) * (1 - c * 0.5);
  const stand = (1 - moving) * (1 - c) * (1 - air);   // standing: feet apart, one leg a little in front, toes out
  let drop = 0;
  for (let i = 0; i < 2; i++) {
    const ph = b.phase + i * Math.PI;
    const s = Math.sin(ph), lift = sstep(Math.max(0,-Math.cos(ph+0.38)));
    const sgn = i === 0 ? -1 : 1;
    let ax = (s + Math.sin(2*ph)*0.08) * k * b.fwdS + landing*0.16 + c * 1.25 + (i === 0 ? 0.3 : -0.06) * aimStance - sgn * 0.07 * stand;
    let ay = -(lift * k * (1.5 + 0.6 * sp) * Math.max(Math.abs(b.fwdS), 0.3)) - c * 2.0 - 0.04 - (i === 0 ? 0.34 : 0.22) * aimStance - b.landDip * 0.35;
    const az = sgn * 0.04 + s * k * 0.7 * b.sideS + b.leanV * 0.1 + sgn * aimStance * 0.03 + sgn * 0.085 * stand;
    ax = lerp(ax, .25 + .22*sgn + .21*ascent + c*.46, air);
    ay = lerp(ay, -.76-.2*sgn-.22*ascent, air);
    b.thigh[i].rotation.set(ax, 0, az);
    b.shin[i].rotation.set(ay, 0, 0);
    // Keep the planted sole level. Flex the toe only during swing and flight.
    const toe=lerp(lift*(.18*s-.17-.09*sp)*gait*(1-.55*c),-.29,air);
    b.ankle[i].rotation.set(clamp(toe-ax-ay,-.82,1.05),-sgn*.18*stand+sgn*.065*(1-stand),-az*(.65+.35*stand));
    const dz = DIM.thigh*Math.cos(ax)+DIM.shin*Math.cos(ax+ay)+.076;
    if (dz > drop) drop = dz;
  }
  return drop;
}

/** Pelvis bob / sway / twist, spine, lean (realism) and flinch. */
export function poseTorso(b, dt, bot, c, moving, drop) {
  const sp = b.sprintW, a = b.aim, fs = b.flinchS;
  const sinP = Math.sin(b.phase);
  const bob = (0.5-0.5*Math.cos(b.phase*2-0.36)) * (0.023+0.023*sp) * sstep(moving) * (1-c) * (1-b.airW);
  const idle = Math.sin(b.t * 0.6 + bot.id) * 0.008 * (1 - moving);
  // visible lean (realism): leanOffset is the eye shift to the side, +x of the bot = its right
  const rx = Math.cos(bot.yaw), rz = -Math.sin(bot.yaw);
  const lt = clamp((bot.leanOffset.x * rx + bot.leanOffset.z * rz) / 0.4, -1, 1);
  b.leanV += (lt - b.leanV) * -Math.expm1(-dt*10);
  // Smooth yaw across the +/- pi wrap. Bank only on planted turns.
  const delta = bot.yaw - (b.lastGaitYaw ?? bot.yaw);
  b.lastGaitYaw = bot.yaw;
  const turn = clamp(Math.atan2(Math.sin(delta),Math.cos(delta))/Math.max(.001,dt),-3,3);
  const targetBank = turn*.042*moving*(1-b.airW)*(1-c)*(.5+.5*sp);
  b.bank = lerp(b.bank ?? 0,targetBank,-Math.expm1(-dt*9));
  const l = b.leanV;
  const follow=Math.sin(b.phase*2-.45)*moving*(1-b.airW);
  const balance=b.sideS*moving*(1-b.airW)*(1-c*.5);
  b.hips.position.set(.026*balance+l * 0.08 + idle + .022*sinP*moving*(1-b.airW)*(1-c*.6), drop + bob - .009*follow*(.4+sp) - b.landDip * 0.1 - fs * 0.06 - b.revW * 0.12, 0);
  b.hips.rotation.set(0, -sinP * 0.09 * moving * (1 - a) - 0.12 * a, -l * 0.1 - .043*balance + sinP * 0.04 * moving);

  const lean = b.lean += ((sp * 0.22 + c * 0.28 + 0.09 * a * (1 - c) + .095*b.landDip) - b.lean) * -Math.expm1(-dt*7);
  const breathe = Math.sin(b.breathPh + bot.id) * b.breathAmp;
  const side = b.sideS * moving;
  b.spine.rotation.set(
    clamp(bot.pitch, -1.2, 1.2) * 0.6 - lean + b.recoil * 0.04 + breathe + .019*follow*(1-a) + fs * .32 * b.flinchFB + b.landDip * 0.2 - b.revW * 0.55,
    Math.sin(b.phase-0.31) * (0.085+0.04*sp) * moving * b.fwdS + 0.1 * (1 - a) - 0.2 * a + b.flinchSide * fs * 0.2,
    -l * 0.3 + b.flinchSide * fs * 0.38 - side * 0.05 + b.bank,
  );
}

/** Head: leads the body toward what it looks at; glances around when idle; follows reload / hit / lean. */
export function poseHead(b, dt, bot) {
  let ty = 0, tp = 0;
  if (bot.hasLook) {
    const dx = bot.lookX - bot.position.x, dz = bot.lookZ - bot.position.z;
    if (dx * dx + dz * dz > 0.01) ty = wrap(Math.atan2(-dx, -dz) - bot.yaw);
    tp = bot.pitch * 0.4;
  } else if (b.spd < 1.5) {
    ty = Math.sin(b.t * 0.55 + bot.id * 1.7) * 0.5 + Math.sin(b.t * 1.3 + bot.id) * 0.12;      // idle scanning
  }
  tp += b.sprintW * 0.2 + (b.crouch > 0.5 ? 0.12 : 0) + 0.07 * b.aim;                                         // keep eyes on the horizon when leaning forward
  const rl = bot.reloadFrac;
  if (rl > 0) tp -= 0.3 * Math.sin(Math.min(1, rl) * Math.PI);                                // glance at the magazine well
  tp += b.flinchS * 0.45 * b.flinchFB;                                                         // head snaps back from a frontal hit
  const ts = b.spine.rotation.y + b.hips.rotation.y;
  ty = clamp(ty - ts, -1.25, 1.25);
  const k = Math.min(1, dt * 12);
  b.headYaw += (ty - b.headYaw) * k;
  b.headPitch += (clamp(tp, -0.6, 0.6) + 0.95 * b.proneW - b.headPitch) * k;
  b.headRoll += ((-0.16 * b.aim + b.leanV * 0.18 + b.flinchSide * b.flinchS * 0.25) - b.headRoll) * k;
  b.look[0] = b.headYaw; b.look[1] = b.headPitch; b.look[2] = b.headRoll;
}

/** Fall without ragdoll (far away / Low): the knees give way, the body tips over ever faster, hits the ground and settles. Returns how far the arms fly out (0..1). */
export function poseDeath(b) {
  const t = b.deathT, side = b.deathTwist, dir = b.deathDir;
  const q = clamp((t - 0.1) / 0.55, 0, 1), e = q * q * (1.6 - 0.6 * q);                       // tipping over speeds up like a real fall
  const after = t - 0.65, thud = after > 0 && after < 0.3 ? Math.sin(after / 0.3 * Math.PI) * 0.06 : 0;
  const buckle = sstep(t / 0.22) * (1 - sstep((t - 0.25) / 0.4)), fly = Math.sin(clamp(t / 0.75, 0, 1) * Math.PI);
  b.tilt.rotation.z = side * 0.42 * Math.sin(e * Math.PI);
  b.tilt.rotation.x = dir * ((Math.PI / 2 - 0.12) * e - thud);
  b.tilt.position.y = 0.1 * e - 0.085 * Math.sin(e * Math.PI) - 0.1 * buckle;
  b.tilt.position.z = dir * -0.15 * e;
  for (let i = 0; i < 2; i++) {
    const lead = i ? 1 : 0.55;
    b.thigh[i].rotation.set(0.7 * e * (i ? 1 : 0.4) + 0.85 * buckle * lead, 0, (i ? 0.2 : -0.2) * e);
    b.shin[i].rotation.set(-0.9 * e - 1.45 * buckle * lead, 0, 0);
    b.ankle[i].rotation.set(-0.18 * e + 0.5 * buckle * lead, 0, 0);
  }
  b.hips.position.x = 0; b.hips.rotation.set(0, side * 0.5 * fly, 0);
  b.spine.rotation.set(0.1 * e + (dir > 0 ? 0.3 : -0.42) * fly, side * 0.35 * fly, side * 0.3 * e);
  b.weaponPivot.position.set(0.14, 0.1, -0.1); b.weaponPivot.rotation.set(-0.5 - 0.5 * fly, 0, 0.3 + 0.4 * fly);
  return fly;
}

/** Hit reaction envelope: fast attack, slower recovery. */
export function flinchStep(b, dt) {
  b.flinch = Math.max(0, b.flinch - dt * 3.2);
  b.flinchS += (b.flinch - b.flinchS) * Math.min(1, dt * 24);
}
