// Physics: ray casts against terrain, colliders and actor hitboxes, line of sight. Mixed into Physics (physics.js).
import * as THREE from 'three';
import { CELL, EPS } from './physics-util.js';

export class PhysicsRay {
  // ----------------------------------------------------------------- raycast
  /**
   * Ray cast. origin/dir are THREE.Vector3 (dir normalised).
   * opts: { terrain=true, colliders=true, actors=true, ignore: actor|null, filter: (collider)=>bool }
   * Returns null or { distance, point, normal, type:'terrain'|'collider'|'actor', collider, actor, part:'head'|'body' }
   */
  raycast(origin, dir, maxDist, opts = {}) {
    const useT = opts.terrain !== false, useC = opts.colliders !== false, useA = opts.actors !== false;
    let best = maxDist, hit = null;
    const ox = origin.x, oy = origin.y, oz = origin.z, dx = dir.x, dy = dir.y, dz = dir.z;

    if (useC) {
      const r = this._rayColliders(ox, oy, oz, dx, dy, dz, best, opts.filter);
      if (r) { best = r.t; hit = r; }
    }
    if (useA) {
      for (const a of this.actors) {
        if (!a.alive || a === opts.ignore) continue;
        const r = rayActor(this, ox, oy, oz, dx, dy, dz, a, best);
        if (r) { best = r.t; hit = r; }
      }
    }
    if (useT) {
      const t = this._rayTerrain(ox, oy, oz, dx, dy, dz, best);
      if (t !== null) { best = t; hit = { t, type: 'terrain' }; }
    }
    if (!hit) return null;

    const point = new THREE.Vector3(ox + dx * hit.t, oy + dy * hit.t, oz + dz * hit.t);
    let normal;
    if (hit.type === 'terrain') normal = this.normalAt(point.x, point.z);
    else if (hit.normal) normal = hit.normal;
    else normal = new THREE.Vector3(-dx, -dy, -dz);
    return { distance: hit.t, point, normal, type: hit.type, collider: hit.collider || null, actor: hit.actor || null, part: hit.part || null };
  }

  /** True if nothing (terrain/colliders) blocks the segment a->b. Actors are ignored. Intact window panes do not
   *  block the view (they can be shot out; bullets break them and go on). */
  lineOfSight(a, b, filter) {
    _d.subVectors(b, a);
    const len = _d.length();
    if (len < EPS) return true;
    _d.divideScalar(len);
    const ox = a.x, oy = a.y, oz = a.z;
    if (this._rayTerrain(ox, oy, oz, _d.x, _d.y, _d.z, len) !== null) return false;
    return !this._rayColliders(ox, oy, oz, _d.x, _d.y, _d.z, len, filter ? (c) => notGlass(c) && filter(c) : notGlass);
  }

  _rayTerrain(ox, oy, oz, dx, dy, dz, maxDist) {
    // early out: ray above highest terrain and going up
    if (oy > this.maxTerrain && dy >= 0) return null;
    const step = 0.5;
    let tPrev = 0, prevDiff = oy - this.heightAt(ox, oz);
    if (prevDiff < 0) return 0;
    for (let t = step; t <= maxDist + step; t += step) {
      const tt = Math.min(t, maxDist);
      const y = oy + dy * tt;
      if (y > this.maxTerrain && dy >= 0) return null;
      const diff = y - this.heightAt(ox + dx * tt, oz + dz * tt);
      if (diff < 0) {
        // refine
        let lo = tPrev, hi = tt;
        for (let i = 0; i < 6; i++) {
          const m = (lo + hi) * 0.5;
          const dm = oy + dy * m - this.heightAt(ox + dx * m, oz + dz * m);
          if (dm < 0) hi = m; else lo = m;
        }
        return hi;
      }
      tPrev = tt;
      prevDiff = diff;
      if (tt >= maxDist) break;
    }
    return null;
  }

