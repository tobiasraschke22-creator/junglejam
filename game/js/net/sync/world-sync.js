// Sandkasten ueber das Netz (Multiplayer E7): Explosionen als Ereignisse. Der Host rechnet die Welt; jede Explosion (Event 'explosion')
// geht als s.wx an die Gaeste, die sie lokal nachspielen (Effekt, Ton, Zerstoerung ueber destruct/rb, Krater) mit Schaden 0 - Schaden
// entsteht nur auf dem Host. Explosionen von Gaesten (eigene Raketen/Granaten, Eigentuemer = Gast-Spieler) gehen als s.wx an den Host,
// der sie pruefen, nachspielen und an die anderen Gaeste verteilen. Nicht synchronisiert: Fahrzeuge, einzelne Schuss-Schaeden an
// Bauteilen, Flugobjekte (Raketen/Granaten fliegen nur beim Werfer). Sandbox und Reforged-Karten.
import * as THREE from 'three';
import { WEAPONS, GRENADE } from '../../config.js';
import { MSG } from './protocol.js';

const MAX_PER_S = 30;                 // Host: ausgehende Explosionen pro Sekunde; Gast-Meldungen: 8 pro Gast und Sekunde
const MAX_RADIUS = 20, MAX_STRUCT = 2500;
const r2 = (v) => Math.round(v * 100) / 100;
const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);

const active = (ctx) => (ctx.settings.mode === 'sandbox' || ['kiefernbruch','eisenwald'].includes(ctx.settings.map)) && ctx.weapons && ctx.weapons.explode;

/** Gemeinsam: Explosions-Ereignis in eine Nachricht fassen (mit Krater-Marke: terrainChanged im selben Aufruf davor). */
function tracker(S) {
  let terr = null;
  S.listen('terrainChanged', (e) => { const mark = terr = { x: e.x, z: e.z };
    queueMicrotask(() => { if (terr === mark) terr = null; }); });
  return (e) => {
    const p = e.position;
    const crater = terr && Math.abs(terr.x - p.x) < 0.01 && Math.abs(terr.z - p.z) < 0.01 ? 1 : 0;
    return { t: MSG.wx, weapon:e.weapon || 'grenade', x: r2(p.x), y: r2(p.y), z: r2(p.z), r: r2(e.radius), st: e.structure != null ? Math.round(e.structure) : -1, c: crater };
  };
}

/** Nachricht pruefen und lokal nachspielen (ohne Schaden, ohne Eigentuemer). Gibt true zurueck, wenn gespielt. */
function replay(S, m) {
  const { ctx } = S;
  const x = num(m.x), y = num(m.y), z = num(m.z), r = num(m.r);
  if (x === null || y === null || z === null || r === null || r <= 0) return false;
  if (!isFinite(ctx.physics.heightAt(x, z))) return false;
  const st = num(m.st);
  const opts = { weapon: 'wx' };
  if (st !== null && st >= 0) opts.structure = Math.min(MAX_STRUCT, st);
  if (!m.c) opts.crater = 0;
  S.wxReplay = true;
  try { ctx.weapons.explode(new THREE.Vector3(x, y, z), Math.min(MAX_RADIUS, r), 0, null, opts); } finally { S.wxReplay = false; }
  return true;
}

export function createWorldHost(S) {
  if (!active(S.ctx)) return null;
  const make = tracker(S);
  let sec = 0, n = 0;
  S.listen('explosion', (e) => {
    if (S.ctx.settings.mode !== 'sandbox') return;
    if (S.wxReplay && !S.wxFrom) return;
    const now = S.now();
    if (now - sec > 1) { sec = now; n = 0; }
    if (++n > MAX_PER_S) return;
    S.bcast(make(e), true, S.wxFrom || undefined);        // Gast-Explosion nicht an den Urheber zurueck
  });
  return {
    /** Meldung eines Gastes: nur von lebenden Gaesten, begrenzt; spielt auf dem Host nach, Verteilung ueber den Event-Hook. */
    onGuest(msg, g, peerId) {
      if (!g.avatar.alive) return;
      if (S.now() - (g.wxT || 0) > 1) { g.wxT = S.now(); g.wxN = 0; }
      g.wxN = (g.wxN || 0) + 1;
      if (g.wxN > 8) return;
      if (S.ctx.settings.mode !== 'sandbox') {
        // Only accept known ordnance. Radius and structural damage belong to the host.
        const w = msg.weapon === 'grenade' ? GRENADE : WEAPONS[msg.weapon];
        if (!w || (w !== GRENADE && (!w.projectile || w.vehicleOnly))) return;
        const radius = w.blastRadius ?? w.radius;
        if (msg.r !== radius || !Number.isFinite(w.structureDamage) ||
            ![msg.x,msg.y,msg.z].every(Number.isFinite) ||
            Math.max(Math.abs(msg.x),Math.abs(msg.z)) > 120 || Math.abs(msg.y)>100) return;
        // Only the structural result is replicated via s.land / s.breach.
        // Replaying the whole explosion here would also push nearby actors.
        S.ctx.destruct?.explode(new THREE.Vector3(msg.x,msg.y,msg.z),radius,w.structureDamage,g.avatar);
        return;
      }
      S.wxFrom = peerId;
      try { replay(S, msg); } finally { S.wxFrom = null; }
    },
    dispose() {},
  };
}

export function createWorldGuest(S) {
  if (!active(S.ctx)) return null;
  const make = tracker(S);
  let sec = 0, n = 0;
  S.listen('explosion', (e) => {
    if (S.wxReplay || e.owner !== S.ctx.player || !S.me) return;
    const now = S.now();
    if (now - sec > 1) { sec = now; n = 0; }
    if (++n > 8) return;
    S.sendHost(make(e), true);
  });
  return { apply(msg) { if (S.ctx.settings.mode==='sandbox') replay(S, msg); }, dispose() {} };
}
