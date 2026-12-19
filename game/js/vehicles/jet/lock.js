// Jet missile seeker (mixed into Jet): always on, a narrow cone around the nose. Air targets win over ground targets; after
// WEAPONS.jet_missile.guided.lock seconds the target counts as locked and the next missile homes on it. The target feels it
// (weapons/air-targets.js markLock -> its warning tone). Used by the player (drive.js) and later by bot pilots.
import { WEAPONS } from '../../config.js';
import { SEEKER } from './consts.js';
import { pickTarget, markLock } from '../../weapons/air-targets.js';

export class JetLock {
  /** Per frame while somebody flies. Returns the seeker state: 0 nothing, 1 searching, 2 locked. */
  seek(dt) {
    const S = this.lockS, ctx = this.ctx;
    if (this.dead || this.wreck || this.missileCount < 1 || this.agl < 3) { S.target = null; S.t = 0; return 0; }
    const t = pickTarget(ctx, this.body.position, this._fwdV, {
      team: this.team, range: SEEKER.range, rangeGround: SEEKER.rangeGround, cone: SEEKER.cone, coneKeep: SEEKER.coneKeep,
      current: S.target, air: true, ground: true, ignore: this.collider,
    });
    if (t !== S.target) { S.target = t; S.t = 0; }
    if (!t) return 0;
    S.t += dt;
    const locked = S.t >= WEAPONS.jet_missile.guided.lock;
    markLock(ctx, t, locked ? 2 : 1);
    return locked ? 2 : 1;
  }

  /** The locked target for the missile fired now (the lock restarts), or null for a dumb-fire. */
  takeLock() {
    const S = this.lockS;
    if (!S.target || S.target.dead || S.t < WEAPONS.jet_missile.guided.lock) return null;
    S.t = 0;
    return S.target;
  }
}