  _rayColliders(ox, oy, oz, dx, dy, dz, maxDist, filter) {
    // DDA over the XZ cell grid
    let best = maxDist, hit = null;
    const s = ++this._stamp;
    let ix = Math.floor(ox / CELL), iz = Math.floor(oz / CELL);
    const stepX = dx > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
    const tdx = Math.abs(dx) > EPS ? CELL / Math.abs(dx) : Infinity;
    const tdz = Math.abs(dz) > EPS ? CELL / Math.abs(dz) : Infinity;
    let tmx = Math.abs(dx) > EPS ? ((dx > 0 ? (ix + 1) * CELL - ox : ox - ix * CELL) / Math.abs(dx)) : Infinity;
    let tmz = Math.abs(dz) > EPS ? ((dz > 0 ? (iz + 1) * CELL - oz : oz - iz * CELL) / Math.abs(dz)) : Infinity;
    let tCell = 0;
    for (let guard = 0; guard < 200; guard++) {
      const set = this.cells.get(ix + ',' + iz);
      if (set) {
        for (const c of set) {
          if (c._s === s) continue;
          c._s = s;
          if (!c.active || (filter && !filter(c))) continue;
          const r = c.kind === 'box' ? rayBox(ox, oy, oz, dx, dy, dz, c, best) : rayCyl(ox, oy, oz, dx, dy, dz, c, best);
          if (r) { best = r.t; hit = r; }
        }
      }
      if (hit && best <= Math.min(tmx, tmz)) break;
      if (tmx < tmz) { tCell = tmx; tmx += tdx; ix += stepX; }
      else { tCell = tmz; tmz += tdz; iz += stepZ; }
      if (tCell > best) break;
    }
    return hit;
  }
}

// ------------------------------------------------------------------ helpers
const _d = new THREE.Vector3();
const notGlass = (c) => !(c.data && (c.data.material === 'glass' || c.data.seeThrough));   // seeThrough: Schutzfeld (Sicht und Explosionen frei)

const _bo = new Float64Array(3), _bd = new Float64Array(3), _bh = new Float64Array(3), _bn = new Float64Array(3);   // tausende Aufrufe je Bild: nur ein Treffer legt ein Objekt an

function rayBox(ox, oy, oz, dx, dy, dz, c, maxT) {
  // into box local space (yaw only)
  const px = ox - c.cx, pz = oz - c.cz, py = oy - c.cy;
  const lox = px * c.cos - pz * c.sin, loz = px * c.sin + pz * c.cos;
  const ldx = dx * c.cos - dz * c.sin, ldz = dx * c.sin + dz * c.cos;
  let tmin = -Infinity, tmax = Infinity, axis = -1, sign = 0;
  const o = _bo, d = _bd, h = _bh, ln = _bn;
  o[0] = lox; o[1] = py; o[2] = loz; d[0] = ldx; d[1] = dy; d[2] = ldz; h[0] = c.hx; h[1] = c.hy; h[2] = c.hz;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < EPS) {
      if (o[i] < -h[i] || o[i] > h[i]) return null;
    } else {
      let t1 = (-h[i] - o[i]) / d[i], t2 = (h[i] - o[i]) / d[i];
      let s = -1;
      if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
      if (t1 > tmin) { tmin = t1; axis = i; sign = s; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
  }
  if (tmax < 0) return null;
  const t = tmin >= 0 ? tmin : 0;
  if (t > maxT) return null;
  ln[0] = ln[1] = ln[2] = 0;
  if (axis >= 0) ln[axis] = sign;
  // local -> world normal
  const normal = new THREE.Vector3(ln[0] * c.cos + ln[2] * c.sin, ln[1], -ln[0] * c.sin + ln[2] * c.cos);
  return { t, type: 'collider', collider: c, normal };
}

