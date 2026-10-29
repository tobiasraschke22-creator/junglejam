// Contextual knife melee: target search (range + cone + line of sight) and the strike itself.
import * as THREE from 'three';

const RANGE = 1.8;
const COS_CONE = Math.cos((35 * Math.PI) / 180);
const _eye = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _chest = new THREE.Vector3();
const _to = new THREE.Vector3();
const _tf = new THREE.Vector3();

export function createMelee(ctx, fx) {
  const play = (n, p, o) => { if (ctx.audio) ctx.audio.play(n, p, o); };

  /** Nearest living enemy in front of the player (or null). */
  function find(pl) {
    pl.eyePosition(_eye);
    _fwd.set(0, 0, -1).applyQuaternion(ctx.camera.quaternion);
    let best = null, bestD = Infinity;
    for (const a of ctx.match.actors) {
      if (!a.alive || a.team === pl.team || a === pl) continue;
      _chest.set(a.position.x, a.position.y + a.height * 0.6, a.position.z);
      _to.subVectors(_chest, _eye);
      const d = _to.length();
      if (d > RANGE + a.radius || d < 1e-3) continue;
      if (_to.dot(_fwd) / d < COS_CONE) continue;
      if (!ctx.physics.lineOfSight(_eye, _chest)) continue;
      if (d < bestD) { bestD = d; best = a; }
    }
    return best;
  }

  /** Apply the slash. Returns true when somebody was hit. */
  function strike(pl) {
    const t = find(pl);
    if (!t) return false;
    // from behind (attacker roughly behind the target's facing) = instant kill
    t.flatForward(_tf);
    _to.set(pl.position.x - t.position.x, 0, pl.position.z - t.position.z);
    const l = _to.length() || 1;
    const behind = (_tf.x * _to.x + _tf.z * _to.z) / l < -0.2;
    const dir = new THREE.Vector3(t.position.x - pl.position.x, 0, t.position.z - pl.position.z).normalize();
    ctx.match.applyDamage(t, behind ? 100 : 55, pl, { weapon: 'knife', headshot: false, dir });
    _chest.set(t.position.x, t.position.y + t.height * 0.6, t.position.z);
    _fwd.copy(dir).negate();
    fx.impact('flesh', _chest, _fwd, 0.1, false);
    play('knife_hit');
    return true;
  }

  return { find, strike, RANGE };
}
