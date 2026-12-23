// Destruction core, part 2: breaking parts off (debris, fragments, welded chunks) and the support-collapse queue.
import * as THREE from 'three';
import { MATS } from './core-mats.js';

const rnd = Math.random;
const _e = new THREE.Euler();
const _v = new THREE.Vector3();

/** Adds destroyPart / releaseChunk / collapse / stepCollapse to the core state S (core.js). */
export function installBreak(S) {
  const { fx, debris } = S;

  // ------------------------------------------------------------ destruction
  function kickVel(dir, power) {
    const v = new THREE.Vector3();
    if (dir && power > 0) {
      v.set(dir.x, 0, dir.z);
      const l = v.length();
      if (l < 1e-3) v.set(rnd() - 0.5, 0, rnd() - 0.5); else v.divideScalar(l);
      v.multiplyScalar(power * (0.4 + rnd() * 0.7));
      v.y = Math.max(0, dir.y || 0) * power * 0.4 + 1.2 + rnd() * power * 0.3;
      v.x += (rnd() - 0.5) * power * 0.3; v.z += (rnd() - 0.5) * power * 0.3;
    } else {
      v.set((rnd() - 0.5) * 1.4, -rnd() * 0.5, (rnd() - 0.5) * 1.4);
    }
    return v;
  }
  const randAng = (k) => new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(k);

  function spawnFragments(part, n, dir, power, attacker, max = 9) {
    const q = new THREE.Quaternion(), sz = new THREE.Vector3(), pp = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      if (part.fragSize) sz.set(part.fragSize[0] * (0.55 + rnd() * 0.7), part.fragSize[1] * (0.8 + rnd() * 0.4), part.fragSize[2] * (0.8 + rnd() * 0.4));
      else sz.set(part.size.x * (0.25 + rnd() * 0.4), part.size.y * (0.3 + rnd() * 0.4), part.size.z * (0.3 + rnd() * 0.4));
      sz.max(_v.set(0.05, 0.05, 0.05)).min(_v.set(max, max, max));
      pp.copy(part.pos).add(_v.set((rnd() - 0.5) * part.size.x * 0.5, (rnd() - 0.5) * part.size.y * 0.5, (rnd() - 0.5) * part.size.z * 0.5));
      q.copy(part.quat).multiply(new THREE.Quaternion().setFromEuler(_e.set(rnd() * 6, rnd() * 6, rnd() * 6)));
      debris.spawn(part.fragPool ? S.poolKey(part.fragPool, part.obj) : part.poolName, pp, q, sz, kickVel(dir, power), randAng(14), part.tint, { attacker });
    }
  }

  /** Nächste Schadensstufe erreicht (zwei Drittel, ein Drittel Haltbarkeit): Brocken platzen ab, Staub rieselt. */
  S.spall = (part, dir, attacker) => {
    const m = MATS[part.mat] || MATS.wood, p = part.pos;
    if (!m.frag || part.hide) return;
    if (S.budget.dust > 2) { S.budget.dust -= 2; fx.dust(p.x, p.y, p.z, 2, m.dust, 0.4, 0.9); }
    if (S.budget.frag > 2) { S.budget.frag -= 2; spawnFragments(part, m.frag > 1 ? 2 : 1, dir, 2, attacker, 0.24); }
    fx.chips(p.x, p.y, p.z, dir, 4, m.dust, 3);
  };

  /** opts: { dir, power, vel, ang, quiet, attacker } */
  S.destroyPart = (part, opts = {}) => {
    if (!part.alive) return;
    part.alive = false;
    if (opts.attacker && opts.attacker.isPlayer) S.ctx.events.emit('partDestroyed', { obj: part.obj, attacker: opts.attacker });   // career: destruction credit
    const m = MATS[part.mat] || MATS.wood;
    const power = opts.power ?? 3;
    const vel = opts.vel || kickVel(opts.dir, power);
    const ang = opts.ang || randAng(power > 0.5 ? 10 : 3);
    if (!opts.quiet) {
      const vol = part.size.x * part.size.y * part.size.z;
      const nd = Math.min(S.budget.dust, Math.max(1, Math.min(6, Math.round(1 + vol * 26))));
      if (nd > 0) { S.budget.dust -= nd; fx.dust(part.pos.x, part.pos.y, part.pos.z, nd, m.dust, 0.35 + Math.min(0.7, vol * 3)); }
      const nf = Math.min(S.budget.frag, part.frag);
      if (nf > 0) { S.budget.frag -= nf; spawnFragments(part, nf, opts.dir, power, opts.attacker); }
      S.sound(m.snd, part.pos);
    }
    debris.launch(part, vel, ang, { attacker: opts.attacker });
    S.afterRelease(part);
  };

  /**
   * Release several parts as ONE welded rigid chunk (wall section, roof half, tower platform).
   * opts: { dir, power, attacker, kick(centroid) -> {vel, ang} }
   */
  S.releaseChunk = (parts, opts = {}) => {
    parts = parts.filter((p) => p.alive);
    if (!parts.length) return;
    if (parts.length === 1) { S.destroyPart(parts[0], { ...opts, power: opts.power ?? 0.6 }); return; }
    const cen = new THREE.Vector3();
    for (const p of parts) { p.alive = false; p.queued = false; cen.add(p.pos); }
    cen.divideScalar(parts.length);
    const m = MATS[parts[0].mat] || MATS.wood;
    const nd = Math.min(S.budget.dust, Math.min(8, 2 + (parts.length >> 2)));
    if (nd > 0) { S.budget.dust -= nd; fx.dust(cen.x, cen.y, cen.z, nd, m.dust, 0.9, 2.0); fx.cloud(cen.x, cen.y, cen.z, Math.min(5, 1 + (parts.length >> 2)), m.dust, 1.4); }
    S.sound(m.snd, cen);
    const kick = opts.kick ? opts.kick(cen) : null;
    const o = parts[0].obj;
    let vel = kick?.vel, ang = kick?.ang;
    if (!vel) {
      // tip sideways (away from the shot / blast, else along the object's local z)
      const side = new THREE.Vector3(-o.s, 0, o.c);
      if (opts.dir && side.dot(opts.dir) < 0) side.negate();
      else if (!opts.dir && rnd() < 0.5) side.negate();
      vel = side.clone().multiplyScalar(0.7 + (opts.power || 0) * 0.15);
      ang = new THREE.Vector3(side.z, 0, -side.x).multiplyScalar(0.9 + rnd() * 0.6);
    }
    debris.chunk(parts, { vel, ang, attacker: opts.attacker, onBody: parts[0].group?.onBody });
    for (const p of parts) S.afterRelease(p);
  };

  const chunkKey = (p) => p.group || ((p.obj.type === 'wall' || p.obj.chunkByCell) && p.cell ? p.cell : null);
  const keyDelay = new Map();
  S.collapse = (part, delay = 0.1) => {
    if (!part.alive || part.queued) return;
    part.queued = true;
    const key = chunkKey(part);
    if (key) {
      if (!keyDelay.has(key)) keyDelay.set(key, S.time + delay);
      S.collapseQ.push({ part, t: keyDelay.get(key), key });
    } else S.collapseQ.push({ part, t: S.time + delay });
  };

  /** Release the queued collapses that are due (max. 10 per frame; chunks fall together). */
  S.stepCollapse = () => {
    let n = 0;
    const rest = [];
    for (const c of S.collapseQ) {
      if (!c.part.alive) { c.part.queued = false; continue; }
      if (c.t <= S.time && n < 10) {
        n++;
        const p = c.part;
        if (c.key) {
          keyDelay.delete(c.key);
          const members = p.group ? p.group.members.filter((q) => q.alive) : p.cell.parts.filter((q) => q.alive && q.queued);
          S.releaseChunk(members, { power: 0.6, kick: p.group?.kick });
        } else { p.queued = false; S.destroyPart(p, { power: 0.6 }); }
      } else rest.push(c);
    }
    S.collapseQ = rest;
  };
}
