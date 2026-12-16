// Frontlinie ueber das Netz (Multiplayer E6). Der Host rechnet Stuetzpunkte (Leiste, Besitz), Vorposten-Spawns, Sprengziel,
// Unterstuetzung und Trupp-Befehle allein (gameplay/frontline*.js laufen nur dort). Gaeste bekommen den Stand als s.fl
// (4 Hz schnell, bei Ereignissen sofort zuverlaessig) und Ereignisse als s.fle und zeigen ihn nur an: HUD, Minikarte,
// Kommandokarte, Fahnen und Sprengziel-Koffer lesen dieselben Felder wie im Einzelspiel.
// Die Modus-Logik bleibt unveraendert: der Gast ersetzt auf der Frontline-Instanz nur update/outpostDestroyed und
// support.left (Wartezeit vom Host); dispose stellt alles her. Befehle und Trupps: frontline-orders.js.
import * as THREE from 'three';
import { MSG } from './protocol.js';
import { GRENADE } from '../../config.js';
import { createSabView } from '../../gameplay/frontline-sab-view.js';
import { createOrdersHost, createOrdersGuest } from './frontline-orders.js';

const SEND_EVERY = 0.25;
const OWNER = [null, 'A', 'B'];
const EVENTS = ['forwardSpawn', 'outpostDestroyed', 'sabotageSpawned', 'sabotageArmed', 'sabotageDefused', 'sabotageDetonated'];
const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const code = (o) => (o === 'A' ? 1 : o === 'B' ? 2 : 0);
const team = (c) => OWNER[clamp(c | 0, 0, 2)];

export const frontlineOf = (ctx) => (ctx.match && ctx.match.frontline) || null;

/** Sprengziel als Feld (0 = keines): [scharf, stuetzpunkt, x, y, z, angreifer, verteidiger, legen, zuender, entschaerfen, entschaerft-gerade, legt-gerade, nAtt, nDef]. */
function sabRow(fl) {
  const s = fl.sabotage;
  if (!s.active) return 0;
  return [s.armed ? 1 : 0, fl.posts.indexOf(s.post), r2(s.x), r2(s.y), r2(s.z), code(s.attacker), code(s.defender),
    r2(s.plant), r1(s.fuse), r2(s.defuse), s.defusing ? 1 : 0, s.planting ? 1 : 0, s.near.att | 0, s.near.def | 0];
}

/** Host: Stand verschicken, Ereignisse weiterreichen, Befehle der Gaeste annehmen (frontline-orders.js). */
export function createFrontlineHost(S) {
  const fl = frontlineOf(S.ctx);
  if (!fl) return null;
  const orders = createOrdersHost(S, fl);
  let seq = 0, t = 0, dirty = false;
  const snapshot = () => ({
    t: MSG.fl, q: ++seq,
    p: fl.posts.map((p) => [code(p.owner), r2(p.progress), p.contested ? 1 : 0, p.count.A | 0, p.count.B | 0,
      p.spawnReady ? 1 : 0, p.outpostDown ? 1 : 0, p.outpost && !p.outpost.alive ? 1 : 0]),
    sb: sabRow(fl),
    sl: [r1(fl.support.left('A')), r1(fl.support.left('B'))],
    cm: ['A', 'B'].map((tm) => { const c = fl.squads.commanderOf(tm); return (c && c.netId) || null; }),
  });
  S.listen('flagCaptured', () => { dirty = true; });
  S.listen('flagNeutral', () => { dirty = true; });
  for (const name of EVENTS) {
    S.listen(name, (e) => {
      dirty = true;
      const s = fl.sabotage;
      S.bcast({ t: MSG.fle, e: name, p: fl.posts.indexOf(e.post), tm: e.team || e.attacker || null, x: r2(s.x), y: r2(s.y), z: r2(s.z) });
    });
  }
  S.listen('frontlineSupport', (e) => {          // Unterstuetzung: Gaeste spielen sie nur als Anzeige ab (gleiche Einschlagstellen)
    const a = fl.support.active[fl.support.active.length - 1];
    const sh = a && a.kind === e.kind ? a.shells.map((x) => [r2(x.x), r2(x.z), r2(x.land)]) : [];
    S.bcast({ t: MSG.fle, e: 'sup', k: e.kind, tm: e.team, x: r2(e.x), z: r2(e.z), sh });
  });
  return {
    snapshotTo(peerId) { S.send(peerId, snapshot(), true); orders.snapshotTo(peerId); },
    onGuest(msg, avatar, peerId) { orders.onGuest(msg, avatar, peerId); },
    update(dt) {
      orders.update(dt);
      t += dt;
      if (!dirty && t < SEND_EVERY) return;
      S.bcast(snapshot(), dirty);
      dirty = false; t = 0;
    },
    dispose() { orders.dispose(); },
  };
}

