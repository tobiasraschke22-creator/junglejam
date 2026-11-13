// Frontlinie ueber das Netz (Multiplayer E6): Kommandant, Trupps, Befehle und Benutzen-Taste.
// Host: ein Gast wird Kommandant seines Teams, wenn dort kein Host-Spieler steht (erster lebender Gast, sonst Bot-Fuehrer).
//   Befehle des Gast-Kommandanten (s.flc: Tasten 5-0, Kommandokarte) prueft und wirkt der Host ueber ai/orders.js und
//   frontline-support.js; Trupps (s.fls) und gueltige Befehle (s.flo) gehen bei Aenderung an alle Gaeste.
//   Die Benutzen-Taste der Gaeste (s.flu) landet als avatar.netUse beim Sprengziel (frontline-sabotage.js).
// Gast: zeigt Trupps/Befehle des Hosts (Kommandokarte, HUD), schickt eigene Befehle an den Host statt sie lokal zu geben.
import * as THREE from 'three';
import { MSG } from './protocol.js';
import { MAP } from '../../config.js';
import { FRONTLINE } from '../../gameplay/frontline-rules.js';
import { SUPPORT_LABEL } from '../../gameplay/frontline-support.js';

const R = FRONTLINE.command;
const KINDS = ['attack', 'cover', 'rally'];
const TEAMS = ['A', 'B'];
const CHECK_EVERY = 0.5;
const MAX_CMD_PER_S = 6;
const r1 = (v) => Math.round(v * 10) / 10;
const fin = (v) => typeof v === 'number' && isFinite(v);
const _fwd = new THREE.Vector3();

function nearestPost(fl, pt, maxD) {
  let best = null, bd = maxD;
  for (const p of fl.posts) { const d = Math.hypot(p.x - pt.x, p.z - pt.z); if (d < bd) { bd = d; best = p; } }
  return best;
}
/** Kartenpunkt aus Netzdaten [x, (y), z] -> {x, y, z} innerhalb der Karte, sonst null. */
function readPt(a) {
  if (!Array.isArray(a) || a.length < 2 || !a.every(fin)) return null;
  const L = MAP.size / 2 - (MAP.border || 0), x = a[0], z = a.length > 2 ? a[2] : a[1];
  return { x: Math.max(-L, Math.min(L, x)), y: a.length > 2 ? a[1] : 0, z: Math.max(-L, Math.min(L, z)) };
}

