// Rubble for the ruined industrial city (map urban-industrie): concrete slabs, brick lumps and rebar scattered over a spot
// (visual only, no collider, goes into the existing city pools = no extra draw calls) and smoking spots (smoke columns).
// Prop 'shards': p = { x, z, r (radius), n (count), smoke (bool), height (m above ground) }.
import { tint } from './util.js';

const CONC = [[0.62, 0.62, 0.6], [0.5, 0.5, 0.5], [0.72, 0.7, 0.66]], BRICK = [[0.9, 0.5, 0.42], [0.75, 0.42, 0.36], [0.55, 0.36, 0.32]];

/** Scatter n pieces around (x, z) within radius r, lying on the ground height at each spot. */
export function shardsAt(S, x, z, r, n, rnd, o = {}) {
  const P = S.physics, low = S.ctx.quality?.key === 'low';
  const obj = S.obj('shards', { x, z, rot: 0 }, P.heightAt(x, z));
  const k = low ? Math.ceil(n * 0.6) : n;
  for (let i = 0; i < k; i++) {
    const a = rnd() * 6.283, d = Math.sqrt(rnd()) * r, wx = x + Math.cos(a) * d, wz = z + Math.sin(a) * d;
    const gy = P.heightAt(wx, wz) - obj.y, t = rnd(), lift = (o.height ?? 0.3) * (1 - d / (r + 0.01));
    let part;
    if (t < 0.5) part = S.part(obj, { pool: 'cpanel', at: [wx - x, gy + 0.08 + lift * rnd(), wz - z], size: [0.5 + rnd() * 1.6, 0.14 + rnd() * 0.2, 0.4 + rnd() * 1.0], rot: [(rnd() - 0.5) * 0.7, rnd() * 6.28, (rnd() - 0.5) * 0.7], hp: 60, mat: 'concrete', tint: tint(rnd, CONC[(rnd() * 3) | 0], 0.1), frag: 0, kind: 'shard' });
    else if (t < 0.85) part = S.part(obj, { pool: 'cbrick', at: [wx - x, gy + 0.1 + lift * rnd(), wz - z], size: [0.3 + rnd() * 0.5, 0.2 + rnd() * 0.25, 0.25 + rnd() * 0.4], rot: [(rnd() - 0.5) * 0.8, rnd() * 6.28, (rnd() - 0.5) * 0.8], hp: 60, mat: 'stone', tint: tint(rnd, BRICK[(rnd() * 3) | 0], 0.1), frag: 0, kind: 'shard' });
    else part = S.part(obj, { pool: 'cmetal', at: [wx - x, gy + 0.3 + lift * rnd(), wz - z], size: [0.035, 0.9 + rnd() * 1.6, 0.035], rot: [(rnd() - 0.5) * 1.5, rnd() * 6.28, (rnd() - 0.5) * 1.5], hp: 40, mat: 'metal', tint: tint(rnd, [0.34, 0.2, 0.14], 0.2), frag: 0, kind: 'shard' });
    part.phys = false;
  }
  return obj;
}

/** A column of smoke rising from (x, y, z): puffs at random heights so the plume reads as a tall column. Only near the camera. */
export function smokeColumn(S, x, y, z, size = 1.8) {
  const cam = S.ctx.camera.position, low = S.ctx.quality?.key === 'low', every = low ? 0.55 : 0.3;
  let acc = Math.random() * every;
  S.anims.push((dt) => {
    acc += dt;
    if (acc < every) return false;
    acc = 0;
    if (Math.hypot(cam.x - x, cam.z - z) > 120) return false;
    S.fx.smoke(x + (Math.random() - 0.5) * 1.2, y + Math.random() * 5, z + (Math.random() - 0.5) * 1.2, 1, size);
    return false;
  });
}

export function buildShards(S, p, rnd) {
  const gy = S.physics.heightAt(p.x, p.z);
  shardsAt(S, p.x, p.z, p.r || 4, p.n || 16, rnd, { height: p.height ?? 0.4 });
  if (p.smoke) smokeColumn(S, p.x, gy + (p.height ?? 0.4) + 0.3, p.z);
}
