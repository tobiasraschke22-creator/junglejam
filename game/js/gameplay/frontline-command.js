// Frontlinie E5: Befehlskette. Kommandant (Spieler oder Bot, frontline-squads.js) -> Trupps -> Truppführer -> Mitglieder.
// Bot-Kommandant: alle `orderCooldown` s prüft er jeden Trupp und gibt ihm (nur bei Bedarf) einen Angriffs- oder
// Verteidigungsbefehl auf einen Stützpunkt (gilt `orderTime` s, ai/orders.js `squad`-Befehle); dazu ruft er die Unterstützung
// (frontline-support.js). Spieler als Kommandant: Tasten 5/6/7 (Befehl auf den anvisierten Punkt, gilt für alle Trupps),
// Tasten 8/9/0 = Artillerie / Rauch / Versorgung auf den anvisierten Punkt. Zahlen: frontline-rules.js (command).
import * as THREE from 'three';
import { FRONTLINE } from './frontline-rules.js';
import { SUPPORT_LABEL } from './frontline-support.js';
import { botSupport } from './frontline-bot-support.js';

const _fwd = new THREE.Vector3();

export function createCommand(fl) {
  const ctx = fl.match.ctx, R = FRONTLINE.command;
  const next = { A: 3, B: 3 };       // nächster Zeitpunkt (match.time) für Bot-Kommandanten-Entscheidungen
  let playerCd = 0;                  // match.time, ab dem der Spieler wieder Befehle geben darf
  const orders = () => (ctx.ai && ctx.ai.S.orders) || null;
  const gui = () => (ctx.gameplay && ctx.gameplay.ui) || null;

  /** Anvisierter Punkt {x,y,z} (Strahl aus der Kamera, höchstens aimRange) oder null (Himmel). */
  function aim() {
    ctx.camera.getWorldDirection(_fwd);
    const hit = ctx.physics.raycast(ctx.camera.position, _fwd, R.aimRange, { actors: false });
    return hit ? { x: hit.point.x, y: hit.point.y, z: hit.point.z } : null;
  }
  const nearestPost = (pt, maxD) => {
    let best = null, bd = maxD;
    for (const p of fl.posts) { const d = Math.hypot(p.x - pt.x, p.z - pt.z); if (d < bd) { bd = d; best = p; } }
    return best;
  };

  const api = {
    /** Spieler-Befehl (Taste 5/6/7, aus gameplay/commands.js): Kommandant = Spieler, Wartezeit orderCooldown. */
    playerOrder(kind) {
      const p = ctx.player, O = orders(), ui = gui();
      if (!p || !p.alive || !O || fl.squads.commanderOf(p.team) !== p) return null;
      if (fl.match.time < playerCd) { if (ui) ui.toast(`BEFEHL IN ${Math.ceil(playerCd - fl.match.time)} s`, '#9aa4b0'); return null; }
      const pt = kind === 'rally' ? null : aim();
      const o = O.issue(p.team, kind, p.position.clone(), { time: R.orderTime, target: pt, post: pt ? nearestPost(pt, 25) : null });
      if (!o) return null;
      O.clearSquads(p.team);                       // der Spieler-Befehl gilt für alle Trupps
      playerCd = fl.match.time + R.orderCooldown;
      return o;
    },

    /** Spieler-Unterstützung (Tasten 8/9/0) auf den anvisierten Punkt. */
    playerSupport(kind, at) {
      const p = ctx.player, ui = gui(), team = p && p.team;
      if (!p || !p.alive || fl.match.over || fl.squads.commanderOf(team) !== p) return false;
      if (!fl.support.ready(team)) { if (ui) ui.toast(`UNTERSTÜTZUNG IN ${Math.ceil(fl.support.left(team))} s`, '#9aa4b0'); return false; }
      const pt = at || aim();
      if (!pt) { if (ui) ui.toast('ZIEL ANVISIEREN', '#ffd45e'); return false; }
      if (!fl.support.call(team, kind, pt, p)) return false;
      if (ui) ui.toast(`${SUPPORT_LABEL[kind]} ANGEFORDERT`, '#ff9a4a');
      return true;
    },

    /** Kommandokarte (ui/cmd-map.js): Befehl auf Kartenpunkt `pt`, für einen Trupp (`squadKey`) oder alle. Nur der Kommandant. */
    mapOrder(kind, pt, squadKey) {
      const p = ctx.player, O = orders();
      if (!p || !O || fl.match.over || fl.squads.commanderOf(p.team) !== p) return null;
      const o = O.issue(p.team, kind, p.position.clone(), { time: R.orderTime, target: { x: pt.x, z: pt.z }, post: nearestPost(pt, 25), squad: squadKey || null });
      if (o && !squadKey) O.clearSquads(p.team);
      return o;
    },

    /** Kommandokarte: Befehle aufheben (ein Trupp oder alle), die Bots suchen wieder eigene Ziele. */
    mapCancel(squadKey) {
      const p = ctx.player, O = orders();
      if (!p || !O || fl.match.over || fl.squads.commanderOf(p.team) !== p) return false;
      O.cancel(p.team, squadKey || null);
      return true;
    },

    update() {
      const O = orders(), t = fl.match.time;
      for (const team of ['A', 'B']) {
        const c = fl.squads.commanderOf(team);
        if (!c || c.isPlayer || c.isRemote || !O || t < next[team]) continue;   // isRemote: Netz-Mensch (Gast) oder Gast-Ansicht (net/sync/frontline-orders.js)
        next[team] = t + R.orderCooldown;
        botOrders(team, c, O);
        botSupport(fl, team, c);
      }
      const st = ctx.input && ctx.input.state;          // Touch-Knöpfe (input/touch-orders.js)
      if (st && st.support && !ctx.paused) api.playerSupport(st.support);
      hudChip();
    },
  };

  /** Bot-Kommandant: jedem Trupp ohne gültigen Befehl einen Stützpunkt zuweisen (60 % Angriff, Rest Verteidigung). */
  function botOrders(team, cmdr, O) {
    const owned = fl.posts.filter((p) => p.owner === team), open = fl.posts.filter((p) => p.owner !== team);
    const all = fl.squads.list[team];
    const nAtk = !owned.length ? all.length : !open.length ? 0 : Math.max(1, Math.round(all.length * 0.6));
    const load = new Map();
    const enemy = team === 'A' ? 'B' : 'A';
    for (const s of all) {
      if (!s.leader) continue;
      const atk = s.index < nAtk;
      const cur = O.squadOrder(s.key);
      if (cur && cur.post && (cur.kind === 'attack') === (cur.post.owner !== team) && (cur.kind === 'attack') === atk) {
        load.set(cur.post, (load.get(cur.post) || 0) + 1); continue;     // Befehl noch sinnvoll
      }
      const pool = atk && open.length ? open : owned.length ? owned : open;
      let best = null, bs = Infinity;
      for (const p of pool) {
        const sc = Math.hypot(p.x - s.leader.position.x, p.z - s.leader.position.z) + (load.get(p) || 0) * 30 + (!atk && (p.contested || p.count[enemy] > 0) ? -40 : 0);
        if (sc < bs) { bs = sc; best = p; }
      }
      if (!best) continue;
      load.set(best, (load.get(best) || 0) + 1);
      O.issue(team, atk && best.owner !== team ? 'attack' : 'cover', cmdr, { time: R.orderTime, target: { x: best.x, z: best.z }, post: best, squad: s.key });
    }
  }

  /** Kleine Zeile unten links für den Spieler: Funktion im Trupp, Kommandanten-Unterstützung. */
  let lastChip = '';
  function hudChip() {
    const ui = gui(), p = ctx.player;
    if (!ui || !p) return;
    let t = '';
    if (p.alive) {
      const sq = fl.squads.squadOf(p);
      t = sq ? `TRUPP ${sq.index + 1}${p.isLeader ? ' · FÜHRER' : ''}` : '';
      if (fl.squads.commanderOf(p.team) === p) {
        const left = Math.ceil(fl.support.left(p.team));
        t += `  ·  KOMMANDANT ${left > 0 ? `· Unterstützung ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '· 8 ARTILLERIE · 9 RAUCH · 0 VERSORGUNG'}`;
      }
    }
    if (t !== lastChip) { lastChip = t; ui.chipPart('squad', t); }
  }

  // Tasten 8/9/0 (Spieler als Kommandant); Tasten 5/6/7 laufen über gameplay/commands.js
  const ACT = { artillery: 'supportArtillery', smoke: 'supportSmoke', supply: 'supportSupply' };
  document.addEventListener('keydown', (e) => {
    if (e.repeat || ctx.paused || document.querySelector('.keybtn.wait')) return;   // Umbelegung läuft: nichts auslösen
    const b = ctx.settings.keys || {};
    for (const kind of Object.keys(ACT)) if (e.code === (b[ACT[kind]] ?? R.support.keys[kind])) api.playerSupport(kind);
  });
  return api;
}