export function createOrdersHost(S, fl) {
  const { ctx, reg } = S;
  const sq = fl.squads;
  const origCmd = sq.commanderOf;
  const O = () => (ctx.ai && ctx.ai.S.orders) || null;
  let t = 0, sqSig = '', oSig = '', ordersDirty = false;

  // Kommandant: Host-Spieler, sonst der erste lebende Gast des Teams, sonst wie bisher der Bot-Fuehrer
  sq.commanderOf = (tm) => {
    const c = origCmd(tm);
    if (c && c.isPlayer) return c;
    for (const a of reg.avatars) if (a.team === tm && a.alive && !a.netBot) return a;
    return c;
  };

  const squadMsg = () => {
    const m = { t: MSG.fls };
    for (const tm of TEAMS) m[tm] = sq.list[tm].map((s) => s.members.map((a) => a.netId || null));
    return m;
  };
  const ordersMsg = () => {
    const o = O(), now = ctx.ai ? ctx.ai.S.time : 0, l = [];
    if (!o) return { t: MSG.flo, l };
    const row = (tm, x) => l.push([tm, x.squad || '', x.kind, x.target ? r1(x.target.x) : null, x.target ? r1(x.target.z) : null, r1(x.until - now), x.post ? fl.posts.indexOf(x.post) : -1, x.t]);
    for (const tm of TEAMS) {
      const c = o.current[tm];
      if (c && c.until > now) row(tm, c);
      for (const s of sq.list[tm]) { const so = o.squadOrder(s.key); if (so) row(tm, so); }
    }
    return { t: MSG.flo, l };
  };
  const sigOf = (l) => l.map((r) => [r[0], r[1], r[2], r[3], r[4], r[7]].join(':')).join('|');

  const reply = (peerId, text) => S.send(peerId, { t: MSG.flr, m: text });

  /** Befehl eines Gastes ausfuehren (gleiche Regeln wie frontline-command.js fuer den Spieler). */
  function command(av, m, peerId) {
    const o = O(), tm = av.team, now = fl.match.time;
    if (!o || fl.match.over || !av.alive || sq.commanderOf(tm) !== av) return reply(peerId, 'NUR DER KOMMANDANT GIBT BEFEHLE');
    const pt = readPt(m.pt);
    const sk = typeof m.sq === 'string' && /^[AB]\d{1,2}$/.test(m.sq) && m.sq[0] === tm ? m.sq : null;
    if (m.c === 'order' || m.c === 'map') {
      if (!KINDS.includes(m.k)) return;
      if (m.c === 'order' && now < (av.flOrderAt || 0)) return reply(peerId, `BEFEHL IN ${Math.ceil(av.flOrderAt - now)} s`);
      if (m.c === 'map' && !pt) return;
      const target = m.c === 'order' && m.k === 'rally' ? { x: av.position.x, z: av.position.z } : pt;   // Sammeln: beim Gast, nicht beim Host
      const squad = m.c === 'map' ? sk : null;
      const res = o.issue(tm, m.k, av.position.clone(), { time: R.orderTime, target: target ? { x: target.x, z: target.z } : null, post: target ? nearestPost(fl, target, 25) : null, squad });
      if (res && !squad) o.clearSquads(tm);
      if (m.c === 'order') av.flOrderAt = now + R.orderCooldown;
      ordersDirty = true;
    } else if (m.c === 'cancel') {
      o.cancel(tm, sk);
      ordersDirty = true;
    } else if (m.c === 'sup') {
      if (!fl.support.kinds.includes(m.k) || !pt) return;
      if (!fl.support.ready(tm)) return reply(peerId, `UNTERSTÜTZUNG IN ${Math.ceil(fl.support.left(tm))} s`);
      fl.support.call(tm, m.k, pt, av);
    }
  }

  return {
    snapshotTo(peerId) { S.send(peerId, squadMsg()); S.send(peerId, ordersMsg()); },
    onGuest(msg, av, peerId) {
      if (!av) return;
      if (msg.t === MSG.flu) { av.netUse = msg.h === 1; return; }
      if (msg.t !== MSG.flc) return;
      const now = S.now();
      if (now - (av.flCmdT || 0) > 1) { av.flCmdT = now; av.flCmdN = 0; }
      if (++av.flCmdN > MAX_CMD_PER_S) return;
      command(av, msg, peerId);
    },
    update(dt) {
      for (const a of reg.avatars) if (a.netUse === undefined) a.netUse = false;   // Gaeste legen/entschaerfen nur mit gehaltener Taste
      t += dt;
      if (!ordersDirty && t < CHECK_EVERY) return;
      t = 0; ordersDirty = false;
      const sm = squadMsg(), s1 = JSON.stringify(sm);
      if (s1 !== sqSig) { sqSig = s1; S.bcast(sm); }
      const om = ordersMsg(), s2 = sigOf(om.l);
      if (s2 !== oSig) { oSig = s2; S.bcast(om); }
    },
    dispose() { sq.commanderOf = origCmd; for (const a of reg.avatars) delete a.netUse; },
  };
}

