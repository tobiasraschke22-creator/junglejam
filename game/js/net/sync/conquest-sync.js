// Eroberung ueber das Netz (Multiplayer E5). Der Host rechnet Flaggenstand und Tickets allein (core/conquest.js laeuft nur dort);
// Gaeste bekommen den Stand als Nachricht s.conq und zeigen ihn nur an (HUD, Flaggen, Minikarte lesen dieselben Felder wie im Einzelspiel).
// Die Modus-Logik selbst bleibt unveraendert: der Gast ersetzt auf der Conquest-Instanz nur update/onDeath durch Leerlauf (dispose stellt sie her).
import { MSG } from './protocol.js';

const SEND_EVERY = 0.25;                       // Sekunden: Stand ca. 4 Mal pro Sekunde (schneller Kanal), Aenderungen sofort (zuverlaessig)
const OWNER = [null, 'A', 'B'];
const r2 = (v) => Math.round(v * 100) / 100;
const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const code = (o) => (o === 'A' ? 1 : o === 'B' ? 2 : 0);

export const conquestOf = (ctx) => (ctx.match && ctx.match.conquest) || null;

/** Tickets aus [A, B] uebernehmen (Gast: s.conq und s.end). */
export function applyTickets(cq, tk) {
  if (!cq || !Array.isArray(tk)) return;
  cq.tickets.A = Math.max(0, num(tk[0]));
  cq.tickets.B = Math.max(0, num(tk[1]));
}

/** Host: Stand verschicken (periodisch, bei Besitzwechsel sofort, an neue Gaeste einzeln). */
export function createConquestHost(S) {
  const cq = conquestOf(S.ctx);
  if (!cq) return null;
  let seq = 0, t = 0, dirty = false;
  const snapshot = () => ({
    t: MSG.conq, q: ++seq,
    f: cq.flags.map((f) => [code(f.owner), r2(f.progress), f.contested ? 1 : 0, f.count.A | 0, f.count.B | 0]),
    tk: [Math.round(cq.tickets.A), Math.round(cq.tickets.B)],
  });
  S.listen('flagCaptured', () => { dirty = true; });
  S.listen('flagNeutral', () => { dirty = true; });
  return {
    snapshotTo(peerId) { S.send(peerId, snapshot(), true); },
    update(dt) {
      t += dt;
      if (!dirty && t < SEND_EVERY) return;
      S.bcast(snapshot(), dirty);              // Besitzwechsel zuverlaessig, laufender Fortschritt ueber den schnellen Kanal
      dirty = false; t = 0;
    },
    dispose() {},
  };
}

/** Gast: Stand des Hosts uebernehmen, Fortschritt weich nachziehen, Besitzwechsel als Ereignis melden (HUD-Meldung, Ton, Bots-frei). */
export function createConquestGuest(S) {
  const cq = conquestOf(S.ctx);
  if (!cq) return null;
  const ev = S.ctx.events;
  const target = cq.flags.map((f) => f.progress);
  let last = 0, first = true;
  cq.update = () => {};                         // der Host entscheidet allein ueber Fortschritt, Besitz und Tickets
  cq.onDeath = () => {};
  return {
    apply(msg) {
      if (!(msg.q > last) || !Array.isArray(msg.f)) return;
      last = msg.q;
      const n = Math.min(msg.f.length, cq.flags.length);
      for (let i = 0; i < n; i++) {
        const row = msg.f[i], f = cq.flags[i];
        if (!Array.isArray(row)) continue;
        const owner = OWNER[clamp(row[0] | 0, 0, 2)];
        f.contested = !!row[2];
        f.count.A = clamp(row[3] | 0, 0, 99); f.count.B = clamp(row[4] | 0, 0, 99);
        target[i] = clamp(num(row[1]), -1, 1);
        if (first) f.progress = target[i];
        if (owner !== f.owner) {
          const prev = f.owner;
          f.owner = owner;
          if (prev) ev.emit('flagNeutral', { flag: f, lostBy: prev });
          if (owner) ev.emit('flagCaptured', { flag: f, team: owner });
        }
      }
      first = false;
      applyTickets(cq, msg.tk);
    },
    update(dt) {
      const k = Math.min(1, dt * 10);
      for (let i = 0; i < cq.flags.length; i++) {
        const f = cq.flags[i], d = target[i] - f.progress;
        f.progress = Math.abs(d) < 0.002 ? target[i] : f.progress + d * k;
      }
    },
    dispose() { delete cq.update; delete cq.onDeath; },
  };
}
