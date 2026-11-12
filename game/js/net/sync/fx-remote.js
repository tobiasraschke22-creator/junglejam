// Anzeige eines Schusses eines entfernten Spielers: Muendungsfeuer, Ton, Leuchtspur, Kuenstler-Hoerereignis fuer Bots.
// Kein Schaden hier: Treffer berechnet allein der Host (host.js / claim.js).
import * as THREE from 'three';
import { WEAPONS } from '../../config.js';
import { isWeaponId } from './protocol.js';

const ok = (a) => Array.isArray(a) && a.length === 3 && a.every((v) => typeof v === 'number' && isFinite(v));

export function shotMessage(id, weapon, origin, dir) {
  const r = (v) => Math.round(v * 100) / 100;
  return { id, w: weapon, o: [r(origin.x), r(origin.y), r(origin.z)], d: [r(dir.x * 1000) / 1000, r(dir.y * 1000) / 1000, r(dir.z * 1000) / 1000] };
}

export function playRemoteShot(ctx, actor, msg) {
  if (!isWeaponId(msg.w)) return false;
  const w = WEAPONS[msg.w];
  if (!w ||!actor || !ok(msg.o) || !ok(msg.d)) return false;
  const o = new THREE.Vector3(msg.o[0], msg.o[1], msg.o[2]);
  const d = new THREE.Vector3(msg.d[0], msg.d[1], msg.d[2]);
  if (d.lengthSq() < 0.5) return false;
  d.normalize();
  actor.body?.kick?.(0.7);
  const fx = ctx.weapons && ctx.weapons.fx;
  if (fx) {
    fx.worldFlash(o, 0.6 * (w.flashMul || 1));
    if (!w.projectile && !w.noTracer) {
      const hit = ctx.physics.raycast(o, d, Math.min(w.range || 100, 220), { ignore: actor });
      const end = hit ? hit.point : o.clone().addScaledVector(d, Math.min(w.range || 100, 220));
      fx.tracer(o, end, 420, 0.018);
    }
  }
  if (ctx.audio) ctx.audio.play(w.sound || msg.w, o, w.soundVol ? { volume: w.soundVol } : undefined);
  ctx.events.emit('shot', { shooter: actor, weapon: msg.w, origin: o, dir: d.clone(), hear: w.hearMul || 1 });
  return true;
}
