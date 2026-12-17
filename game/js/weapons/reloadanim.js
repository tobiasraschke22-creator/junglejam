// Procedural reload / action animations. Each function fills `A` for progress p in 0..1.
// Mag-fed weapons take `empty`: an empty reload drops the old magazine and pulls the charging handle / racks
// the slide; a tactical reload (round still chambered) keeps the old mag in the hand and skips the charge.
export function newAnim() {
  return {
    px: 0, py: 0, pz: 0, rx: 0, ry: 0, rz: 0,   // whole-weapon offset / rotation
    magX: 0, magY: 0, magZ: 0, magRx: 0, magRz: 0, magVis: true,
    lhx: 0, lhy: 0, lhz: 0,                     // left hand offset
    chargeZ: 0, boltZ: 0, boltRot: 0, slideZ: 0,
  };
}

export function reset(A) {
  A.px = A.py = A.pz = A.rx = A.ry = A.rz = 0;
  A.magX = A.magY = A.magZ = A.magRx = A.magRz = 0; A.magVis = true;
  A.lhx = A.lhy = A.lhz = 0;
  A.chargeZ = A.boltZ = A.boltRot = A.slideZ = 0;
}

export const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const pulse = (a, b, c, d, x) => sstep(a, b, x) * (1 - sstep(c, d, x));

// phase marks (fractions of the reload): pull = old mag slides out, fresh = new mag shows up in the other hand,
// seat = new mag fully in, rel = hand lets go, ch = charging handle / rack, tilt = weapon canted back to normal
const T_EMPTY = { pullA: 0.12, pullB: 0.24, fresh: 0.4, seat: 0.57, bump: 0.63, relA: 0.62, relB: 0.76, chA: 0.76, chB: 0.9, tilt: 0.9 };
const T_TACT = { pullA: 0.1, pullB: 0.22, fresh: 0.36, seat: 0.58, bump: 0.64, relA: 0.62, relB: 0.82, chA: 2, chB: 3, tilt: 0.84 };

/**
 * Shared magazine cycle. K = { hz, hy } is the left-hand grip pose at the magwell, `out` how far the mag slides
 * out, `pouch` the fetch distance. Returns nothing; fills A.mag*, A.lh*.
 */
function magCycle(A, p, empty, K) {
  const T = empty ? T_EMPTY : T_TACT;
  const rel = sstep(T.relA, T.relB, p);
  const grab = sstep(0.02, T.pullA - 0.02, p) * (1 - rel);
  const pull = sstep(T.pullA, T.pullB, p);
  const ins = sstep(T.fresh, T.seat, p);
  // magazine offset relative to its seat
  let my;
  if (p < T.pullB) my = -K.out * pull;
  else if (p < T.fresh) my = -K.out - (K.pouch - K.out) * sstep(T.pullB, T.fresh, p);
  else my = -K.pouch * (1 - ins);
  const fresh = p >= T.fresh;
  A.magY = my;
  A.magX = 0;
  A.magRx = 0; A.magRz = 0;
  if (!fresh && p >= T.pullB) {
    const t = p - T.pullB;
    if (empty) {               // let go: it falls, tumbles and drifts away
      A.magY = -K.out - 16 * t * t;
      A.magX = 0.35 * t; A.magRx = 7 * t; A.magRz = 4 * t;
      A.magVis = A.magY > -0.75;
    } else {                   // tactical: the old mag goes into the pouch with the hand
      A.magVis = t < 0.05;
    }
  } else if (fresh) {
    A.magRx = 0.32 * (1 - ins);   // rocks in front-first
    A.magVis = true;
  }
  // left hand: holds the mag (old or new), otherwise fetches from the pouch
  const hold = p < T.pullB || fresh;
  const handMag = hold ? A.magY : my;
  const pouchX = -0.1 * (sstep(T.pullB, T.fresh, p) * (1 - ins));
  A.lhz = K.hz * grab;
  A.lhy = K.hy * grab + handMag * (1 - rel);
  A.lhx = pouchX;
  if (!hold && !fresh) { A.lhz = K.hz * grab; A.lhy = K.hy * grab + my; }
  // seating slap
  const slap = pulse(T.seat - 0.03, T.seat, T.seat, T.bump + 0.03, p);
  A.py -= 0.013 * slap; A.rx += 0.05 * slap; A.pz += 0.01 * slap;
  return T;
}

export function rifleReload(A, p, empty = true) {
  const T = empty ? T_EMPTY : T_TACT;
  const tilt = pulse(0, 0.12, T.tilt, 1, p);
  const shift=Math.sin(p*Math.PI*2)*tilt;
  A.rz = (-.38+.052*shift) * tilt; A.rx = 0.16 * tilt; A.ry = -0.1 * tilt;
  A.px = -0.04 * tilt; A.py = 0.025 * tilt-.012*shift; A.pz = 0.03 * tilt;
  magCycle(A, p, empty, { hz: 0.27, hy: -0.11, out: 0.16, pouch: 0.36 });
  if (empty) {
    // support hand reaches over, charging handle is slapped back and released
    const reach = pulse(T.chA - 0.04, T.chA + 0.04, T.chB - 0.05, T.chB, p);
    const pullC = pulse(T.chA + 0.03, T.chA + 0.08, T.chA + 0.08, T.chB - 0.03, p);
    A.lhz += 0.3 * reach; A.lhy += 0.1 * reach; A.lhx += -0.015 * reach;
    A.lhz += 0.06 * pullC;
    A.chargeZ = 0.055 * pullC;
    A.rz += -0.08 * reach; A.ry += 0.05 * reach;
  }
}

