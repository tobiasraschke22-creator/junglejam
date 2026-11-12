// Host: prueft eine Treffer-Meldung eines Gastes und wendet den Schaden ueber ctx.match.applyDamage an (einzige Stelle fuer Gast-Schaden).
import * as THREE from 'three';
import { WEAPONS } from '../../config.js';
import { claimCap } from './protocol.js';

const MAX_RATE_PER_S = 60;   // Treffer-Meldungen pro Gast und Sekunde (Schrotflinte, Maschinenwaffen)

/** Gibt den angewendeten Schaden zurueck (0 = abgelehnt). */
export function applyClaim(S, peerId, msg, guest) {
  const { ctx, reg } = S;
  const att = guest && guest.avatar;
  if (!att || !att.alive || !msg) return 0;
  const now = S.now();
  if (now - guest.rateT > 1) { guest.rateT = now; guest.rateN = 0; }
  if (++guest.rateN > MAX_RATE_PER_S) return 0;

  const target = typeof msg.id === 'string' ? reg.get(msg.id) : null;
  if (!target || !target.alive) return 0;
  const byMe = msg.at === 1;                 // 1 = der Gast hat geschossen/geworfen, 0 = Umgebung (Sturz, Feuer ...)
  if (!byMe && target !== att) return 0;     // Umgebungsschaden darf nur den Gast selbst treffen
  let amount = Number(msg.a);
  if (!isFinite(amount) || amount <= 0) return 0;
  const cap = claimCap(msg.w, !!msg.ex, byMe);
  if (!(cap > 0)) return 0;                  // unbekannte Waffen-/Quellen-Kennung wird abgelehnt
  amount = Math.min(amount, cap);

  const w = Object.prototype.hasOwnProperty.call(WEAPONS, msg.w) ? WEAPONS[msg.w] : null;
  if (byMe && target !== att && w && w.range && !msg.ex) {
    const d = Math.hypot(att.position.x - target.position.x, att.position.z - target.position.z);
    if (d > w.range * 1.3 + 3) return 0;     // weiter weg als die Waffe reicht
  }
  const dir = Array.isArray(msg.d) && msg.d.length === 3 && msg.d.every(isFinite) ? new THREE.Vector3(msg.d[0], msg.d[1], msg.d[2]) : null;
  return ctx.match.applyDamage(target, amount, byMe ? att : null, { weapon: msg.w, headshot: !!msg.hs, explosive: !!msg.ex, dir });
}
