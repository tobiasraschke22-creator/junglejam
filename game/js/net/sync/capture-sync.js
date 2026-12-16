// Gefangennahme ueber das Netz (Multiplayer E7). gameplay/capture.js rechnet nur auf dem Host: Aufnehmen, Tragen, Ablegen, Abliefern, Punkte.
// Gaeste bekommen den Stand als s.cap und zeigen ihn nur an: der Gefangene wird an der Trageposition des Host-Spielers gezeigt.
// Die Modus-Logik bleibt unveraendert; der Gast schaltet auf der Capture-Instanz nur update/pickUp ab (dispose stellt sie her).
// Guests observe all bot transports. Guest pickup remains disabled.
import { MSG } from './protocol.js';
import { applyScore } from './guest-apply.js';

const POS_EVERY = 0.1;                 // Sekunden: Trageposition 10 Mal pro Sekunde (schneller Kanal)
const r2 = (v) => Math.round(v * 100) / 100;
const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);
const posOf = (b) => [r2(b.position.x), r2(b.position.y), r2(b.position.z), r2(b.yaw)];

export const captureOf = (ctx) => (ctx.gameplay && ctx.gameplay.capture) || null;

/** Host: Stand der Gefangennahme verschicken (Aenderungen sofort zuverlaessig, Tragen 10 Hz schnell). */
export function createCaptureHost(S) {
  const C = captureOf(S.ctx);
  if (!C) return null;
  const m = S.ctx.match;
  let q = 0, last = null, caps = C.captures, t = 0;
  const carried = () => Array.from(C.bots.carriers.values()).filter(b => b.netId).map(b => [b.netId, posOf(b)]);
  let previous = '';
  const msg = (extra) => ({
    t: MSG.cap, bots: carried(), q: ++q, n: C.captures, s: { A: m.score.A, B: m.score.B },
    pr: C.prisoner && C.prisoner.netId ? C.prisoner.netId : '', p: C.prisoner ? posOf(C.prisoner) : null,
    nm: C.prisoner ? C.prisoner.name : '', ...extra,
  });
  return {
    snapshotTo(peerId) { S.send(peerId, msg(), true); },
    update(dt) {
      const cur = C.prisoner;
      const key = Array.from(C.bots.carriers.values(), b => b.netId).join(',');
      const changed = key !== previous;
      previous = key;
      if (cur !== last) {
        const prev = last;
        const ev = cur ? 'pick' : C.captures > caps ? 'deliver' : 'drop';
        caps = C.captures; last = cur; t = 0;
        S.bcast(msg(cur ? { ev } : { ev, dr: prev && prev.netId ? prev.netId : '', p: prev ? posOf(prev) : null }), true);
      } else if (changed) {
        t = 0;
        S.bcast(msg(), true);
      } else if ((cur || key) && (t += dt) >= POS_EVERY) {
        t = 0;
        S.bcast(msg(), false);
      }
    },
    dispose() {},
  };
}

/** Gast: Stand des Hosts anzeigen. Der Gefangene ist ein entfernter Akteur (tot, liegend), seine Position folgt dem Traeger. */
export function createCaptureGuest(S) {
  const C = captureOf(S.ctx);
  if (!C) return null;
  const { ctx, reg } = S;
  const ui = ctx.gameplay.ui;
  const origUpdate = C.update, origPickUp = C.pickUp;
  C.update = () => {};                    // der Host entscheidet allein ueber Aufnehmen, Tragen und Abliefern
  C.pickUp = () => false;
  let last = 0, cur = null, target = null, snap = false;
  const toast = (text, color) => { if (ui && ui.toast) ui.toast(text, color); };
  const place = (a, p) => { a.position.set(num(p[0]), num(p[1]), num(p[2])); a.yaw = num(p[3]); };
  return {
    apply(msg) {
      if (!(msg.q > last)) return;
      last = msg.q;
      applyScore(S, msg.s);
      if (Array.isArray(msg.bots)) for (const pair of msg.bots) {
        if (!Array.isArray(pair)) continue;
        const [id, pose] = pair, bot = reg.get(id);
        if (bot && bot !== ctx.player && !bot.alive && Array.isArray(pose) && pose.length === 4) place(bot, pose);
      }
      const a = msg.pr ? reg.get(msg.pr) : null;
      const p = Array.isArray(msg.p) && msg.p.length >= 4 ? msg.p : null;
      if (a !== cur) { cur = a; target = null; snap = true; }
      if (cur && cur !== ctx.player && p && !cur.alive) {
        if (snap || !target) { place(cur, p); snap = false; }
        target = p;
      }
      if (!msg.pr && msg.dr && p) {                          // abgelegt oder abgeliefert: liegt dort, wo er zuletzt getragen wurde
        const d = reg.get(msg.dr);
        if (d && d !== ctx.player && !d.alive) place(d, p);
      }
      if (msg.ev === 'pick') toast(cur === ctx.player ? 'DU WURDEST GEFANGEN GENOMMEN' : `GEFANGENER: ${String(msg.nm || '').toUpperCase()}`, '#7ee07e');
      else if (msg.ev === 'drop') toast('GEFANGENER ABGELEGT', '#ff6a5a');
      else if (msg.ev === 'deliver') toast(`GEFANGENER ABGELIEFERT – ${ctx.match.score[ctx.player.team === 'A' ? 'A' : 'B']} von ${ctx.match.scoreLimit}`, '#7ee07e');
    },
    update(dt) {
      if (!cur || !target || cur === ctx.player || cur.alive) return;
      const k = Math.min(1, dt * 12), x = cur.position.x, y = cur.position.y, z = cur.position.z;
      cur.position.set(x + (num(target[0]) - x) * k, y + (num(target[1]) - y) * k, z + (num(target[2]) - z) * k);
      cur.yaw = num(target[3]);
    },
    dispose() { C.update = origUpdate; C.pickUp = origPickUp; cur = target = null; },
  };
}
