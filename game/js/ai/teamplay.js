// Zusammenspiel im Gefecht: verschwindet ein Gegner hinter Deckung, teilen sich die beteiligten Bots auf. Einer hält ihn mit kurzen
// Feuerstößen auf den letzten Ort nieder, die anderen kommen von der Seite. Eine Deckung nimmt immer nur ein Bot je Team.
// Entschieden wird einmal je Sichtung (bot.job), gezählt werden nur Mitstreiter in der Nähe. Kosten: höchstens ein Sichtstrahl alle 0,3 s je Schütze.
import * as THREE from 'three';
import { WEAPONS } from '../config.js';
import { lookAtPoint } from './move.js';

const NEAR = 40, JOIN = 2, MIN = 12, MAX = 85;                       // Umkreis der Mitstreiter, höchstens so viele werden dazugerufen, Entfernung für Niederhalten (m)
const SPREAD = 0.045;                                      // Streuung beim Niederhalten (rad): bedrängt, trifft selten
const _a = new THREE.Vector3(), _b = new THREE.Vector3();

export function createTeamplay(S) {
  const count = { support: 0, flank: 0 };

  /** Deckungsplatz schon von einem Mitstreiter belegt? */
  function taken(bot, x, z) {
    for (const b of S.bots) {
      if (b === bot || b.team !== bot.team || !b.alive || b.cs === 0) continue;
      if (Math.abs(b.cx - x) < 1.7 && Math.abs(b.cz - z) < 1.7) return true;
    }
    return false;
  }

  /** Freie Linie zum letzten bekannten Ort (knapp davor: der Gegner steckt ja hinter etwas). */
  function line(bot, lk) {
    bot.eyePosition(_a); _b.set(lk.x, lk.y + 1.1, lk.z);
    const d = _a.distanceTo(_b);
    _b.lerp(_a, Math.min(0.9, 2.5 / d));
    return S.ctx.physics.lineOfSight(_a, _b);
  }

  const newJob = (bot) => (bot.job = { lkT: bot.lastKnownT, kind: 'none', until: 0, side: 0, losT: 0, los: true });

  /** Auf der Seite angreifen, auf der dieser Bot (vom Schützen aus gesehen) ohnehin schon steht. */
  function flank(bot, helper, lk) {
    const job = bot.job, dx = bot.position.x - lk.x, dz = bot.position.z - lk.z;
    const hx = helper.position.x - lk.x, hz = helper.position.z - lk.z;
    job.kind = 'flank'; job.side = hx * dz - hz * dx < 0 ? 1 : -1; count.flank++;
  }

  /** Freier Mitstreiter ohne eigenen Gegner und ohne wichtige Aufgabe? */
  const idle = (b) => !b.target && b.role === 'rifle' && !b.vehTask && !b.carrying && b.cs === 0 && b.retreatUntil < S.time && b.health > 45
    && !(b.goalMode === 'post' && b.goalActive) && !b.sabTask && !(S.objective && b.objRole !== 'roam') && !S.orders.activeFor(b);

  /** Freie Mitstreiter dazurufen: sie kennen jetzt den letzten Ort und kommen von der Seite. */
  function recruit(bot, e, lk, free, n) {
    for (const b of free.slice(0, Math.max(0, n))) {
      b.target = e; b.targetSeenT = -99; b.called = true; b.lastKnown.copy(lk); b.lastKnownT = S.time; b.huntUntil = S.time + 9; b.holdT = 0;
      newJob(b); flank(b, bot, lk);
    }
  }

  function assign(bot, e) {
    const now = S.time, job = newJob(bot), lk = bot.lastKnown;
    if (bot.diff.accuracy < 0.3 || bot.role !== 'rifle' || e.vehicle) return job;
    let mates = 0, helper = null;
    const free = [];
    for (const b of S.bots) {
      if (b === bot || b.team !== bot.team || !b.alive || b.vehicle) continue;
      if (Math.hypot(b.position.x - bot.position.x, b.position.z - bot.position.z) > NEAR) continue;
      if (b.target === e) { mates++; if (now - b.lastFiredAt < 1.5) helper = b; }
      else if (idle(b)) free.push(b);
    }
    if (helper) { flank(bot, helper, lk); return job; }
    const dist = Math.hypot(bot.position.x - lk.x, bot.position.z - lk.z);
    if (!mates && !free.length || dist < MIN || dist > MAX || !WEAPONS[bot.weapon].auto || bot.reloadT > 0 || bot.mags[bot.weapon] < 10 || !line(bot, lk)) return job;
    job.kind = 'support'; job.until = now + 3 + Math.random() * 3; count.support++;
    recruit(bot, e, lk, free, JOIN - mates);
    return job;
  }

  return {
    taken, count,

    /** Aufgabe für diese Sichtung; true = Niederhalten läuft und steuert den Bot (aus hunt() in brain-cover.js). */
    step(bot, dt) {
      const e = bot.target, now = S.time, lk = bot.lastKnown;
      const job = bot.job && bot.job.lkT === bot.lastKnownT ? bot.job : assign(bot, e);
      if (job.kind !== 'support') return false;
      if (now > job.until || bot.reloadT > 0 || bot.mags[bot.weapon] < 3) { job.kind = 'none'; return false; }
      if (now > job.losT) { job.losT = now + 0.3; job.los = line(bot, lk); if (!job.los) { job.kind = 'none'; return false; } }
      bot.wantSpeed = 0; bot.wantCrouch = false;
      lookAtPoint(bot, lk.x, lk.y + 1.1, lk.z);
      if (!e.isPlayer && Math.hypot(e.position.x - lk.x, e.position.z - lk.z) < 5) e.pinnedUntil = now + 0.6;   // bleibt länger unten (coverStep)
      if (bot.burstPause > 0) { bot.burstPause -= dt; return true; }
      if (bot.turnErr > 0.12 || !bot.canFire()) return true;
      if (bot.burstLeft <= 0) bot.burstLeft = 3 + Math.floor(Math.random() * 3);
      bot.fire(SPREAD);
      if (--bot.burstLeft <= 0) bot.burstPause = 0.35 + Math.random() * 0.4;
      return true;
    },

    /** Laufendes Feuergefecht mit Sichtkontakt (combat() in brain.js): alle paar Sekunden jemanden auf die Flanke schicken. */
    call(bot, e, dist) {
      if (S.time < bot.callT || bot.trackT < 0.8) return;
      bot.callT = S.time + 5 + Math.random() * 3;
      if (bot.diff.accuracy < 0.3 || e.vehicle || dist < 18 || dist > MAX) return;
      let busy = 0;
      const free = [];
      for (const b of S.bots) {
        if (b === bot || b.team !== bot.team || !b.alive || b.vehicle) continue;
        if (Math.hypot(b.position.x - bot.position.x, b.position.z - bot.position.z) > NEAR) continue;
        if (b.target === e) busy++; else if (idle(b)) free.push(b);
      }
      recruit(bot, e, bot.lastKnown, free, JOIN - busy);
    },

    /** Gewünschte Angriffsseite (-1, 0, 1) für freeAttack. */
    side(bot) { return bot.job && bot.job.kind === 'flank' && bot.job.lkT === bot.lastKnownT ? bot.job.side : 0; },
  };
}
