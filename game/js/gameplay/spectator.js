// Spectator camera after the death cam: the dead player watches living teammates through their eyes.
// Left / right mouse button or the arrow keys (A / D) switch. player.updateDeathCam hands the camera to drive().
import * as THREE from 'three';

export const SPECTATE = { after: 1.8 };      // seconds of death cam before the spectator view starts
const _p = new THREE.Vector3();

export function createSpectator(ctx, ui) {
  const S = { target: null, active: false };
  let prevFire = false, prevAim = false, prevX = 0;

  const mates = () => ctx.match.actors.filter((a) => a.alive && a.team === ctx.player.team && a !== ctx.player);

  /** Switch to the next (dir 1) or previous (dir -1) living teammate; returns the new target or null. */
  S.cycle = (dir = 1) => {
    const list = mates();
    if (!list.length) return (S.target = null);
    const i = list.indexOf(S.target);
    S.target = list[(i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length)];
    return S.target;
  };

  /** Read the switch inputs once per frame (edges of fire / aim / left-right). */
  S.poll = () => {
    const st = ctx.input.state, p = ctx.player;
    const f = st.fire, a = st.aim, x = st.moveX;
    if (p && p.alive && S.active) S.stop();           // revived by a medic: no spawn event
    if (p && !p.alive && S.active) {
      if (f && !prevFire) S.cycle(1);
      else if (a && !prevAim) S.cycle(-1);
      else if (x > 0 && prevX <= 0) S.cycle(1);
      else if (x < 0 && prevX >= 0) S.cycle(-1);
    }
    prevFire = f; prevAim = a; prevX = x;
  };

  /** Called by Player.updateDeathCam. True = the spectator view set the camera. */
  S.drive = (pl, dt) => {
    if (ctx.match.over || pl.deathTime < SPECTATE.after || pl.respawnTimer < 0.25) { S.stop(); return false; }
    if (!S.target || !S.target.alive || S.target.team !== pl.team) { if (!S.cycle(1)) { S.stop(); return false; } }
    S.active = true;
    const t = S.target, cam = ctx.camera;
    t.eyePosition(_p);
    const k = 1 - Math.exp(-dt * 16);
    if (!S.fresh) { cam.position.copy(_p); S.fresh = true; } else cam.position.lerp(_p, k);
    let d = t.yaw - pl.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    pl.yaw += d * Math.min(1, dt * 14);
    pl.pitch += (t.pitch - pl.pitch) * Math.min(1, dt * 14);
    cam.rotation.set(pl.pitch, pl.yaw, 0, 'YXZ');
    ui.top(`ZUSCHAUER: ${t.name.toUpperCase()}  ·  Linksklick / Rechtsklick oder ← → wechseln`);
    return true;
  };

  S.stop = () => { if (S.active) ui.top(''); S.active = false; S.fresh = false; S.target = null; };
  ctx.events.on('spawn', ({ actor }) => { if (actor === ctx.player) S.stop(); });
  return S;
}
