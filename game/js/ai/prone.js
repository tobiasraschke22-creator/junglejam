// Bots legen sich hin: ruhiger zielen und schwerer zu treffen, wenn sie weit weg vom Gegner stillstehen (Scharfschützen auch beim Warten).
// Nur auf dem Gelände (nicht in Häusern, auf Dächern oder im Wasser) und nur, wenn sie von unten noch freie Sicht haben.
import * as THREE from 'three';
import { PLAYER } from '../config.js';

const EYE = PLAYER.proneHeight - PLAYER.eyeOffset, CHECK = 0.6, KEEP = 2.5, LEGS = { terrain: false, actors: false };
const _a = new THREE.Vector3(), _b = new THREE.Vector3();

function wants(bot, e, seen, S) {
  const p = bot.position, ph = S.ctx.physics, sniper = bot.role === 'sniper';
  if (!sniper && (bot.id * 7) % 10 < 4) return false;                              // nicht jeder legt sich hin
  if (Math.abs(p.y - ph.heightAt(p.x, p.z)) > 0.3) return false;
  const sy = Math.sin(bot.yaw), cy = Math.cos(bot.yaw);                             // Platz für die Beine: ebener Boden, keine Wand dahinter
  if (Math.abs(ph.heightAt(p.x + sy * 1.3, p.z + cy * 1.3) - p.y) > 0.35) return false;
  if (ph.raycast(_a.set(p.x, p.y + 0.3, p.z), _b.set(sy, 0, cy), 1.5, LEGS)) return false;
  _a.set(p.x, p.y + EYE, p.z);
  if (e && seen) {
    if (bot.cs !== 0 || Math.hypot(e.position.x - p.x, e.position.z - p.z) < (sniper ? 25 : 34)) return false;
    _b.set(e.position.x, e.position.y + e.height * 0.55, e.position.z);
  } else {
    if (!sniper || bot.cs !== 0 || !(bot.holdT > 3)) return false;
    _b.set(p.x - Math.sin(bot.holdYaw) * 12, 0, p.z - Math.cos(bot.holdYaw) * 12);
    _b.y = ph.heightAt(_b.x, _b.z) + 1;
  }
  return ph.lineOfSight(_a, _b);
}

/** Nach der Entscheidung in brain.js think(): setzt bot.wantProne. */
export function proneStep(bot, e, seen, S) {
  const now = S.time;
  bot.wantProne = false;
  if (bot.wantSpeed > 0.1 || bot.throwT >= 0 || bot.rpgT > 0 || bot.inWater || !bot.onGround || bot.sideStepT > 0) { bot.proneUntil = 0; return; }
  if (now >= (bot.proneCheckT || 0)) {
    bot.proneCheckT = now + CHECK;
    if (wants(bot, e, seen, S)) bot.proneUntil = now + KEEP;
    else if (e && seen) bot.proneUntil = 0;                                        // Gegner nah oder Sicht verdeckt: aufstehen
  }
  bot.wantProne = now < (bot.proneUntil || 0);
}