export function createOrdersGuest(S, fl) {
  const { ctx, reg } = S;
  const sq = fl.squads, cmd = fl.command;
  const saved = { sqUpdate: sq.update, commanderOf: sq.commanderOf, playerOrder: cmd.playerOrder, playerSupport: cmd.playerSupport, mapOrder: cmd.mapOrder, mapCancel: cmd.mapCancel };
  const ids = { A: [], B: [] };
  let cmdIds = [null, null], acc = 0, lastUse = false;
  const O = () => (ctx.ai && ctx.ai.S.orders) || null;
  const aiTime = () => (ctx.ai ? ctx.ai.S.time : ctx.time);
  const ui = () => (ctx.gameplay && ctx.gameplay.ui) || null;
  const toast = (t, c) => { const u = ui(); if (u) u.toast(t, c); };
  const isCmdr = () => { const p = ctx.player; return !!p && sq.commanderOf(p.team) === p; };
  let orderAt = 0;

  /** Trupps aus den Kennungen des Hosts aufbauen; Fuehrer = erster Lebender (wie frontline-squads.js). */
  function refresh() {
    for (const tm of TEAMS) {
      sq.list[tm] = ids[tm].map((l, idx) => {
        const s = { team: tm, index: idx, platoon: Math.floor(idx / FRONTLINE.squad.perPlatoon), members: [], leader: null, key: tm + idx };
        for (const id of l) {
          const a = typeof id === 'string' ? reg.get(id) : null;
          if (!a) continue;
          s.members.push(a); a.squad = idx; a.platoon = s.platoon; a.squadKey = s.key;
        }
        s.leader = s.members.find((a) => a.alive) || null;
        for (const a of s.members) a.isLeader = a === s.leader;
        return s;
      });
    }
  }
  function applyOrders(l) {
    const o = O();
    if (!o || !Array.isArray(l)) return;
    o.cancel('A', null); o.cancel('B', null);       // auf dem Gast gibt es keine Bots: nur Anzeige (Kommandokarte, HUD-Zeile)
    for (const r of l) {
      if (!Array.isArray(r) || !TEAMS.includes(r[0]) || !KINDS.includes(r[2]) || !(r[5] > 0.3)) continue;
      const target = fin(r[3]) && fin(r[4]) ? { x: r[3], z: r[4] } : null;
      o.issue(r[0], r[2], null, { time: r[5], target, post: fl.posts[r[6]] || null, squad: typeof r[1] === 'string' && r[1] ? r[1] : null });
    }
  }
  function aim() {
    ctx.camera.getWorldDirection(_fwd);
    const hit = ctx.physics.raycast(ctx.camera.position, _fwd, R.aimRange, { actors: false });
    return hit ? { x: hit.point.x, y: hit.point.y, z: hit.point.z } : null;
  }
  const pack = (p) => [r1(p.x), r1(p.y || 0), r1(p.z)];

  // Befehle gehen an den Host; Rueckgabe wie im Einzelspiel, damit Tasten-Toast und Kommandokarte gleich reagieren
  sq.update = () => {};
  sq.commanderOf = (tm) => reg.get(cmdIds[tm === 'A' ? 0 : 1]) || null;
  cmd.playerOrder = (kind) => {
    const p = ctx.player;
    if (!p || !p.alive || fl.match.over || !isCmdr() || !KINDS.includes(kind)) return null;
    if (aiTime() < orderAt) { toast(`BEFEHL IN ${Math.ceil(orderAt - aiTime())} s`, '#9aa4b0'); return null; }
    const pt = kind === 'rally' ? null : aim();
    S.sendHost({ t: MSG.flc, c: 'order', k: kind, pt: pt ? pack(pt) : null });
    orderAt = aiTime() + R.orderCooldown;
    return { kind, until: aiTime() + R.orderTime, target: pt, post: pt ? nearestPost(fl, pt, 25) : null };
  };
  cmd.playerSupport = (kind, at) => {
    const p = ctx.player;
    if (!p || !p.alive || fl.match.over || !isCmdr()) return false;
    if (!fl.support.ready(p.team)) { toast(`UNTERSTÜTZUNG IN ${Math.ceil(fl.support.left(p.team))} s`, '#9aa4b0'); return false; }
    const pt = at || aim();
    if (!pt) { toast('ZIEL ANVISIEREN', '#ffd45e'); return false; }
    S.sendHost({ t: MSG.flc, c: 'sup', k: kind, pt: pack(pt) });
    toast(`${SUPPORT_LABEL[kind] || ''} ANGEFORDERT`, '#ff9a4a');
    return true;
  };
  cmd.mapOrder = (kind, pt, squadKey) => {
    if (!ctx.player || fl.match.over || !isCmdr() || !KINDS.includes(kind) || !pt) return null;
    S.sendHost({ t: MSG.flc, c: 'map', k: kind, pt: pack(pt), sq: squadKey || null });
    return { kind, until: aiTime() + R.orderTime, target: { x: pt.x, z: pt.z }, post: nearestPost(fl, pt, 25), squad: squadKey || null };
  };
  cmd.mapCancel = (squadKey) => {
    if (!ctx.player || fl.match.over || !isCmdr()) return false;
    S.sendHost({ t: MSG.flc, c: 'cancel', sq: squadKey || null });
    return true;
  };

  return {
    setCommanders(cm) { cmdIds = [typeof cm[0] === 'string' ? cm[0] : null, typeof cm[1] === 'string' ? cm[1] : null]; },
    onMessage(msg) {
      if (msg.t === MSG.fls) { for (const tm of TEAMS) ids[tm] = Array.isArray(msg[tm]) ? msg[tm].filter(Array.isArray) : []; refresh(); }
      else if (msg.t === MSG.flo) applyOrders(msg.l);
      else if (msg.t === MSG.flr && typeof msg.m === 'string') toast(msg.m.slice(0, 60), '#9aa4b0');
    },
    tick(dt) {
      acc += dt;
      if (acc >= CHECK_EVERY) { acc = 0; refresh(); }
      const use = !!(ctx.player && ctx.player.alive && ctx.input && ctx.input.state.useHeld);
      if (use !== lastUse && S.me) { lastUse = use; S.sendHost({ t: MSG.flu, h: use ? 1 : 0 }); }
    },
    dispose() {
      sq.update = saved.sqUpdate; sq.commanderOf = saved.commanderOf;
      cmd.playerOrder = saved.playerOrder; cmd.playerSupport = saved.playerSupport; cmd.mapOrder = saved.mapOrder; cmd.mapCancel = saved.mapCancel;
    },
  };
}
