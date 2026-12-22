import {finishProfile} from './profile.js';
// Career (Karriere): experience, ranks, daily challenges, badges and the statistics of the current match.
// Everything runs on the event bus (kill, hit, damage, weaponFired, revive, flagCaptured, partDestroyed, matchStart, matchEnd) plus a small
// poll for destroyed vehicles / buildings (world-watch.js). Created by main.js as ctx.career; update(dt) is called from classes.update.
//   ctx.career: { update(dt), finish(matchEndEvent) -> summary (once per match), match() -> live counters }
import * as progress from '../progress.js';
import { career, saveCareer, flushCareer } from './store.js';
import { countChallenge } from './challenges.js';
import { checkBadges, BADGE_XP } from './badges.js';
import { careerToast, rankUpBanner } from './toast.js';
import { XP, MELEE, SIDEARM, PRECISION, EXPLOSIVE, LONGSHOT_M, FLAG_RADIUS } from './rewards.js';
import { createWorldWatch } from './world-watch.js';
import { rankOf, levelOfRank } from './ranks.js';
import { checkCosmetics } from './cosmetics.js';

const fresh = () => ({
  kills: 0, deaths: 0, headshots: 0, shots: 0, hits: 0, vehicles: 0, buildings: 0, flags: 0, revives: 0, streak: 0, bestStreak: 0, damage: 0,
  xp: 0, lines: {}, challenges: [], badges: [], xpStart: progress.xp(), shotHit: false, shotHead: false, dmgRest: 0, xpRest: 0, summary: null,
});

