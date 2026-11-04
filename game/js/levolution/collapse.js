// The scripted-but-physical fall. 0.6 s: sphere + antenna break away (rigid bodies, the sphere is aimed at the square);
// 1.2 s: the shaft sections pivot on the foundation and buckle (scripted articulated chain); 3.4 s: the sections are
// released as a few large cannon-es boxes that finish the fall under real physics. Heavy pieces crush what they touch
// through ctx.destruct.explode and hurt actors under them.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { GROUP } from '../rb/groups.js';
import { TOWER as T, BREACH as B, TL } from './consts.js';

const UP = new THREE.Vector3(0, 1, 0);
const D = new THREE.Vector3(T.fall.x, 0, T.fall.z).normalize();
const AX = new THREE.Vector3().crossVectors(UP, D).normalize();
const GR_TOWER = 16;                                      // own collision group: pieces only touch the terrain
const clamp01 = (u) => Math.min(1, Math.max(0, u));
const ease = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3(), _q = new THREE.Quaternion();

/** Joint angles (rad, from vertical) of the three shaft sections at time t. */
function angles(t) {
  const tc = Math.max(0, t - TL.chainStart);
  const th = 0.5 * 0.22 * tc * tc + (t < TL.chainStart ? 0.014 * Math.sin(t * 19) * Math.min(1, t / 0.5) : 0);
  const b1 = 0.17 * ease((t - 1.5) / 1.7), b2 = 0.24 * ease((t - 1.8) / 1.5);
  return [th, th + b1, th + b1 + b2];
}

