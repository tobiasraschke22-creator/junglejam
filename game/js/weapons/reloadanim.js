// Procedural reload / action animations. Each function fills `A` for progress p in 0..1.
export function newAnim() {
  return {
    px: 0, py: 0, pz: 0, rx: 0, ry: 0, rz: 0,   // whole-weapon offset / rotation
    magX: 0, magY: 0, magVis: true,
    lhx: 0, lhy: 0, lhz: 0,                     // left hand offset
    chargeZ: 0, boltZ: 0, boltRot: 0, slideZ: 0,
  };
}

export function reset(A) {
  A.px = A.py = A.pz = A.rx = A.ry = A.rz = 0;
  A.magX = A.magY = 0; A.magVis = true;
  A.lhx = A.lhy = A.lhz = 0;
  A.chargeZ = A.boltZ = A.boltRot = A.slideZ = 0;
}

export const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const pulse = (a, b, c, d, x) => sstep(a, b, x) * (1 - sstep(c, d, x));

export function rifleReload(A, p) {
  const tilt = pulse(0, 0.14, 0.84, 1, p);
  A.rz = -0.38 * tilt; A.rx = 0.16 * tilt; A.ry = -0.1 * tilt;
  A.px = -0.04 * tilt; A.py = 0.025 * tilt; A.pz = 0.03 * tilt;
  // left hand: to the magazine, down with it, away for a new one, back up, back to the handguard
  const toMag = sstep(0.02, 0.13, p) * (1 - sstep(0.66, 0.82, p));
  A.lhz = 0.27 * toMag; A.lhy = -0.11 * toMag; A.lhx = 0.0;
  const drop = sstep(0.13, 0.3, p) * (1 - sstep(0.3, 0.42, p));
  const fetch = sstep(0.3, 0.4, p) * (1 - sstep(0.44, 0.6, p));
  A.lhy += -0.3 * drop - 0.42 * fetch;
  A.lhx += -0.1 * fetch;
  // magazine leaves, comes back
  const out = sstep(0.13, 0.3, p);
  const inn = sstep(0.46, 0.62, p);
  A.magY = -0.34 * out * (1 - inn);
  A.magX = 0.05 * out * (1 - inn);
  A.magVis = p < 0.3 || p > 0.44;
  if (p > 0.3 && p < 0.44) A.magY = -0.34;
  // charging handle
  A.chargeZ = 0.05 * pulse(0.74, 0.8, 0.8, 0.88, p);
  A.pz += 0.015 * pulse(0.74, 0.8, 0.8, 0.88, p);
}

export function sniperReload(A, p) {
  const tilt = pulse(0, 0.12, 0.88, 1, p);
  A.rz = -0.3 * tilt; A.rx = 0.12 * tilt;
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

export function pistolReload(A, p) {
  const tilt = pulse(0, 0.14, 0.82, 1, p);
  A.rz = -0.42 * tilt; A.rx = 0.28 * tilt;
  A.px = -0.04 * tilt; A.py = 0.03 * tilt; A.pz = 0.04 * tilt;
  A.magVis = p > 0.08;
  const out = sstep(0.1, 0.26, p), inn = sstep(0.44, 0.58, p);
  A.magY = -0.26 * out * (1 - inn);
  A.magVis = p > 0.1 && p < 0.58 ? true : (p <= 0.1 ? false : p < 0.6);
  // left hand: below the grip to take the old mag, fetch, return, then rack the slide
  const low = sstep(0.04, 0.14, p) * (1 - sstep(0.58, 0.68, p));
  A.lhx = 0.03 * low; A.lhy = -0.09 * low; A.lhz = 0.0;
  const fetch = sstep(0.26, 0.36, p) * (1 - sstep(0.36, 0.46, p));
  A.lhy += -0.2 * fetch; A.lhx += 0.06 * fetch;
  const rack = pulse(0.7, 0.78, 0.78, 0.88, p);
  A.lhy += 0.09 * rack; A.lhz += -0.02 * rack;
  A.slideZ = 0.045 * rack;
}

export function rpgReload(A, p) {
  const tilt = pulse(0, 0.15, 0.85, 1, p);
  A.rz = -0.2 * tilt; A.rx = -0.3 * tilt; A.py = -0.03 * tilt; A.pz = 0.04 * tilt;
  const fwd = sstep(0.05, 0.25, p) * (1 - sstep(0.7, 0.9, p));
  A.lhz = -0.34 * fwd; A.lhy = 0.03 * fwd;               // left hand slides the new round in at the front
  A.lhz += 0.12 * pulse(0.45, 0.6, 0.6, 0.75, p);
}
