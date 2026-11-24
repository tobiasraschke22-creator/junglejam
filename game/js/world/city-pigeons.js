// Berlin pigeons: ONE InstancedMesh (tiny merged body + wings, vertex colours). They peck around on the big squares and
// flee when somebody runs / walks close, shoots or blows something up nearby, then glide back down to the square.
// Not created on quality "low". CPU: a few dozen matrix writes per frame.
import * as THREE from 'three';
import { isHigh } from './qtier.js';
import { CITY } from './layout.js';

function pigeonGeometry() {
  const parts = [];
  const add = (g, col, m) => { g = g.toNonIndexed(); g.applyMatrix4(m); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set(col, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); parts.push(g); };
  const M = new THREE.Matrix4();
  add(new THREE.SphereGeometry(0.1, 6, 4), [0.42, 0.44, 0.5], M.clone().makeScale(1, 0.85, 1.7));
  add(new THREE.SphereGeometry(0.055, 5, 3), [0.3, 0.36, 0.42], M.clone().makeTranslation(0, 0.1, -0.17));
  const wing = new THREE.PlaneGeometry(0.46, 0.2); wing.rotateX(-Math.PI / 2);
  add(wing, [0.32, 0.33, 0.38], M.clone().makeTranslation(0, 0.07, 0.02));
  const n = parts.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of parts) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

export function createPigeons(ctx) {
  const q = ctx.quality;
  if (q.key === 'low') return null;
  const squares = CITY.SQUARES.filter((s) => s.cx !== undefined && Math.abs(s.cz) < 70);   // the two big squares
  if (!squares.length) return null;
  const N = isHigh(q) ? 24 : 16;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(pigeonGeometry(), mat, N);
  mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false; mesh.name = 'pigeons';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  ctx.scene.add(mesh);

  const phys = ctx.physics, sc = 1.4;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const free = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _s = new THREE.Vector3(sc, sc, sc), _m = new THREE.Matrix4();
  const spot = (sq) => {
    for (let k = 0; k < 8; k++) {
      const x = rnd(sq.x0 + 4, sq.x1 - 4), z = rnd(sq.z0 + 4, sq.z1 - 4), h = phys.heightAt(x, z);
      if (!phys.overlapSphere(x, h + 0.3, z, 0.5).length) return { x, z };
    }
    return { x: sq.cx, z: sq.cz };
  };
  const P = [];
  for (let i = 0; i < N; i++) {
    const sq = squares[i % squares.length], s = spot(sq);
    P.push({ sq, x: s.x, z: s.z, y: phys.heightAt(s.x, s.z) + 0.1, st: 0, yaw: rnd(0, 6.28), t: rnd(0, 5), vx: 0, vz: 0, fly: 0, peck: rnd(0, 3), hold: rnd(0, 2), ground: 0 });
  }
  const scare = (x, z, r, shock) => {
    for (const p of P) {
      if (p.st !== 0 && p.st !== 3) continue;
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
      if (d > r) continue;
      const l = d || 1, a = Math.atan2(dz, dx) + rnd(-0.6, 0.6);
      p.st = 1; p.t = 0; p.fly = rnd(2.2, 4) + shock; p.vx = Math.cos(a) * rnd(4.5, 6.5); p.vz = Math.sin(a) * rnd(4.5, 6.5); p.yaw = Math.atan2(-p.vx, -p.vz);
      void l;
    }
  };
  ctx.events.on('shot', (e) => { if (e.origin) scare(e.origin.x, e.origin.z, 20, 0.5); });
  ctx.events.on('explosion', (e) => { if (e.position) scare(e.position.x, e.position.z, 45, 1.5); });

  let tCheck = 0;
  function write(i, p, pitch, roll) {
    _e.set(pitch, p.yaw, roll); _q.setFromEuler(_e); free.set(p.x, p.y, p.z);
    _m.compose(free, _q, _s); mesh.setMatrixAt(i, _m);
  }
  return {
    update(dt) {
      tCheck -= dt;
      if (tCheck <= 0) {
        tCheck = 0.15;
        for (const a of ctx.match.actors) {
          if (!a.alive) continue;
          const sp = Math.hypot(a.velocity.x, a.velocity.z);
          const r = sp > 3.2 ? 8 : sp > 0.4 ? 3 : 1.6;
          if (Math.abs(a.position.z) < 82) scare(a.position.x, a.position.z, a.vehicle ? 14 : r, 0);
        }
      }
      for (let i = 0; i < N; i++) {
        const p = P[i];
        p.t += dt;
        if (p.st === 0) {                       // on the ground: wander + peck
          p.hold -= dt;
          if (p.hold <= 0) { p.hold = rnd(0.8, 3); p.yaw += rnd(-1.5, 1.5); p.walk = Math.random() < 0.5 ? rnd(0.15, 0.5) : 0; }
          const w = p.walk || 0;
          if (w) {
            const nx = p.x - Math.sin(p.yaw) * w * dt, nz = p.z - Math.cos(p.yaw) * w * dt;
            if (nx > p.sq.x0 + 3 && nx < p.sq.x1 - 3 && nz > p.sq.z0 + 3 && nz < p.sq.z1 - 3) { p.x = nx; p.z = nz; } else p.yaw += Math.PI * 0.7;
          }
          p.peck += dt * (w ? 2.5 : 4);
          const pk = Math.max(0, Math.sin(p.peck * 3.1)) * (w ? 0.2 : 0.55);
          write(i, p, pk, 0);
        } else if (p.st === 1) {                // flee: climb, flap
          p.x += p.vx * dt; p.z += p.vz * dt; p.y += 3.8 * dt;
          if (p.y > phys.heightAt(p.x, p.z) + 11) p.y -= 3.8 * dt * 0.7;
          p.vx *= 1 - 0.1 * dt; p.vz *= 1 - 0.1 * dt;
          write(i, p, -0.25, Math.sin(p.t * 34) * 0.9);
          if (p.t > p.fly) { const s = spot(p.sq); p.tx = s.x; p.tz = s.z; p.st = 3; p.t = 0; }
        } else {                                // glide back to a free spot on the square
          const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz) || 1, g = phys.heightAt(p.tx, p.tz) + 0.1;
          const v = Math.min(5.5, 1 + d * 0.8);
          p.x += (dx / d) * v * dt; p.z += (dz / d) * v * dt;
          p.yaw = Math.atan2(-dx, -dz);
          p.y = Math.max(g, p.y - Math.min(3, (p.y - g) * 0.9 + 0.4) * dt);
          write(i, p, 0.2, Math.sin(p.t * 30) * (d > 1.5 ? 0.8 : 0.3));
          if (d < 0.4 && p.y <= g + 0.02) { p.st = 0; p.hold = rnd(0.5, 2); p.walk = 0; }
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
