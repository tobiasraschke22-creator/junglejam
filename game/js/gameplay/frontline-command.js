// Frontlinie E5: Befehlskette. Kommandant (Spieler oder Bot, frontline-squads.js) -> Trupps -> Truppführer -> Mitglieder.
// Bot-Kommandant: alle `orderCooldown` s prüft er jeden Trupp und gibt ihm (nur bei Bedarf) einen Angriffs- oder
// Verteidigungsbefehl auf einen Stützpunkt (gilt `orderTime` s, ai/orders.js `squad`-Befehle); dazu ruft er die Unterstützung
// (frontline-support.js). Spieler als Kommandant: Tasten 5/6/7 (Befehl auf den anvisierten Punkt, gilt für alle Trupps),
// Tasten 8/9/0 = Artillerie / Rauch / Versorgung auf den anvisierten Punkt. Zahlen: frontline-rules.js (command).
import * as THREE from 'three';
import { FRONTLINE } from './frontline-rules.js';
import { SUPPORT_LABEL } from './frontline-support.js';
import { botSupport } from './frontline-bot-support.js';
import { attackShare } from '../ai/objective.js';
import { createAssault } from './frontline-assault.js';

const _fwd = new THREE.Vector3();

export function createCommand(fl) {
  const ctx = fl.match.ctx, R = FRONTLINE.command;
  const next = { A: 3, B: 3 };       // nächster Zeitpunkt (match.time) für Bot-Kommandanten-Entscheidungen
  let playerCd = 0;                  // match.time, ab dem der Spieler wieder Befehle geben darf
  const assault = createAssault(fl);   // Bereitstellung + gleichzeitiger Angriff (frontline-assault.js)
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

  /** Bester Angriffspunkt: nah an den eigenen Trupps, wenig Gegner in 45 m, wenig Verteidiger-Zulauf (alle Angreifer ballen sich dort). */
  function focusPost(team, open, all) {
    const lead = all.filter((s) => s.leader);
    if (!lead.length || !open.length) return null;
    const cx = lead.reduce((a, s) => a + s.leader.position.x, 0) / lead.length, cz = lead.reduce((a, s) => a + s.leader.position.z, 0) / lead.length;
    const foes = fl.match.actors.filter((a) => a.alive && a.team !== team);
    let best = null, bs = Infinity;
    for (const p of open) {
      const n = foes.reduce((c, a) => c + (Math.hypot(a.position.x - p.x, a.position.z - p.z) < 45 ? 1 : 0), 0);
      const sc = Math.hypot(p.x - cx, p.z - cz) + n * 14 - (p.owner ? 0 : 40);   // neutrale Punkte zuerst
      if (sc < bs) { bs = sc; best = p; }
    }
    return best;
  }

  /** Bot-Kommandant: jedem Trupp ohne gültigen Befehl einen Stützpunkt zuweisen (60 % Angriff, Rest Verteidigung).
   *  Angreifer gehen gemeinsam auf einen Punkt (focusPost); der Sprengziel-Trupp bekommt das Sprengziel (ai/objective-sab.js). */
  function botOrders(team, cmdr, O) {
    const owned = fl.posts.filter((p) => p.owner === team), open = fl.posts.filter((p) => p.owner !== team);
    const all = fl.squads.list[team];
    const nAtk = !owned.length ? all.length : !open.length ? 0 : Math.max(1, Math.round(all.length * attackShare(owned.length, fl.posts.length)));
    const load = new Map();
    const enemy = team === 'A' ? 'B' : 'A';
    const sabO = ctx.ai && ctx.ai.S.objective && ctx.ai.S.objective.sab ? ctx.ai.S.objective.sab.squadOrder(team) : null;
    const sabAtk = sabO && sabO.kind === 'attack';                            // Sprengziel-Angriff: alle Angreifer gehen auf diesen Punkt
    const focus = sabAtk ? sabO.post : focusPost(team, open, all);
    const atkSquads = all.filter((q) => q.leader && (q.index < nAtk || (sabAtk && sabO.key === q.key)));
    const stage = focus && atkSquads.length > 1 ? assault.stageFor(team, focus, atkSquads) : null;   // null = angreifen
    if (ctx.ai && ctx.ai.S.objective) ctx.ai.S.objective.sab.setStage(team, sabAtk ? stage : null);
    for (const s of all) {
      if (!s.leader || (fl.commanders && fl.commanders.owns(s))) continue;      // Bauplan 19 E8: Teams mit KI-Trupp-Kommandant führt dieser (squad-commander.js)
      const cur = O.squadOrder(s.key);
      if (sabO && sabO.key === s.key && !(sabAtk && stage)) {                                    // Sprengziel: Angreifer legen, Verteidiger halten
        if (!(cur && cur.post === sabO.post && cur.kind === sabO.kind)) O.issue(team, sabO.kind, cmdr, { time: R.orderTime, target: { x: sabO.x, z: sabO.z }, post: sabO.post, squad: s.key });
        load.set(sabO.post, (load.get(sabO.post) || 0) + 1);
        continue;
      }
      const atk = s.index < nAtk || (sabAtk && sabO.key === s.key);
      if (atk && focus && stage && cur && cur.kind === 'cover' && !cur.post && Math.hypot(cur.target.x - stage.x, cur.target.z - stage.z) < 4) { load.set(focus, (load.get(focus) || 0) + 1); continue; }   // wartet an der Bereitstellung
      if (atk && focus && stage) {
        O.issue(team, 'cover', cmdr, { time: 14, target: stage, post: null, squad: s.key });
        load.set(focus, (load.get(focus) || 0) + 1); continue;
      }
      if (cur && cur.post && (cur.kind === 'attack') === (cur.post.owner !== team) && (cur.kind === 'attack') === atk
        && !(atk && focus && cur.post !== focus && fl.match.time - cur.t > 30)) {
        load.set(cur.post, (load.get(cur.post) || 0) + 1); continue;     // Befehl noch sinnvoll
      }
      let best = null;
      if (atk && focus) best = focus;
      else {
        const pool = atk && open.length ? open : owned.length ? owned : open;
        let bs = Infinity;
        for (const p of pool) {
          const sc = Math.hypot(p.x - s.leader.position.x, p.z - s.leader.position.z) + (load.get(p) || 0) * 30 + (!atk && (p.contested || p.count[enemy] > 0) ? -40 : 0);
          if (sc < bs) { bs = sc; best = p; }
        }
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
        t += `  ·  ${fl.battle ? 'FELDHERR' : 'KOMMANDANT'} ${left > 0 ? `· Unterstützung ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '· 8 ARTILLERIE · 9 RAUCH · 0 VERSORGUNG'}`;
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
