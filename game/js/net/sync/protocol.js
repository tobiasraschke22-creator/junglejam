// Nachrichten der Spiel-Synchronisation (Multiplayer E2). Alles laeuft ueber Room.send/broadcast aus ../transport.js.
// Host = Autoritaet: nur der Host berechnet Schaden, Tod und Respawn. Gaeste senden Pose, Schuesse und Treffer-Meldungen.
import { WEAPONS } from '../../config.js';

export const MSG = {
  ready: 's.ready',   // Host -> Gast: Host ist bereit (Gast antwortet mit hello)
  hello: 's.hello',   // Gast -> Host: bitte willkommen heissen
  welcome: 's.welcome', // Host -> Gast: { you, team, roster:[{id,team,name,alive,hp,k,d}], score, tl }
  join: 's.join',     // Host -> Gaeste: neuer Mitspieler { p: Roster-Eintrag }
  leave: 's.leave',   // Host -> Gaeste: { id }
  pose: 's.pose',     // Gast -> Host (schnell): { p: Pose }
  poses: 's.poses',   // Host -> Gaeste (schnell): { l: [[id, ...Pose], ...] }
  shot: 's.shot',     // Schuss { id, w, o:[x,y,z], d:[x,y,z] }  (Gast -> Host -> andere Gaeste)
  hit: 's.hit',       // Gast -> Host: Treffer-Meldung { id (Ziel), a (Schaden), w, hs, d }
  dmg: 's.dmg',       // Host -> alle: Ergebnis { id (Ziel), hp, atk (id|null), a, hs, w }
  kill: 's.kill',     // Host -> alle: { v (Opfer), k (Killer|null), w, hs, rt (Wartezeit), s:{A,B} }
  spawn: 's.spawn',   // Host -> alle: { id, x, y, z, yaw, pr (Schutzzeit) }
  state: 's.state',   // Host -> Gaeste (1 Hz): { s:{A,B}, tl }
  end: 's.end',       // Host -> Gaeste: { winner, s:{A,B}, tk:[A,B] (Eroberung) }
  conq: 's.conq',     // Host -> Gaeste (Eroberung): { q (Zaehler), f:[[besitzer 0/1/2, fortschritt, umkaempft, anzahlA, anzahlB]...], tk:[A,B] }
  fl: 's.fl',         // Host -> Gaeste (Frontlinie): { q, p:[[besitzer, fortschritt, umkaempft, nA, nB, spawn, postenWeg, postenSteht]...], sb (Sprengziel|0), sl:[A,B] (Unterstuetzung in s), cm:[idA,idB] (Kommandanten) }
  fle: 's.fle',       // Host -> Gaeste: Frontlinie-Ereignis { e (Name), p (Stuetzpunkt-Index), tm, ... }
  fls: 's.fls',       // Host -> Gaeste: Trupps { A:[[netId...]...], B:[...] }
  flo: 's.flo',       // Host -> Gaeste: gueltige Befehle { l:[[team, trupp|'', art, x|null, z|null, rest s, stuetzpunkt]...] }
  flc: 's.flc',       // Gast -> Host: Kommandanten-Befehl { c:'order'|'map'|'cancel'|'sup', k (Art), pt:[x,y,z]|null, sq (Trupp) }
  flu: 's.flu',       // Gast -> Host: Benutzen-Taste gehalten { h: 0|1 } (Sprengziel legen / entschaerfen)
  flr: 's.flr',       // Host -> Gast: abgelehnter Befehl { m (Text) }
  cap: 's.cap',       // Host -> Gaeste (Gefangennahme): { q, n (Abgaben), s:{A,B}, pr (Gefangener netId|''), p:[x,y,z,yaw]|null, nm, ev:'pick'|'drop'|'deliver', dr (abgelegter netId) }
  wx: 's.wx',         // Explosion (Sandkasten): { x, y, z, r (Radius), st (Bauteilschaden|-1), c (Krater 0/1) }  (Host -> Gaeste, Gast -> Host)
  bye: 's.bye',       // beide Richtungen: Synchronisation beendet (Verbindung bleibt offen)
};

export const RATE = { pose: 1 / 15, state: 1 };
export const INTERP_DELAY = 0.1;     // Sekunden: entfernte Spieler werden so weit in der Vergangenheit gezeigt
export const MAX_CLAIM = 400;        // hoechster Schaden einer einzelnen Treffer-Meldung (Sprengstoff)

