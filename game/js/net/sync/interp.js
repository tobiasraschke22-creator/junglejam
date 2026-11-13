// Pufferspeicher fuer entfernte Posen: spielt sie INTERP_DELAY Sekunden verzoegert ab und mischt zwischen zwei Staenden.
import { INTERP_DELAY } from './protocol.js';

const MAX = 24;
const lerp = (a, b, k) => a + (b - a) * k;
const lerpAngle = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export class PoseBuffer {
  constructor() { this.list = []; }
  clear() { this.list.length = 0; }
  get ready() { return this.list.length > 0; }
  /** pose = unpackPose(...); t = Empfangszeit in Sekunden (lokale Uhr). */
  push(t, pose) {
    const L = this.list;
    if (L.length && t <= L[L.length - 1].t) t = L[L.length - 1].t + 0.001;
    // Paketluecke > INTERP_DELAY: letzten Stand bis kurz vor dem neuen halten, damit die Figur ueber INTERP_DELAY angleicht statt zu springen
    if (L.length && t - L[L.length - 1].t > INTERP_DELAY) L.push({ t: t - INTERP_DELAY, p: L[L.length - 1].p });
    L.push({ t, p: pose });
    while (L.length > MAX) L.shift();       // Halte-Eintrag + Pose koennen zwei Plaetze belegen: sonst waechst der Puffer bei seltenen Posen
  }
  /** Pose zur Zeit `now` - INTERP_DELAY in `out` (neues Objekt, wenn keines uebergeben wird). null = noch nichts empfangen. */
  sample(now, out = {}) {
    const L = this.list;
    if (!L.length) return null;
    const t = now - INTERP_DELAY;
    let i = L.length - 1;
    while (i > 0 && L[i - 1].t > t) i--;       // L[i-1].t <= t < L[i].t  (oder i = 0)
    const b = L[i], a = i > 0 ? L[i - 1] : b;
    let k = b === a ? 1 : (t - a.t) / (b.t - a.t);
    k = k < 0 ? 0 : k > 1 ? 1 : k;
    if (t > b.t) k = 1;
    const P = a.p, Q = b.p;
    out.x = lerp(P.x, Q.x, k); out.y = lerp(P.y, Q.y, k); out.z = lerp(P.z, Q.z, k);
    out.yaw = lerpAngle(P.yaw, Q.yaw, k); out.pitch = lerp(P.pitch, Q.pitch, k);
    out.vx = Q.vx; out.vy = Q.vy; out.vz = Q.vz;
    out.h = lerp(P.h, Q.h, k);
    out.crouch = Q.crouch; out.sprint = Q.sprint; out.ground = Q.ground; out.aim = Q.aim; out.reload = Q.reload; out.weapon = Q.weapon;
    // Teleport (Respawn): nicht ueber die Karte gleiten
    if (Math.hypot(Q.x - P.x, Q.z - P.z) > 25) { out.x = Q.x; out.y = Q.y; out.z = Q.z; }
    return out;
  }
}