function rayCyl(ox, oy, oz, dx, dy, dz, c, maxT) {
  const px = ox - c.cx, pz = oz - c.cz;
  const a = dx * dx + dz * dz;
  if (a < EPS) return null;
  const b = 2 * (px * dx + pz * dz), cc = px * px + pz * pz - c.r * c.r;
  const disc = b * b - 4 * a * cc;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  let t = (-b - sq) / (2 * a);
  if (t < 0) t = (-b + sq) / (2 * a) >= 0 && cc < 0 ? 0 : -1;
  if (t < 0 || t > maxT) return null;
  const y = oy + dy * t;
  if (y < c.y0 || y > c.y1) return null;
  const hx = px + dx * t, hz = pz + dz * t, l = Math.hypot(hx, hz) || 1;
  return { t, type: 'collider', collider: c, normal: new THREE.Vector3(hx / l, 0, hz / l) };
}

const HEAD_R = 0.2;
const BODY_R = 0.34;

/** Actor hitbox: head sphere + body cylinder. */
export function actorHeadCenter(a, out = new THREE.Vector3()) {
  const l = a.leanOffset;
  return out.set(a.position.x + (l ? l.x : 0), a.position.y + a.height - HEAD_R - 0.02, a.position.z + (l ? l.z : 0));
}

function rayActor(ph, ox, oy, oz, dx, dy, dz, a, maxT) {
  const p = a.position;
  // quick reject: distance from ray to actor centre
  const cx = p.x - ox, cy = p.y + a.height * 0.5 - oy, cz = p.z - oz;
  const proj = cx * dx + cy * dy + cz * dz;
  if (proj < -1 || proj > maxT + 1) return null;
  const perp2 = cx * cx + cy * cy + cz * cz - proj * proj;
  if (perp2 > (a.lying ? 2 : a.height * 0.6 + 0.5) ** 2) return null;

  let best = null;
  // head
  const hy = p.y + a.height - HEAD_R - 0.02;
  const ln = a.leanOffset;
  const hx0 = ox - p.x - (ln ? ln.x : 0), hy0 = oy - hy, hz0 = oz - p.z - (ln ? ln.z : 0);
  const b = hx0 * dx + hy0 * dy + hz0 * dz;
  const c = hx0 * hx0 + hy0 * hy0 + hz0 * hz0 - HEAD_R * HEAD_R;
  const disc = b * b - c;
  if (disc >= 0) {
    const t = -b - Math.sqrt(disc);
    if (t >= 0 && t < maxT) best = { t, part: 'head' };
  }
  if (a.lying) {   // liegend: Rumpf und Beine hinter dem Kopf, drei Kugeln am Boden
    const sy = Math.sin(a.yaw), cy2 = Math.cos(a.yaw);
    for (let i = 0; i < 3; i++) {
      const s = 0.4 + i * 0.45, x = ox - p.x - sy * s, g = ph.heightAt(p.x + sy * s, p.z + cy2 * s) - p.y, y = oy - p.y - 0.22 - (Math.abs(g) < 1 ? g : 0), z = oz - p.z - cy2 * s;
      const q = x * dx + y * dy + z * dz, e = q * q - (x * x + y * y + z * z - 0.27 * 0.27);
      if (e < 0) continue;
      const t = -q - Math.sqrt(e);
      if (t >= 0 && t < (best ? best.t : maxT)) best = { t, part: 'body' };
    }
    return best && { t: best.t, type: 'actor', actor: a, part: best.part, normal: best.normal };
  }
  // body
  const bodyTop = p.y + a.height - HEAD_R * 2 - 0.02;
  const r = rayCyl(ox, oy, oz, dx, dy, dz, { cx: p.x, cz: p.z, y0: p.y, y1: bodyTop, r: BODY_R }, best ? best.t : maxT);
  if (r) best = { t: r.t, part: 'body', normal: r.normal };
  if (!best) return null;
  return { t: best.t, type: 'actor', actor: a, part: best.part, normal: best.normal };
}
