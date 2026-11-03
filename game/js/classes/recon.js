// Recon: mark enemies inside a cone in front of the spotter for SPOT.time seconds (minimap + HUD diamonds, bots react).
import * as THREE from 'three';
import { SPOT } from './defs.js';

const _eye = new THREE.Vector3(), _head = new THREE.Vector3(), _v = new THREE.Vector3();

export function spotCone(ctx, spotter, origin, dir, halfAngle) {
  const cosA = Math.cos(halfAngle);
  let n = 0;
  const S = ctx.ai && ctx.ai.S;
  for (const e of ctx.match.actors) {
    if (!e.alive || e.team === spotter.team) continue;
    e.headCenter(_head);
    _v.subVectors(_head, origin);
    const d = _v.length();
    if (d > SPOT.range || d < 1) continue;
    if (_v.dot(dir) / d < cosA) continue;
    if (!ctx.physics.lineOfSight(origin, _head)) continue;
    e.spottedUntil = ctx.time + SPOT.time;
    e.spottedBy = spotter.team;
    n++;
    if (S && S.shareContact) S.shareContact(spotter, e);          // team mates nearby turn towards the contact
  }
  return n;
}

export function playerSpot(ctx, pl) {
  const cam = ctx.camera;
  _eye.copy(cam.position);
  const dir = cam.getWorldDirection(new THREE.Vector3());
  return spotCone(ctx, pl, _eye, dir, cam.fov < 40 ? SPOT.zoomHalfAngle : SPOT.halfAngle);
}

export function botSpot(ctx, bot) {
  bot.eyePosition(_eye);
  return spotCone(ctx, bot, _eye, bot.forward(new THREE.Vector3()), SPOT.halfAngle);
}