export function createCollapse(L) {
  const { ctx, fx } = L;
  const rb = ctx.rb, ph = ctx.physics;
  const pivot = new THREE.Vector3(T.x, L.g0 + T.stumpH, T.z);
  const towerPos = new THREE.Vector3(T.x, L.g0 + 30, T.z);
  const pose = [0, 1, 2].map(() => ({ c: new THREE.Vector3(), q: new THREE.Quaternion(), th: 0 }));
  const prevPose = [0, 1, 2].map(() => ({ c: new THREE.Vector3(), q: new THREE.Quaternion(), th: 0 }));
  const pieces = [];                       // rigid pieces: { kind, mesh, body, r, len, v, hitCd }
  let t = 0, released = false, sphereOut = false, pending = null, nextShake = 0, nextDust = 0, crushLeft = 4;
  let sphere = null;
  const done = { value: false };

  function evalPose(time, out) {
    const th = angles(time), base = _b.copy(pivot);
    for (let k = 0; k < 3; k++) {
      _a.set(0, Math.cos(th[k]), 0).addScaledVector(D, Math.sin(th[k]));
      out[k].c.copy(base).addScaledVector(_a, T.segLen / 2);
      out[k].q.setFromAxisAngle(AX, th[k]);
      out[k].th = th[k];
      base.addScaledVector(_a, T.segLen);
    }
  }

  function addBody(kind, mesh, shapes, mass, group, mask, extra = {}) {
    const body = new CANNON.Body({
      mass, material: rb.materials.stone, linearDamping: extra.ld ?? 0.02, angularDamping: extra.ad ?? 0.3,
      allowSleep: true, sleepSpeedLimit: rb.sleep[0] * 1.5, sleepTimeLimit: 1.2,
    });
    for (const s of shapes) body.addShape(s);
    body.collisionFilterGroup = group; body.collisionFilterMask = mask;
    rb.addBody(body, { persistent: true });
    const p = { kind, mesh, body, r: extra.r || 2, len: extra.len || 0, speed: 0, cd: 0, hit: false };
    pieces.push(p);
    return p;
  }

  // ------------------------------------------------------------------ sphere + antenna
  function releaseSphere() {
    sphereOut = true;
    if (L.cols.sphere) { ph.remove(L.cols.sphere); L.cols.sphere = null; }
    fx.sound('levo_snap', towerPos);
    fx.shake(1.5, 2.2, towerPos);
    const R = T.sphereR, p0 = new THREE.Vector3(T.x, L.g0 + T.sphereY, T.z);
    const gy = ph.heightAt(B.x, B.z) + R, tf = Math.sqrt((2 * (p0.y - gy)) / 18);
    const body = addBody('sphere', L.mesh.sphere, [new CANNON.Sphere(R)], 4000, GR_TOWER, GROUP.TERRAIN, { ld: 0, ad: 0.1, r: R });
    body.body.position.set(p0.x, p0.y + 0.3, p0.z);
    body.body.velocity.set((B.x - p0.x) / tf, 0, (B.z - p0.z) / tf);
    body.body.angularVelocity.set(AX.x * 0.8, 0, AX.z * 0.8);
    L.mesh.sphere.visible = true;
    sphere = body;
    const mastLen = L.mastLen, mast = addBody('mast', L.mesh.mast, [new CANNON.Box(new CANNON.Vec3(0.55, mastLen / 2, 0.55))], 900, GR_TOWER, GROUP.TERRAIN, { r: 1.2, len: mastLen });
    mast.body.position.set(p0.x, L.g0 + (T.mastY0 + T.mastTop) / 2 + 0.3, p0.z);
    mast.body.velocity.set(body.body.velocity.x * 0.7 + D.x * 3, 2, body.body.velocity.z * 0.7 + D.z * 3);
    mast.body.angularVelocity.set(AX.x * 0.5, 0, AX.z * 0.5);
    L.mesh.mast.visible = true;
    for (const m of [L.mesh.sphere, L.mesh.mast]) { m.position.copy(m === L.mesh.mast ? mast.body.position : body.body.position); }
    // the sphere is aimed to hit the square: rolling ground contact handled by the physics pre-step hook below
    rb.onPreStep(() => { if (!sphere) return false; sphereGround(); return true; });
  }

  function sphereGround() {
    const b = sphere.body, p = b.position, R = T.sphereR;
    if (b.sleepState === CANNON.Body.SLEEPING) return;
    const h = ph.heightAt(p.x, p.z), pen = h + R - p.y;
    if (pen <= 0) return;
    ph.normalAt(p.x, p.z, _n);
    p.x += _n.x * pen; p.y += _n.y * pen; p.z += _n.z * pen;
    const v = b.velocity, vn = v.x * _n.x + v.y * _n.y + v.z * _n.z;
    if (vn < 0) {
      if (-vn > 8 && !sphere.hit) { sphere.hit = true; pending = { x: p.x, y: h, z: p.z, speed: -vn }; }
      const e = -vn > 6 ? 0.16 : 0;
      v.x -= (1 + e) * vn * _n.x; v.y -= (1 + e) * vn * _n.y; v.z -= (1 + e) * vn * _n.z;
    }
    b.angularVelocity.set((_n.y * v.z - _n.z * v.y) / R, (_n.z * v.x - _n.x * v.z) / R, (_n.x * v.y - _n.y * v.x) / R);
    if (sphere.hit) { v.x *= 0.985; v.z *= 0.985; }          // it settles in the crater instead of rolling into the station
  }

  // ------------------------------------------------------------------ shaft sections
  function releaseChain() {
    released = true;
    if (L.cols.shaft) { ph.remove(L.cols.shaft); L.cols.shaft = null; }
    evalPose(t, pose); evalPose(t - 0.05, prevPose);
    fx.shake(1.8, 3, towerPos);
    for (let k = 0; k < 3; k++) {
      const g = L.mesh.segs[k].geometry.userData, r = g.r * 0.9;
      const p = addBody('seg', L.mesh.segs[k], [new CANNON.Box(new CANNON.Vec3(r, g.len / 2, r))], 4000, GR_TOWER, GROUP.TERRAIN, { r: g.r, len: g.len, ad: 0.25 });
      p.body.position.copy(pose[k].c);
      p.body.quaternion.set(pose[k].q.x, pose[k].q.y, pose[k].q.z, pose[k].q.w);
      p.body.velocity.set(...pose[k].c.clone().sub(prevPose[k].c).multiplyScalar(20).toArray());
      const w = (pose[k].th - prevPose[k].th) * 20;
      p.body.angularVelocity.set(AX.x * w, 0, AX.z * w);
    }
  }

  // ------------------------------------------------------------------ hazards
  const segEnds = (p, a, bb) => {
    _q.set(p.body.quaternion.x, p.body.quaternion.y, p.body.quaternion.z, p.body.quaternion.w);
    _n.set(0, p.len / 2, 0).applyQuaternion(_q);
    a.set(p.body.position.x - _n.x, p.body.position.y - _n.y, p.body.position.z - _n.z);
    bb.set(p.body.position.x + _n.x, p.body.position.y + _n.y, p.body.position.z + _n.z);
  };
  const distSeg = (pt, a, bb) => {
    const abx = bb.x - a.x, aby = bb.y - a.y, abz = bb.z - a.z;
    const u = clamp01(((pt.x - a.x) * abx + (pt.y - a.y) * aby + (pt.z - a.z) * abz) / (abx * abx + aby * aby + abz * abz || 1));
    return Math.hypot(pt.x - (a.x + abx * u), pt.y - (a.y + aby * u), pt.z - (a.z + abz * u));
  };

  function hazards(dt) {
    const actors = ctx.match.actors, e0 = new THREE.Vector3(), e1 = new THREE.Vector3(), chest = new THREE.Vector3();
    for (const p of pieces) {
      const b = p.body;
      if (b.sleepState === CANNON.Body.SLEEPING) { p.speed = 0; continue; }
      const sp = b.velocity.length(), prev = p.speed;
      p.speed = prev + (sp - prev) * 0.5;
      p.cd -= dt;
      // ground hit: strong sudden slowdown
      if (prev > 10 && sp < prev * 0.5 && p.kind !== 'sphere') impact(p, prev);
      if (sp < 4) continue;
      // actors under / hit by the piece
      const sphereP = p.kind === 'sphere';
      if (!sphereP) segEnds(p, e0, e1);
      for (const a of actors) {
        if (!a.alive) continue;
        chest.set(a.position.x, a.position.y + a.height * 0.55, a.position.z);
        const d = sphereP ? chest.distanceTo(b.position) - p.r : distSeg(chest, e0, e1) - p.r;
        if (d < 0.6) ctx.match.applyDamage(a, 600, L.attacker, { weapon: 'debris', explosive: true, dir: new THREE.Vector3(b.velocity.x, 0, b.velocity.z).normalize() });
      }
      // crush what is destructible under the piece
      if (p.cd <= 0 && crushLeft > 0 && ctx.destruct) {
        p.cd = 0.16;
        const n = sphereP ? 1 : Math.max(2, Math.round(p.len / 8));
        for (let i = 0; i < n && crushLeft > 0; i++) {
          if (sphereP) _a.copy(b.position); else _a.copy(e0).lerp(e1, n === 1 ? 0.5 : (i + 0.5) / n);
          const rad = p.r + 1.6;
          if (_a.y - rad > ph.heightAt(_a.x, _a.z) + 40) continue;
          if (!ph.overlapSphere(_a.x, _a.y, _a.z, rad).some((c) => c.data && c.data.cell && !c.data.levo)) continue;
          crushLeft--;
          ctx.destruct.explode(_a.clone(), rad * 1.3, Math.min(1100, 160 + sp * 40), null);
          fx.cloud(_a.x, Math.max(_a.y - rad, ph.heightAt(_a.x, _a.z)), _a.z, 4, { speed: 4, up: 2, size0: 2, size1: 8, life: 4, alpha: 0.35 });
        }
      }
    }
    crushLeft = Math.min(4, crushLeft + dt * 14);
  }

  function impact(p, speed) {
    const pos = p.body.position, gy = ph.heightAt(pos.x, pos.z);
    const k = Math.min(1, speed / 28);
    fx.cloud(pos.x, gy + 0.5, pos.z, Math.round(18 + 40 * k), { speed: 6 + 12 * k, up: 3, size0: 3, size1: 14 + 6 * k, life: 8, alpha: 0.5 });
    fx.shake(0.5 + 1.6 * k, 1.6 + k, pos);
    fx.sound('levo_crash', pos, 0.5 + 0.7 * k);
    if (ctx.destruct) ctx.destruct.explode(new THREE.Vector3(pos.x, gy + 0.6, pos.z), 7, 450 + 400 * k, null);
  }

  // ------------------------------------------------------------------ frame
  function sync() {
    for (const p of pieces) {
      if (p.body.sleepState === CANNON.Body.SLEEPING && p.synced) continue;
      p.mesh.position.copy(p.body.position);
      p.mesh.quaternion.set(p.body.quaternion.x, p.body.quaternion.y, p.body.quaternion.z, p.body.quaternion.w);
      p.synced = p.body.sleepState === CANNON.Body.SLEEPING;
    }
  }

  return {
    pieces,
    get time() { return t; },
    get sphere() { return sphere; },
    get released() { return released; },
    get done() { return done.value; },
    update(dt) {
      if (done.value) return;
      t += dt;
      // rumble: small shakes all along, dust trickling from the shaft
      if (t >= nextShake && t < 11) { nextShake = t + 0.45; fx.shake(0.35 + (t < 5 ? 0.25 : 0), 0.7, towerPos); }
      if (t < TL.chainStart + 1 && t >= nextDust) {
        nextDust = t + 0.1;
        const y = L.g0 + 15 + Math.random() * 48;
        fx.cloud(T.x + (Math.random() - 0.5) * 3, y, T.z + (Math.random() - 0.5) * 3, 2, { speed: 1.5, up: 0.3, size0: 1.2, size1: 6, life: 5, alpha: 0.3, rise: -0.3 });
      }
      if (!sphereOut && t >= TL.sphereOff) releaseSphere();
      if (!released) {
        evalPose(t, pose);
        for (let k = 0; k < 3; k++) { L.mesh.segs[k].position.copy(pose[k].c); L.mesh.segs[k].quaternion.copy(pose[k].q); }
        if (t >= TL.release) releaseChain();
      }
      if (pending) { const p = pending; pending = null; L.onSphereImpact(p); }
      hazards(dt);
      sync();
      if (t > TL.end) {
        let asleep = true;
        for (const p of pieces) if (p.body.sleepState !== CANNON.Body.SLEEPING) asleep = false;
        if (asleep || t > TL.end + 14) { done.value = true; sync(); }
      }
    },
  };
}
