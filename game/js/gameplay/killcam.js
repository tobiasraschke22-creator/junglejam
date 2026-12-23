// Todeskamera: nach dem Umfallen blickt die Kamera dem Schützen über die Schulter auf die Stelle, an der du gefallen bist (danach Zuschauerblick).
// player.updateDeathCam ruft drive(); die Karte dazu (Waffe, Entfernung, Restleben) zeichnet ui/death-card.js aus `info`. Klick überspringt.
import * as THREE from 'three';

export const KILLCAM = { from: 0.75, to: 3.1 };   // Sekunden nach dem Tod
const _want = new THREE.Vector3(), _look = new THREE.Vector3(), _head = new THREE.Vector3(), _dir = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
const BACK = { heli: 15, jet: 20, tank: 10 };

export function createKillcam(ctx) {
  const K = { active: false, info: null };
  const dead = new THREE.Vector3();
  let killer = null, given = 0, skipped = false, prevFire = true, fresh = true, lastTaken = null;

  ctx.events.on('damage', ({ target, attacker, amount }) => {
    const p = ctx.player;
    if (!p || !attacker || attacker === target) return;
    if (target === p) { if (attacker !== lastTaken) { lastTaken = attacker; given = 0; } }
    else if (attacker === p && target === lastTaken) given += amount;
  });
  ctx.events.on('kill', ({ killer: k, victim, weapon, headshot }) => {
    if (victim !== ctx.player) return;
    killer = k && k !== victim ? k : null;
    dead.copy(victim.position); dead.y += 0.9;
    skipped = false; prevFire = true; fresh = true;
    K.info = killer && { killer, weapon, headshot, dist: killer.position.distanceTo(victim.position), given: lastTaken === killer ? Math.round(given) : 0 };
  });
  const stop = () => { K.active = false; };
  ctx.events.on('spawn', ({ actor }) => { if (actor === ctx.player) { stop(); K.info = null; killer = lastTaken = null; given = 0; } });

  /** true = Kamera gesetzt. */
  K.drive = (pl, dt) => {
    const fire = ctx.input.state.fire, press = fire && !prevFire;
    prevFire = fire;
    if (ctx.opts?.killCam === false || !killer || skipped || ctx.match.over || pl.deathTime < KILLCAM.from) { stop(); return false; }
    // kurz vor dem Einsatz lohnt kein zweiter Kamerawechsel mehr
    if (press || !killer.alive || (pl.deathTime > KILLCAM.to && pl.respawnTimer > 1.2)) { skipped = true; stop(); return false; }
    K.active = true;
    const cam = ctx.camera, v = killer.vehicle, back = v ? BACK[v.kind] || 8 : 2.6, up = v ? back * 0.35 : 0.35;
    if (v) { _head.copy(killer.position); _head.y += 1.6; } else killer.eyePosition(_head);
    _dir.subVectors(dead, _head);
    if (_dir.lengthSq() < 4) _dir.set(-Math.sin(killer.yaw), 0, -Math.cos(killer.yaw));
    _dir.normalize();
    const side = v ? 0 : 0.75, flat = Math.hypot(_dir.x, _dir.z) || 1;
    _want.copy(_head).addScaledVector(_dir, -back);
    _want.x += -_dir.z / flat * side; _want.z += _dir.x / flat * side; _want.y += up;
    // Wand zwischen Schütze und Kamera: näher heran
    _look.subVectors(_want, _head);
    const len = _look.length(), hit = ctx.physics.raycast(_head, _look.divideScalar(len), len + 0.25, { terrain: true, colliders: true, actors: false });
    if (hit && !v) _want.copy(_head).addScaledVector(_look, Math.max(0.3, hit.distance - 0.25));
    _want.y = Math.max(_want.y, ctx.physics.heightAt(_want.x, _want.z) + 0.4);
    _m.lookAt(_want, dead, cam.up);
    _q.setFromRotationMatrix(_m);
    const k = fresh ? 1 : 1 - Math.exp(-dt * 10);
    cam.position.lerp(_want, k);
    cam.quaternion.slerp(_q, k);
    fresh = false;
    return true;
  };
  /** Stelle des Todes im Bild (für die Markierung) oder null. */
  K.mark = (out) => {
    if (!K.active) return null;
    ctx.camera.updateMatrixWorld();
    return out.copy(dead).project(ctx.camera);
  };
  return K;
}
