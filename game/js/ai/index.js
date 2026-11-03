// Bots: creation, shared AI state (navigation, team contact info), event wiring, per-frame update.
import { DIFFICULTY, TEAMS, BOT_NAMES } from '../config.js';
import { WAYPOINTS } from '../world/layout.js';
import { NavGrid, PathService } from './nav.js';
import { Bot } from './bot.js';
import { makeBotMaterial } from './body-geo.js';
import { think } from './brain.js';
import { hearShot, onDamaged } from './perception.js';
import { computeSniperSpots } from './tactics.js';
import { createRagdolls } from './ragdoll.js';
import { createHazards } from './hazards.js';
import { createObjective } from './objective.js';
import { createBotRenderer } from './instancing.js';
import { createBotLights } from './botlights.js';

export function createAI(ctx) {
  const diffKey = DIFFICULTY[ctx.settings.difficulty] ? ctx.settings.difficulty : 'medium';
  const nav = new NavGrid(ctx.physics);
  const paths = new PathService(nav, 2);
  const material = makeBotMaterial();
  const bots = [];
  const botLights = createBotLights(ctx, bots);
  const pendingNav = [];

  const S = {
    ctx, nav, paths, bots, diff: DIFFICULTY[diffKey], diffKey, time: 0,
    camPos: ctx.camera.position,
    shotTime: new Map(), lastRocketAtPlayer: -99,
    contact: { A: null, B: null },
    sniperSpots: { A: null, B: null },
    scoreBuf: new Float32Array(WAYPOINTS.length),
    BotClass: Bot,
    _enemy: { A: [], B: [] }, _count: -1,
  };

  S.enemiesOf = (bot) => {
    const acts = ctx.match.actors;
    if (S._count !== acts.length) {
      S._count = acts.length;
      S._enemy.A = acts.filter((a) => a.team === 'B');   // enemies of team A
      S._enemy.B = acts.filter((a) => a.team === 'A');
    }
    return bot.team === 'A' ? S._enemy.A : S._enemy.B;
  };

  S.crowd = (bot, x, z) => {
    let n = 0;
    for (const b of bots) {
      if (b === bot || b.team !== bot.team || !b.alive || !b.goalActive) continue;
      if (Math.hypot(b.gx - x, b.gz - z) < 16) n++;
    }
    return n;
  };

  S.shareContact = (bot, e) => {
    const c = S.contact[bot.team] || (S.contact[bot.team] = { x: 0, z: 0, t: 0 });
    c.x = e.position.x; c.z = e.position.z; c.t = S.time;
    for (const b of bots) {
      if (b === bot || b.team !== bot.team || !b.alive || b.target) continue;
      if (Math.hypot(b.position.x - bot.position.x, b.position.z - bot.position.z) > 45) continue;
      if (S.time - b.alertT < 1.5) continue;
      b.alertT = S.time; b.alertX = e.position.x; b.alertZ = e.position.z; b.alertR = Math.random() * 0.7;
      b.alertY = e.position.y - ctx.physics.heightAt(e.position.x, e.position.z) > 1.6 ? e.position.y : undefined;
    }
  };

  S.onBotShot = (bot, eye) => hearShot(S, bot, eye, bot.weapon);

  const _n = { x: 0, z: 0, y: 0 };
  S.onBotSpawn = (bot) => {
    if (ctx.classes) ctx.classes.assignBot(bot);       // class: weapon, role, grenades, rockets
    const r = Math.random();
    bot.lane = r < 0.4 ? 'center' : r < 0.7 ? 'west' : 'east';
    bot.flanker = bot.role === 'rifle' && S.diff.flank && Math.random() < 0.35;
    bot.aggr = Math.random();
    bot.lastWp = null;
    bot.spotIdx = Math.floor(Math.random() * 3);
    if (nav.built && nav.isBlockedAt(bot.position.x, bot.position.z) && nav.nearestFree(bot.position.x, bot.position.z, _n, 5)) {
      bot.position.set(_n.x, _n.y + 0.05, _n.z);         // spawned inside a prop footprint (tower legs...)
    }
    if (S.objective) S.objective.onSpawn(bot);
  };

  S.onStuck = (bot) => {
    if (bot.stuckCount >= 2 && nav.nearestFree(bot.position.x, bot.position.z, _n, 5, bot.position.y)) {
      // wedged somewhere the grid cannot route out of (e.g. between tower legs): put the bot on the nearest free node
      bot.position.set(_n.x, _n.y + 0.05, _n.z); bot.velocity.set(0, 0, 0);
      bot.stuckCount = 0; bot.path = null; bot.hasGoal = false; bot.goalActive = false;
      return;
    }
    const k = bot.stuckCount % 3;
    if (k === 1) { bot.sideStepT = 0.7; bot.sideDir = Math.random() < 0.5 ? -1 : 1; bot.jumpT = 0.2; }
    else if (k === 2) { bot.path = null; bot.hasGoal = false; bot.replan = true; }
    else { bot.goalActive = false; bot.hasGoal = false; bot.path = null; bot.cs = 0; bot.holdT = 0; bot.retreatUntil = 0; }
  };

  S.think = (bot, dt) => think(bot, dt, S);
  S.ragdolls = createRagdolls(S);
  S.hazards = createHazards(S);
  S.botRender = createBotRenderer(S, material);
  S.objective = ctx.match.conquest ? createObjective(S) : null;

  // ------------------------------------------------------------------ events
  const ev = ctx.events;
  ev.on('shot', (e) => { if (e && e.shooter && e.origin) hearShot(S, e.shooter, e.origin, e.weapon); });
  ev.on('damage', (e) => onDamaged(S, e));
  const navDirty = (r) => { if (r) pendingNav.push({ minX: r.minX, minZ: r.minZ, maxX: r.maxX, maxZ: r.maxZ }); };
  ev.on('navChanged', navDirty);
  ev.on('destroyed', (e) => navDirty(e && e.bounds));

  const replanRects = [];
  let replanSince = 0;
  const lowQ = ctx.quality && ctx.quality.key === 'low';

  /** Queue changed areas, rebuild a few cells per frame, re-plan affected paths once the area is up to date. */
  function flushNav() {
    for (const r of pendingNav) { nav.refresh(r.minX, r.minZ, r.maxX, r.maxZ); if (!replanRects.length) replanSince = S.time; replanRects.push(r); }
    pendingNav.length = 0;
    nav.process(lowQ ? 1.5 : 2.5);
    if (replanRects.length && (nav.pending === 0 || S.time - replanSince > 3)) {
      for (const r of replanRects) for (const b of bots) if (b.alive && b.pathTouches(r)) b.replan = true;
      replanRects.length = 0;
    }
  }

  return {
    bots, S,
    /** Create bots and add them to ctx.match. counts = { A, B } */
    createBots(counts, names = BOT_NAMES) {
      const sniperTeams = S.diffKey === 'hard' || S.diffKey === 'elite';
      let ni = 0;
      for (const team of ['A', 'B']) {
        const n = counts[team] || 0;
        for (let i = 0; i < n; i++) {
          const name = names[(ni++) % names.length];
          const role = sniperTeams && n >= 3 && i === n - 1 ? 'sniper' : 'rifle';
          const bot = new Bot(S, { name, team, role, material, tagCss: TEAMS[team].css });
          bot.rpgRole = sniperTeams && n >= 2 && i === 0 && role === 'rifle';
          bots.push(bot);
          ctx.match.add(bot);
        }
        ni = Math.max(ni, 8);
      }
      S.hazards.init();
      if (!nav.built) { nav.build(); S.sniperSpots.A = computeSniperSpots(S, 'A'); S.sniperSpots.B = computeSniperSpots(S, 'B'); }   // during loading
      return bots;
    },

    update(dt) {
      S.time = ctx.time;
      if (!nav.built) {
        nav.build();
        S.sniperSpots.A = computeSniperSpots(S, 'A');
        S.sniperSpots.B = computeSniperSpots(S, 'B');
      }
      flushNav();
      if (ctx.match.over) return;
      paths.update();
      S.ragdolls.update(dt);
      S.hazards.update();
      if (S.objective) S.objective.update();
      for (let i = 0; i < bots.length; i++) bots[i].update(dt);
      S.botRender.update();
      botLights.update();
    },
  };
}