export const isSync = (m) => !!m && typeof m === 'object' && typeof m.t === 'string' && m.t.charCodeAt(0) === 115 && m.t.charCodeAt(1) === 46;

const F = { crouch: 1, sprint: 2, ground: 4, aim: 8, reload: 16 };
const r2 = (v) => Math.round(v * 100) / 100;
const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);

/** Pose eines Akteurs als kleines Feld: [x, y, z, yaw, pitch, vx, vy, vz, hoehe, flags, waffe]. */
export function packPose(a, hud) {
  let f = 0;
  if (a.crouching) f |= F.crouch;
  if (a.sprinting) f |= F.sprint;
  if (a.onGround) f |= F.ground;
  if (hud && hud.aiming) f |= F.aim;
  if (hud && hud.reloading) f |= F.reload;
  return [r2(a.position.x), r2(a.position.y), r2(a.position.z), r2(a.yaw), r2(a.pitch),
    r2(a.velocity.x), r2(a.velocity.y), r2(a.velocity.z), r2(a.height), f, a.weapon || 'rifle'];
}

export function unpackPose(p) {
  if (!Array.isArray(p) || p.length < 10) return null;
  const f = num(p[9]) | 0;
  return {
    x: num(p[0]), y: num(p[1]), z: num(p[2]), yaw: num(p[3]), pitch: num(p[4]),
    vx: num(p[5]), vy: num(p[6]), vz: num(p[7]), h: num(p[8]) || 1.8,
    crouch: !!(f & F.crouch), sprint: !!(f & F.sprint), ground: !!(f & F.ground), aim: !!(f & F.aim), reload: !!(f & F.reload),
    weapon: isWeaponId(p[10]) ? p[10] : 'rifle',
  };
}

// Schadensquellen ausserhalb von WEAPONS, die der Code ausdruecklich mit eigener Kennung meldet:
// cap = Obergrenze, env = darf den Gast selbst treffen (ohne Angreifer), atk = darf vom Gast ausgehen.
const SOURCES = {
  fall: { cap: 1000, env: true }, fire: { cap: 40, env: true, atk: true }, debris: { cap: 700, env: true, atk: true },
  collapse: { cap: 1000, env: true }, explosion: { cap: MAX_CLAIM, env: true, atk: true }, heli: { cap: MAX_CLAIM, env: true, atk: true },
  knife: { cap: 102, atk: true }, grenade: { cap: MAX_CLAIM, atk: true }, mine: { cap: MAX_CLAIM, atk: true },
  artillery: { cap: MAX_CLAIM, atk: true }, tank: { cap: MAX_CLAIM, atk: true }, vehicle: { cap: 160, atk: true },
};
const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
/** Waffen-Kennung aus Netzdaten: nur eigene Schluessel von WEAPONS (kein 'constructor', '__proto__' usw.). */
export const isWeaponId = (id) => own(WEAPONS, id);

// Anzeige-Kennungen fuer Schuesse ohne WEAPONS-Eintrag (nur Effekt bei Gaesten, nie Schaden/Treffer): Kennung -> Effekt.
export const DISPLAY = { tank: { flash: 2.2, sound: 'tank_fire', blast: 1 } };
export const isDisplayId = (id) => own(DISPLAY, id);
/** Gueltige Kennung einer s.shot-Nachricht: Waffe oder Anzeige-Kennung. */
export const isShotId = (id) => isWeaponId(id) || isDisplayId(id);

/** Obergrenze fuer eine Treffer-Meldung (0 = ablehnen): Waffenwerte aus config.js (Schuss x Kopf-Faktor), Sprengstoff bis MAX_CLAIM,
 *  bekannte Umgebungs-/Fahrzeugquellen aus SOURCES. Unbekannte oder fehlende Kennung wird abgelehnt. byMe: Gast hat geschossen/geworfen. */
export function claimCap(weapon, explosive, byMe) {
  if (own(WEAPONS, weapon)) {
    if (!byMe) return 0;
    const w = WEAPONS[weapon];
    if (explosive || w.projectile || w.vehicleOnly) return MAX_CLAIM;
    return w.damage * (w.headMul || 1) * 1.02;
  }
  if (own(SOURCES, weapon)) {
    const s = SOURCES[weapon];
    return (byMe ? s.atk : s.env) ? s.cap : 0;
  }
  return 0;
}
