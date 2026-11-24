// Player as jeep passenger: first-person from the passenger seat, free mouse look (no weapon, like every vehicle seat of the player).
import * as THREE from 'three';

const _q = new THREE.Quaternion(), _o = new THREE.Vector3(), _e = new THREE.Vector3();
const PASS_OFF = [0.45, 0.05, 0.3];
const MAX_PITCH = 1.3;

export function drivePassenger(ctx, v, pl, inp) {
  const b = v.body.position, q = v.body.quaternion;
  _q.set(q.x, q.y, q.z, q.w);
  _o.set(PASS_OFF[0], PASS_OFF[1], PASS_OFF[2]).applyQuaternion(_q);
  pl.position.set(b.x + _o.x, b.y + _o.y - 0.35, b.z + _o.z);
  pl.velocity.set(v.body.velocity.x, v.body.velocity.y, v.body.velocity.z);
  pl.onGround = true; pl.inWater = false; pl.height = 1.3; pl.crouching = true;
  pl.yaw -= inp.lookX;
  pl.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pl.pitch + inp.lookY));
  if (v.model.passenger) v.model.passenger.visible = false;
  const cam = ctx.camera;
  pl.eyePosition(_e);
  cam.position.copy(_e);
  cam.rotation.set(pl.pitch, pl.yaw, 0, 'YXZ');
  cam.updateMatrixWorld();
  if (ctx.audio) ctx.audio.engine('jeep' + v.id, v.rpm, v.load || 0, 0.7);
}