export function createCareer(ctx) {
  if (ctx.settings.bench) return { update() {}, finish: () => null, match: fresh };   // performance test: no experience, no statistics
  const ev = ctx.events;
  let M = fresh();
  const stage = {};
  const isMe = (a) => !!a && !!a.isPlayer;
  const foe = (a, b) => !!a && !!b && a.team !== b.team;

  /** Experience for an action (label = line on the end screen). */
  function gain(label, n, killCount = 0) {
    n = Math.floor(n);
    if (n <= 0 && !killCount) return;
    M.xp += n; M.lines[label] = (M.lines[label] || 0) + n;
    const up = progress.addXp(n, killCount);
    if (up.rank) {
      checkBadges(progress.rank(), hooks);
      checkCosmetics(careerToast);
      if (!M.summary) rankUpBanner(up.rank, up.level);
    }
  }

  const hooks = {
    progress(def, n) {
      if (def.n > 20) { const s = Math.floor((4 * n) / def.n); if (stage[def.id] === s) return; stage[def.id] = s; }
      careerToast(`${def.text}: ${n}/${def.n}`, 'prog', 'Tägliche Herausforderung');
    },
    done(def) {
      careerToast('Herausforderung geschafft', 'done', `${def.text} · +${def.xp} Erfahrung`);
      M.challenges.push(def.text);
      career().totals.daily++;
      gain('Herausforderung', def.xp);
      checkBadges(progress.rank(), hooks);
    },
    earned(b) {
      careerToast(`Abzeichen: ${b.name}`, 'badge', `+${BADGE_XP} Erfahrung`);
      M.badges.push(b.name);
      gain('Abzeichen', BADGE_XP);
      checkCosmetics(careerToast);
    },
  };

  /** Lifetime counter without challenge / badge check (frequent events). */
  const tot = (stat, n = 1) => { career().totals[stat] += n; saveCareer(); };
  /** Counter that adds up (challenges + badges). */
  function bump(stat, n = 1) {
    career().totals[stat] += n; saveCareer();
    countChallenge(stat, n, hooks);
    checkBadges(progress.rank(), hooks);
  }
  /** Counter that keeps the maximum (kill streak). */
  function peak(stat, v) {
    const t = career().totals;
    if (v > t[stat]) { t[stat] = v; saveCareer(); }
    countChallenge(stat, v, hooks);
    checkBadges(progress.rank(), hooks);
  }

  ev.on('matchStart', () => { M = fresh(); watch.reset(); checkCosmetics(careerToast); });
  ev.on('weaponFired', () => { M.shots++; M.shotHit = false; M.shotHead = false; tot('shots'); });

  ev.on('hit', (e) => {
    if (!isMe(e.shooter) || !foe(e.shooter, e.target)) return;
    if (!M.shotHit) { M.shotHit = true; M.hits++; tot('hits'); }
    if (e.headshot && !M.shotHead) { M.shotHead = true; M.headshots++; bump('headshots'); gain('Kopfschüsse', XP.headshot); }
  });

  ev.on('damage', (e) => {
    if (!isMe(e.attacker) || !foe(e.attacker, e.target) || !(e.amount > 0)) return;
    M.damage += e.amount; M.dmgRest += e.amount; M.xpRest += e.amount / XP.damagePer;
    const n = Math.floor(M.dmgRest);
    if (n) { M.dmgRest -= n; bump('damage', n); }
    const x = Math.floor(M.xpRest);
    if (x) { M.xpRest -= x; gain('Schaden', x); }
  });

  ev.on('kill', (e) => {
    const k = e.killer, v = e.victim;
    if (isMe(v)) { M.deaths++; M.streak = 0; tot('deaths'); }
    if (!isMe(k) || !v || v === k || !foe(k, v)) return;
    M.kills++; M.streak++;
    gain('Abschüsse', XP.kill, 1);
    bump('kills');
    if (M.streak > M.bestStreak) M.bestStreak = M.streak;
    peak('bestStreak', M.streak);
    if (M.streak >= 3) gain('Serie', Math.min(XP.streakMax, XP.streak * (M.streak - 2)));
    const w = e.weapon, boom = EXPLOSIVE.has(w);
    if (e.headshot) bump('headKills');
    if (MELEE.has(w)) { bump('melee'); gain('Nahkampf', XP.melee); }
    if (SIDEARM.has(w)) bump('sidearm');
    if (PRECISION.has(w)) bump('precision');
    if (boom) bump('explosive');
    if (k.vehicle) bump('driven');
    if (!boom && !MELEE.has(w) && Math.hypot(k.position.x - v.position.x, k.position.z - v.position.z) > LONGSHOT_M) { bump('longshot'); gain('Fernschuss', XP.longshot); }
  });

  ev.on('revive', (e) => { if (isMe(e.medic)) { M.revives++; bump('revives'); gain('Wiederbelebt', XP.revive); } });

  ev.on('flagCaptured', (e) => {
    const p = ctx.player, f = e.flag;
    if (!p || !p.alive || !f || e.team !== p.team || Math.hypot(p.position.x - f.x, p.position.z - f.z) > FLAG_RADIUS) return;
    M.flags++; bump('flags'); gain('Flaggen', XP.flag);
  });

  const watch = createWorldWatch(ctx,
    () => { M.vehicles++; bump('vehicles'); gain('Fahrzeuge', XP.vehicle); careerToast('Fahrzeug zerstört', 'prog', `+${XP.vehicle} Erfahrung`); },
    () => { M.buildings++; bump('buildings'); gain('Gebäude', XP.building); careerToast('Gebäude zerstört', 'prog', `+${XP.building} Erfahrung`); });

  /** Close the match: time + result bonus, totals, summary for the end screen. Safe to call twice. */
  function finish(e) {
    if (M.summary) return M.summary;
    const p = ctx.player, me = p ? p.team : 'A', won = !!e && e.winner === me, draw = !e || e.winner == null;
    M.summary = {};   // blocks the rank banner while the end screen is up
    gain('Einsatzzeit', Math.min(XP.timeMax, Math.floor((ctx.match.time || 0) / XP.timePer)));
    gain(won ? 'Sieg' : draw ? 'Unentschieden' : 'Teilnahme', won ? XP.win : draw ? XP.draw : XP.loss);
    finishProfile(ctx,M,won);
    bump('matches');
    if (won) bump('wins');
    if (M.kills > M.deaths) bump('positiveKd');
    progress.flush(); flushCareer();
    const hits = Math.min(M.hits, M.shots), xpTo = progress.xp();
    M.summary = {
      kills: M.kills, deaths: M.deaths, kd: M.deaths ? M.kills / M.deaths : M.kills, headshots: M.headshots,
      accuracy: M.shots ? hits / M.shots : null, bestStreak: M.bestStreak, vehicles: M.vehicles, buildings: M.buildings, flags: M.flags,
      xp: M.xp, lines: Object.entries(M.lines).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]),
      challenges: M.challenges, badges: M.badges, xpFrom: M.xpStart, xpTo, rankFrom: rankOf(M.xpStart), rankTo: rankOf(xpTo),
      levelFrom: levelOfRank(rankOf(M.xpStart)), levelTo: progress.level(),
    };
    return M.summary;
  }

  return { update: (dt) => watch.update(dt), finish, match: () => M };
}
