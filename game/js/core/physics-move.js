// Physics: capsule movement of actors (horizontal push-out, step-up, ground and ceiling). Mixed into Physics (physics.js).
import * as THREE from 'three';
import { MAP, PLAYER } from '../config.js';
import { EPS, clamp } from './physics-util.js';

const _n = new THREE.Vector3();

export class PhysicsMove {
  // ------------------------------------------------------------ capsule move
  /**
   * Move a body {position (feet), velocity, radius, height, onGround} by velocity*dt with
   * collision. Gravity must already be applied to velocity.y by the caller.
   * Returns the body (onGround / inWater updated).
   */
  moveBody(body, dt, stepHeight = PLAYER.stepHeight) {
    const p = body.position, v = body.velocity, r = body.radius;
    const dist = Math.hypot(v.x, v.y, v.z) * dt;
    const steps = Math.min(10, Math.max(1, Math.ceil(dist / (r * 0.5))));
    const sdt = dt / steps;
    const wasGround = body.onGround;
    body.onGround = false;
    const cand = this.query(p.x - r - dist - 1, p.z - r - dist - 1, p.x + r + dist + 1, p.z + r + dist + 1, this._tmpList || (this._tmpList = []));

    for (let s = 0; s < steps; s++) {
      // --- horizontal
      const ox = p.x, oz = p.z;
      p.x += v.x * sdt;
      p.z += v.z * sdt;
      this._pushOut(body, cand, stepHeight);

      // deep flood water (dam event) refuses to be entered or to get deeper; shallow water is just wading
      const fl = this.flood;
      if (fl && fl.active) {
        const d0 = fl.blockAt(ox, oz, p.y);
        if (fl.blockAt(p.x, p.z, p.y) > d0) {
          if (fl.blockAt(p.x, oz, p.y) <= d0) p.z = oz;
          else if (fl.blockAt(ox, p.z, p.y) <= d0) p.x = ox;
          else { p.x = ox; p.z = oz; }
        }
      }

      // steep terrain: refuse to climb walls of rock
      const gNew = this.heightAt(p.x, p.z);
      if (gNew - p.y > stepHeight) {
        const n = this.normalAt(p.x, p.z, _n);
        if (n.y < PLAYER.maxSlope) {
          // try sliding along each axis
          const gx = this.heightAt(p.x, oz), gz = this.heightAt(ox, p.z);
          if (gx - p.y <= stepHeight) { p.z = oz; }
          else if (gz - p.y <= stepHeight) { p.x = ox; }
          else { p.x = ox; p.z = oz; }
        }
      }

      // map border
      const L = this.limit;
      if (p.x < -L) { p.x = -L; v.x = Math.max(0, v.x); }
      if (p.x > L) { p.x = L; v.x = Math.min(0, v.x); }
      if (p.z < -L) { p.z = -L; v.z = Math.max(0, v.z); }
      if (p.z > L) { p.z = L; v.z = Math.min(0, v.z); }

      // --- vertical
      const feetBefore = p.y;
      p.y += v.y * sdt;
      const ground = this._groundAt(p.x, p.z, r, Math.max(feetBefore, p.y) + stepHeight, cand);

      if (v.y > 0) {
        const ceil = this._ceilingAt(p.x, p.z, r, feetBefore, body.height, cand);
        if (ceil !== null && p.y + body.height > ceil) { p.y = ceil - body.height; v.y = 0; }
      }

      if (p.y <= ground) {
        p.y = ground;
        if (v.y < 0) v.y = 0;
        body.onGround = true;
      } else if ((wasGround || body.onGround) && v.y <= 0 && p.y - ground < stepHeight + 0.05) {
        // stick to the ground when walking down slopes / off small steps
        p.y = ground;
        v.y = 0;
        body.onGround = true;
      }
    }
    body.inWater = p.y < MAP.waterLevel - 0.25 || (this.flood?.active && p.y < this.flood.surfaceAt(p.x, p.z) - 0.25);
    return body;
  }

  _pushOut(body, cand, stepHeight) {
    const p = body.position, v = body.velocity, r = body.radius;
    const feet = p.y, head = p.y + body.height;
    for (let iter = 0; iter < 2; iter++) {
      for (const c of cand) {
        if (!c.active) continue;
        let top, bottom;
        if (c.kind === 'box') { top = c.cy + c.hy; bottom = c.cy - c.hy; } else { top = c.y1; bottom = c.y0; }
        if (top <= feet + stepHeight || bottom >= head) continue;
        let nx, nz, pen;
        if (c.kind === 'box') {
          const dx = p.x - c.cx, dz = p.z - c.cz;
          const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
          const qx = clamp(lx, -c.hx, c.hx), qz = clamp(lz, -c.hz, c.hz);
          let ex = lx - qx, ez = lz - qz;
          const d2 = ex * ex + ez * ez;
          if (d2 >= r * r) continue;
          let lnx, lnz;
          if (d2 > EPS) {
            const d = Math.sqrt(d2);
            lnx = ex / d; lnz = ez / d; pen = r - d;
          } else {
            // centre inside the box: push out along the smallest axis
            const px = c.hx - Math.abs(lx), pz = c.hz - Math.abs(lz);
            if (px < pz) { lnx = Math.sign(lx) || 1; lnz = 0; pen = px + r; }
            else { lnx = 0; lnz = Math.sign(lz) || 1; pen = pz + r; }
          }
          // local -> world
          nx = lnx * c.cos + lnz * c.sin;
          nz = -lnx * c.sin + lnz * c.cos;
        } else {
          const dx = p.x - c.cx, dz = p.z - c.cz;
          const d = Math.hypot(dx, dz), min = r + c.r;
          if (d >= min) continue;
          if (d > EPS) { nx = dx / d; nz = dz / d; } else { nx = 1; nz = 0; }
          pen = min - d;
        }
        p.x += nx * pen;
        p.z += nz * pen;
        const vn = v.x * nx + v.z * nz;
        if (vn < 0) { v.x -= vn * nx; v.z -= vn * nz; }
        body.hitWall = true;
      }
    }
  }

  _groundAt(x, z, r, maxTop, cand) {
    let g = this.heightAt(x, z);
    const rr = r * 0.85;
    for (const c of cand) {
      if (!c.active) continue;
      let top;
      if (c.kind === 'box') {
        top = c.cy + c.hy;
        if (top > maxTop || top <= g) continue;
        const dx = x - c.cx, dz = z - c.cz;
        const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
        const ex = lx - clamp(lx, -c.hx, c.hx), ez = lz - clamp(lz, -c.hz, c.hz);
        if (ex * ex + ez * ez > rr * rr) continue;
      } else {
        top = c.y1;
        if (top > maxTop || top <= g) continue;
        if (Math.hypot(x - c.cx, z - c.cz) > c.r + rr) continue;
      }
      g = top;
    }
    return g;
  }

  _ceilingAt(x, z, r, feet, height, cand) {
    let best = null;
    const rr = r * 0.85;
    for (const c of cand) {
      if (!c.active || c.kind !== 'box') continue;
      const bottom = c.cy - c.hy;
      if (bottom <= feet + 0.2 || bottom > feet + height + 0.6) continue;
      const dx = x - c.cx, dz = z - c.cz;
      const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
      const ex = lx - clamp(lx, -c.hx, c.hx), ez = lz - clamp(lz, -c.hz, c.hz);
      if (ex * ex + ez * ez > rr * rr) continue;
      if (best === null || bottom < best) best = bottom;
    }
    return best;
  }
}