/** Gast: Stand des Hosts uebernehmen, Leiste weich nachziehen, Ereignisse melden, Sprengziel und Unterstuetzung anzeigen. */
export function createFrontlineGuest(S) {
  const fl = frontlineOf(S.ctx);
  if (!fl) return null;
  const ctx = S.ctx, ev = ctx.events, sab = fl.sabotage, sup = fl.support;
  const orders = createOrdersGuest(S, fl);
  const target = fl.posts.map((p) => p.progress);
  const left = { A: 0, B: 0, at: 0 };
  const play = (n, pos) => ctx.audio?.play?.(n, pos);
  const origLeft = sup.left;
  let last = 0, first = true, view = null, viewKey = '', clock = 0, beep = 0, bypass = false;

  // lokale Regeln aus: nur Anzeige, der Host entscheidet
  fl.update = (dt) => tick(dt);
  fl.outpostDestroyed = () => {};
  sup.left = (tm) => (bypass ? 0 : Math.max(0, (left[tm] || 0) - (S.now() - left.at)));

  function applySab(sb) {
    if (!Array.isArray(sb)) { sab.active = false; sab.armed = false; return; }
    sab.active = true;
    sab.armed = !!sb[0];
    sab.post = fl.posts[clamp(sb[1] | 0, 0, fl.posts.length - 1)];
    sab.x = num(sb[2]); sab.y = num(sb[3]); sab.z = num(sb[4]);
    sab.attacker = team(sb[5]); sab.defender = team(sb[6]);
    sab.plant = clamp(num(sb[7]), 0, 1); sab.fuse = Math.max(0, num(sb[8])); sab.defuse = clamp(num(sb[9]), 0, 1);
    sab.defusing = !!sb[10]; sab.planting = !!sb[11]; sab.near.att = sb[12] | 0; sab.near.def = sb[13] | 0;
  }

  function applyState(msg) {
    if (!(msg.q > last) || !Array.isArray(msg.p)) return;
    last = msg.q;
    const n = Math.min(msg.p.length, fl.posts.length);
    for (let i = 0; i < n; i++) {
      const row = msg.p[i], p = fl.posts[i];
      if (!Array.isArray(row)) continue;
      const owner = team(row[0]);
      p.contested = !!row[2];
      p.count.A = clamp(row[3] | 0, 0, 99); p.count.B = clamp(row[4] | 0, 0, 99);
      p.spawnReady = !!row[5]; p.outpostDown = !!row[6];
      if (p.outpost) p.outpost.alive = !row[7];
      target[i] = clamp(num(row[1]), -1, 1);
      if (first) p.progress = target[i];
      if (owner !== p.owner) {
        const prev = p.owner;
        p.owner = owner;
        if (prev) ev.emit('flagNeutral', { flag: p, lostBy: prev });
        if (owner) ev.emit('flagCaptured', { flag: p, team: owner });
      }
    }
    first = false;
    applySab(msg.sb);
    if (Array.isArray(msg.sl)) { left.A = num(msg.sl[0]); left.B = num(msg.sl[1]); left.at = S.now(); }
    if (Array.isArray(msg.cm)) orders.setCommanders(msg.cm);
  }

  function applyEvent(m) {
    if (m.e === 'sup') return showSupport(m);
    if (!EVENTS.includes(m.e)) return;
    const post = fl.posts[m.p];
    if (!post) return;
    const tm = m.tm === 'A' || m.tm === 'B' ? m.tm : null;
    const pos = { x: num(m.x), y: num(m.y), z: num(m.z) };
    if (m.e === 'forwardSpawn') post.spawnReady = true;
    if (m.e === 'outpostDestroyed') { post.outpostDown = true; if (post.outpost) post.outpost.alive = false; }
    if (m.e === 'sabotageArmed') play('charge_plant', pos);
    if (m.e === 'sabotageDefused' || m.e === 'sabotageDetonated') { sab.active = false; sab.armed = false; }
    if (m.e === 'sabotageDetonated' && ctx.weapons) {   // nur Anzeige + lokale Bauwerke; Schaden an Spielern rechnet der Host
      ctx.weapons.explode(new THREE.Vector3(pos.x, pos.y + 0.25, pos.z), GRENADE.radius, GRENADE.damage, null, { structure: GRENADE.structureDamage * 2 });
    }
    ev.emit(m.e, m.e === 'sabotageSpawned' ? { post, attacker: tm } : { post, team: tm });
  }

  /** Unterstuetzung des Hosts lokal abspielen (Ring, Einschlaege, Rauch, Kiste; Versorgung fuellt das eigene Magazin). */
  function showSupport(m) {
    if (!sup.kinds.includes(m.k) || (m.tm !== 'A' && m.tm !== 'B')) return;
    bypass = true;
    let ok = false;
    try { ok = sup.call(m.tm, m.k, { x: num(m.x), y: 0, z: num(m.z) }, null); } finally { bypass = false; }
    const e = ok ? sup.active[sup.active.length - 1] : null;
    if (e && m.k === 'artillery' && Array.isArray(m.sh) && m.sh.length) {
      e.shells = m.sh.filter(Array.isArray).map((s) => ({ x: num(s[0]), z: num(s[1]), land: num(s[2]), done: false }));
    }
  }

  function tick(dt) {
    clock += dt;
    const k = Math.min(1, dt * 10);
    fl.posts.forEach((p, i) => { const d = target[i] - p.progress; p.progress = Math.abs(d) < 0.002 ? target[i] : p.progress + d * k; });
    if (sab.active) {
      const key = sab.x + ',' + sab.y + ',' + sab.z;
      if (!view || key !== viewKey) { view?.dispose(); view = createSabView(ctx.scene, sab.x, sab.y, sab.z, ctx.physics, fl.rules.sabotage.radius); viewKey = key; }
      if (sab.armed && !sab.defusing) sab.fuse = Math.max(0, sab.fuse - dt);   // zwischen zwei Nachrichten weiterzaehlen
      if (sab.armed) { beep -= dt; if (beep <= 0) { beep = Math.max(0.15, sab.fuse * 0.05); play('charge_beep', sab); } }
      view.set(sab.armed ? (sab.defusing ? 'defusing' : 'armed') : 'idle', clock, sab.fuse);
    } else if (view) { view.dispose(); view = null; }
    sup.update(dt);
    orders.tick(dt);
    fl.command.update();         // HUD-Zeile + Touch-Unterstuetzung; Bot-Kommandant laeuft auf dem Gast nie (Kommandant ist Spieler oder entfernt)
  }

  S.listen('matchEnd', () => { view?.dispose(); view = null; });
  return {
    onMessage(msg) {
      switch (msg.t) {
        case MSG.fl: applyState(msg); break;
        case MSG.fle: applyEvent(msg); break;
        default: orders.onMessage(msg); break;
      }
    },
    dispose() {
      view?.dispose(); view = null;
      delete fl.update; delete fl.outpostDestroyed;
      sup.left = origLeft;
      orders.dispose();
    },
  };
}
