// Liegende Haltung für BotBody: der ganze Körper kippt nach vorn, Kopf und Waffe bleiben nach vorn gerichtet, Beine leicht gespreizt.
// b.proneW 0..1 (weich). tiltProne() nach den übrigen Posen, proneWeapon() in body-arms.js vor der Handführung.
import { clamp, lerp } from './body-anim.js';

const TIP = Math.PI / 2 - 0.06, ARCH = 0.34, BACK = 1.5;   // Kippwinkel, Rumpf angehoben, Kopf bleibt über dem Standpunkt

export function tiltProne(b, moving) {
  const w = b.proneW;
  b.tilt.rotation.x = -TIP * w;
  b.tilt.position.set(0, 0.17 * w, BACK * w);
  if (w < 0.001) return;
  const crawl = Math.sin(b.phase * 1.6) * moving;
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1, k = Math.max(0, s * crawl);
    b.thigh[i].rotation.set(lerp(b.thigh[i].rotation.x, 0.08 + 0.35 * k, w), 0, lerp(b.thigh[i].rotation.z, s * (0.2 + 0.35 * k), w));
    b.shin[i].rotation.x = lerp(b.shin[i].rotation.x, -0.1 - 0.75 * k, w);
    b.ankle[i].rotation.set(lerp(b.ankle[i].rotation.x, -0.75, w), 0, 0);
  }
  b.hips.position.x *= 1 - w;
  b.hips.rotation.z = lerp(b.hips.rotation.z, crawl * 0.12, w);
  b.spine.rotation.x = lerp(b.spine.rotation.x, ARCH, w);
}

export function proneWeapon(b, wp, pitch) {
  const w = b.proneW;
  wp.rotation.x = lerp(wp.rotation.x, TIP - ARCH + clamp(pitch, -0.3, 0.5) + b.recoil * 0.05, w);
  wp.position.y = lerp(wp.position.y, 0.5, w);
  wp.position.z = lerp(wp.position.z, -0.06 + b.recoil * 0.02, w);
}
