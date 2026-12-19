// Cheap contact shadows for low + medium (no sun-shadow cost there): one InstancedMesh with a soft radial gradient,
// one draw call for every bot, the player's vehicle and all vehicles. Actors/vehicles are read lazily from ctx.
import * as THREE from 'three';

const MAX_DYN = 40, MAX_STATIC = 64, MAX = MAX_DYN + MAX_STATIC;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _yaw = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _e = new THREE.Euler();

function blobTexture() {
  const n = 64, d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const r = Math.hypot((x + 0.5) / n - 0.5, (y + 0.5) / n - 0.5) * 2;
    const a = Math.pow(Math.max(0, 1 - r), 2.3)   // softer falloff: no visible edge;
    const i = (y * n + x) * 4;
    d[i] = d[i + 1] = d[i + 2] = 0; d[i + 3] = Math.round(a * 255);
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

export function createBlobShadows(ctx) {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: blobTexture(), transparent: true, opacity: ctx.settings?.timeOfDay === 'night' ? 0.4 : 0.55, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX);
  mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.count = 0;
  mesh.name = 'blobshadows';
  ctx.scene.add(mesh);
  const cam = ctx.camera.position;
  let t = 0, stat = [];
  const put = (i, x, y, z, sx, sz, yaw) => {
    _yaw.setFromAxisAngle(_up, yaw);
    _m.compose(_p.set(x, y, z), _yaw, _s.set(sx, 1, sz));
    mesh.setMatrixAt(i, _m);
  };

  return {
    /** Fixed soft blobs [{x, z, sx, sz, yaw}] (parked cars, benches): sx along the local x axis, yaw as the prop rotation. */
    setStatic(list) { stat = list.map((b) => ({ ...b, y: ctx.physics.heightAt(b.x, b.z) + 0.04 })); },
    update(dt) {
      t += dt;
      if (t < 1 / 30) return; // 30 Hz is plenty for a soft blob
      t = 0;
      const P = ctx.physics, H = (x, z) => P.heightAt(x, z);
      let n = 0;
      const actors = ctx.match?.actors;
      if (actors) {
        for (const a of actors) {
          if (n >= MAX_DYN - 8) break;
          if (!a.alive || a.isPlayer && !a.vehicle) continue;
          if (a.vehicle) continue;
          const p = a.position;
          const dx = p.x - cam.x, dz = p.z - cam.z;
          if (dx * dx + dz * dz > 3600) continue; // 60 m
          const gy = a.onGround ? p.y : H(p.x, p.z);
          const air = Math.max(0, p.y - gy), k = Math.max(0.4, 1 - air * 0.25);
          const w = (a.crouching ? 1.15 : 1.0) * k;
          put(n++, p.x, gy + 0.05, p.z, w*.84, w*1.12, a.yaw||0);
          if(n<=MAX_DYN-10 && dx*dx+dz*dz<169 && air<.15 && ctx.quality.key!=='low'){
            const yaw=a.yaw||0;
            for(const sign of [-1,1])put(n++,p.x+sign*.14*Math.cos(yaw),gy+.045,p.z-sign*.14*Math.sin(yaw),.34,.57,yaw);
          }
        }
      }
      const vl = ctx.vehicles?.list;
      if (vl) {
        for (const v of vl) {
          if (n >= MAX_DYN) break;
          if (!v.body || v.wreck) continue;
          const b = v.body.position, q = v.body.quaternion;
          const dx = b.x - cam.x, dz = b.z - cam.z;
          if (dx * dx + dz * dz > 14400) continue;
          _q.set(q.x, q.y, q.z, q.w);
          _e.setFromQuaternion(_q, 'YXZ');
          if ((v.isHeli || v.isJet) && v.agl > 20) continue;
          const tank = !!v.isTank;
          put(n++, b.x, H(b.x, b.z) + 0.05, b.z, tank ? 4.6 : 3.0, tank ? 8.2 : 5.2, _e.y);
        }
      }
      let ns = 0;   // parked cars / benches: nearest first-come, only within 70 m
      for (const b of stat) {
        if (ns >= MAX_STATIC) break;
        const dx = b.x - cam.x, dz = b.z - cam.z;
        if (dx * dx + dz * dz > 4900) continue;
        put(n++, b.x, b.y, b.z, b.sx, b.sz, b.yaw); ns++;
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
