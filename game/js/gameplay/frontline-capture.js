// Eroberungsleiste eines Stützpunkts (Frontlinie E3). Zahlen: FRONTLINE.posts in frontline-rules.js.
// post = { id, x, y, z, owner: 'A'|'B'|null, progress -1..1 (+ = Team A), contested, count {A,B}, held (s voll gehalten) }.
// Die Leiste füllt sich Richtung des Teams mit MEHR Leuten im Radius (Tempo nach Unterschied, höchstens maxRate);
// bei Gleichstand mit Leuten beider Teams (umkämpft) bleibt sie stehen; ohne Leute läuft sie langsam zum Besitzer zurück.
import { FRONTLINE } from './frontline-rules.js';

const R = FRONTLINE.posts;

/** Steht der Akteur im Eroberungsradius (waagrecht) und in der Höhenspanne des Stützpunkts? */
export function insidePost(post, a) {
  return Math.hypot(a.position.x - post.x, a.position.z - post.z) <= R.radius && Math.abs(a.position.y - post.y) <= R.height;
}

/** Zählt die Lebenden im Radius, bewegt die Leiste und meldet Besitzerwechsel. Gibt 'captured' | 'neutral' | null zurück. */
export function updatePost(post, dt, actors, events) {
  post.count.A = 0; post.count.B = 0;
  for (const a of actors) if (a.alive && insidePost(post, a)) post.count[a.team]++;
  const diff = post.count.A - post.count.B;
  post.contested = post.count.A > 0 && post.count.B > 0;
  const before = post.progress;
  if (diff !== 0) {
    const rate = Math.min(R.maxRate, Math.abs(diff)) / R.captureTime;
    post.progress = Math.max(-1, Math.min(1, post.progress + Math.sign(diff) * rate * dt));
  } else if (!post.contested) {
    const target = post.owner === 'A' ? 1 : post.owner === 'B' ? -1 : 0;   // ohne Leute: zurück zum Besitzer (oder neutral)
    const d = target - post.progress;
    post.progress += Math.sign(d) * Math.min(Math.abs(d), R.regen * dt);
  }
  let result = null;
  if (post.owner === 'A' && before > 0 && post.progress <= 0) { post.owner = null; result = 'neutral'; events.emit('flagNeutral', { flag: post, lostBy: 'A' }); }
  if (post.owner === 'B' && before < 0 && post.progress >= 0) { post.owner = null; result = 'neutral'; events.emit('flagNeutral', { flag: post, lostBy: 'B' }); }
  if (post.owner !== 'A' && post.progress >= 1) { post.owner = 'A'; result = 'captured'; events.emit('flagCaptured', { flag: post, team: 'A' }); }
  if (post.owner !== 'B' && post.progress <= -1) { post.owner = 'B'; result = 'captured'; events.emit('flagCaptured', { flag: post, team: 'B' }); }
  // Sekunden, die der Besitzer die Leiste voll und unumkämpft hält (Bedingung für den vorderen Spawn)
  const full = post.owner && Math.abs(post.progress) >= 0.999 && !post.contested;
  post.held = full ? post.held + dt : 0;
  return result;
}
