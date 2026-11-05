// Memory grid (Ausbaustufe 9 E2): per round, a coarse grid (8 m cells) holding for each team
//   danger   - where members of that team were hit or killed
//   presence - where that team saw / heard / was shot by enemies
// Values fade lazily: every cell stores value + time of its last change, a read applies exp(-age / tau).
// Danger is gone after ~120 s, presence after ~75 s. Reset on 'matchStart'. Off with ?aimem=0 (S.memory = null).
import { params } from '../settings.js';

export const CELL = 8;
const TAU_DANGER = 40, TAU_PRESENCE = 25, CAP = 4;
const ti = (team) => (team === 'A' ? 0 : 1);

export function memoryEnabled() { return params.get('aimem') !== '0'; }

export function createMemory(S) {
  const half = S.nav.half, n = Math.ceil((half * 2) / CELL);
  const mk = () => ({ v: new Float32Array(n * n), t: new Float32Array(n * n) });
  const danger = [mk(), mk()], presence = [mk(), mk()];
  const index = (x, z) => {
    const ix = Math.floor((x + half) / CELL), iz = Math.floor((z + half) / CELL);
    return ix < 0 || iz < 0 || ix >= n || iz >= n ? -1 : iz * n + ix;
  };
  const read = (L, i, tau) => (L.v[i] > 0.001 ? L.v[i] * Math.exp(-(S.time - L.t[i]) / tau) : 0);
  const put = (L, x, z, w, tau) => {
    const i = index(x, z);
    if (i < 0) return;
    L.v[i] = Math.min(CAP, read(L, i, tau) + w); L.t[i] = S.time;
  };

  const mem = {
    n, half,
    addDanger(team, x, z, w) { put(danger[ti(team)], x, z, w, TAU_DANGER); },
    addPresence(team, x, z, w) { put(presence[ti(team)], x, z, w, TAU_PRESENCE); },
    /** Danger for `team` members at (x,z) (0..4). */
    danger(team, x, z) { const i = index(x, z); return i < 0 ? 0 : read(danger[ti(team)], i, TAU_DANGER); },
    /** Enemy presence known to `team` at (x,z) (0..4). */
    presence(team, x, z) { const i = index(x, z); return i < 0 ? 0 : read(presence[ti(team)], i, TAU_PRESENCE); },
    /**
     * Strongest remembered enemy spot for `team` between minR and maxR metres from (x,z); writes {x,z,v} into out.
     * Value = presence + 0.5 * danger, discounted by distance. Returns false if nothing is above 0.6.
     */
    hottest(team, x, z, minR, maxR, out) {
      const k = ti(team), pL = presence[k], dL = danger[k];
      const x0 = Math.max(0, Math.floor((x - maxR + half) / CELL)), x1 = Math.min(n - 1, Math.floor((x + maxR + half) / CELL));
      const z0 = Math.max(0, Math.floor((z - maxR + half) / CELL)), z1 = Math.min(n - 1, Math.floor((z + maxR + half) / CELL));
      let best = 0.6, found = false;
      for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
        const i = iz * n + ix;
        if (pL.v[i] + dL.v[i] < 0.6) continue;
        const cx = -half + (ix + 0.5) * CELL, cz = -half + (iz + 0.5) * CELL;
        const d = Math.hypot(cx - x, cz - z);
        if (d < minR || d > maxR) continue;
        const v = (read(pL, i, TAU_PRESENCE) + 0.5 * read(dL, i, TAU_DANGER)) / (1 + d / 60);
        if (v > best) { best = v; out.x = cx; out.z = cz; out.v = v; found = true; }
      }
      return found;
    },
    reset() { for (const L of [...danger, ...presence]) { L.v.fill(0); L.t.fill(0); } },
    /** Test / report: sum of all remembered values of the layer (now) -> cells above 0.05. */
    cells(kind, team) {
      const L = (kind === 'danger' ? danger : presence)[ti(team)], tau = kind === 'danger' ? TAU_DANGER : TAU_PRESENCE;
      let c = 0;
      for (let i = 0; i < n * n; i++) if (read(L, i, tau) > 0.05) c++;
      return c;
    },
  };

  const ev = S.ctx.events, ok = (a, t) => a && t && a !== t && a.team !== t.team;
  ev.on('matchStart', () => mem.reset());
  ev.on('damage', (e) => {                       // victim's team: danger here, enemy presence where the shot came from
    const t = e.target, a = e.attacker;
    if (!ok(a, t) || !t.position) return;
    mem.addDanger(t.team, t.position.x, t.position.z, 0.5);
    mem.addPresence(t.team, a.position.x, a.position.z, 0.8);
  });
  ev.on('kill', (e) => {
    const v = e.victim, k = e.killer;
    if (!v || !v.position) return;
    mem.addDanger(v.team, v.position.x, v.position.z, 1.5);
    if (ok(k, v)) mem.addPresence(v.team, k.position.x, k.position.z, 1);
  });
  return mem;
}