export function sniperReload(A, p) {
  const tilt = pulse(0, 0.12, 0.88, 1, p);
  A.rz = (-.3+.045*Math.sin(p*6.28))*tilt; A.rx = 0.12 * tilt;
  A.px = -0.03 * tilt; A.py = 0.03 * tilt;
  // bolt up + back, open
  const opened = sstep(0.08, 0.22, p) * (1 - sstep(0.7, 0.84, p));
  A.boltRot = -1.2 * sstep(0.06, 0.14, p) * (1 - sstep(0.78, 0.84, p));
  A.boltZ = 0.075 * opened;
  // left hand to the receiver and back, feeding rounds
  const toRecv = sstep(0.18, 0.3, p) * (1 - sstep(0.76, 0.9, p));
  A.lhz = 0.3 * toRecv; A.lhy = 0.1 * toRecv; A.lhx = 0.02 * toRecv;
  A.lhy += 0.025 * Math.sin(p * 40) * toRecv;
  A.lhz += 0.02 * Math.sin(p * 40 + 1) * toRecv;
}

export function pistolReload(A, p, empty = true) {
  const T = empty ? { pullA: 0.12, pullB: 0.24, fresh: 0.4, seat: 0.56, relA: 0.6, relB: 0.7, rack: 0.72, tilt: 0.86 }
    : { pullA: 0.1, pullB: 0.2, fresh: 0.34, seat: 0.56, relA: 0.6, relB: 0.76, rack: 2, tilt: 0.84 };
  const tilt = pulse(0, 0.14, T.tilt, 1, p);
  A.rz = (-.42-.065*Math.sin(p*6.28))*tilt; A.rx = 0.28 * tilt;
  A.px = -0.04 * tilt; A.py = 0.03 * tilt; A.pz = 0.04 * tilt;
  const rel = sstep(T.relA, T.relB, p);
  const grab = sstep(0.03, T.pullA - 0.02, p) * (1 - rel);
  const pull = sstep(T.pullA, T.pullB, p);
  const ins = sstep(T.fresh, T.seat, p);
  const fresh = p >= T.fresh;
  let my = p < T.pullB ? -0.12 * pull : p < T.fresh ? -0.12 - 0.14 * sstep(T.pullB, T.fresh, p) : -0.26 * (1 - ins);
  A.magY = my; A.magVis = p > 0.06;
  if (!fresh && p >= T.pullB) {
    const t = p - T.pullB;
    if (empty) { A.magY = -0.12 - 14 * t * t; A.magX = 0.25 * t; A.magRx = 6 * t; A.magRz = 3 * t; A.magVis = A.magY > -0.7; }
    else A.magVis = t < 0.05;
  } else if (fresh) { A.magRx = 0.3 * (1 - ins); A.magVis = true; }
  // left hand: below the grip to take the old mag, fetch, bring the new one up
  A.lhx = 0.03 * grab; A.lhz = 0;
  A.lhy = -0.09 * grab + (p < T.pullB || fresh ? A.magY : my) * (1 - rel) * 0.9;
  A.lhx += 0.06 * sstep(T.pullB, T.fresh, p) * (1 - ins);
  // rack the slide (empty reload only)
  const rack = pulse(T.rack, T.rack + 0.06, T.rack + 0.06, T.rack + 0.16, p);
  A.lhy += 0.09 * rack; A.lhz += -0.02 * rack;
  A.slideZ = 0.045 * rack;
  const slap = pulse(T.seat - 0.03, T.seat, T.seat, T.seat + 0.06, p);
  A.py -= 0.01 * slap; A.rx += 0.06 * slap;
}

export function rpgReload(A, p) {
  const tilt = pulse(0, 0.15, 0.85, 1, p);
  A.rz = -0.2 * tilt; A.rx = -0.3 * tilt; A.py = -0.03 * tilt; A.pz = 0.04 * tilt;
  const fwd = sstep(0.05, 0.25, p) * (1 - sstep(0.7, 0.9, p));
  A.lhz = -0.34 * fwd; A.lhy = 0.03 * fwd;               // left hand slides the new round in at the front
  A.lhz += 0.12 * pulse(0.45, 0.6, 0.6, 0.75, p);
}

/**
 * Inspect: bring the weapon up close, roll it to show both sides, work the action once, put it back.
 * kind: 'rifle' (charging handle), 'pistol' (slide), 'sniper' (bolt), 'rpg' (no action).
 */
export function inspectAnim(A, p, kind) {
  const inn = sstep(0, 0.16, p), out = sstep(0.86, 1, p);
  const k = inn * (1 - out);
  const roll1 = sstep(0.16, 0.4, p) * (1 - sstep(0.4, 0.5, p));         // left side toward the eye
  const roll2 = sstep(0.5, 0.7, p) * (1 - sstep(0.7, 0.84, p));         // underside / right side
  A.px = -0.09 * k; A.py = 0.07 * k; A.pz = 0.1 * k;
  A.ry = (-0.55 * k) + 0.75 * roll1 - 0.2 * roll2;
  A.rz = -0.2 * k - 0.85 * roll1 + 0.7 * roll2;
  A.rx = 0.12 * k + 0.2 * roll2;
  // support hand lets go of the handguard slightly so it does not look glued
  A.lhy = -0.02 * k; A.lhz = 0.05 * roll1;
  const act = pulse(0.5, 0.56, 0.56, 0.66, p);
  if (kind === 'rifle') { A.chargeZ = 0.05 * act; A.lhz += 0.0; }
  else if (kind === 'pistol') A.slideZ = 0.04 * act;
  else if (kind === 'sniper') { A.boltRot = -1.2 * pulse(0.46, 0.5, 0.58, 0.64, p); A.boltZ = 0.075 * pulse(0.5, 0.54, 0.56, 0.62, p); }
}
