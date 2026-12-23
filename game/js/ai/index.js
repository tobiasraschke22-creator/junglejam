import { identity } from './companions.js';
import { assignPersona } from './personality.js';
// Bots: creation, shared AI state (navigation, team contact info), event wiring, per-frame update.
import { createTeamplay } from './teamplay.js';
import { createUnstick } from './unstick.js';
import { DIFFICULTY, TEAMS, BOT_NAMES } from '../config.js';
import { WAYPOINTS, FEATURES } from '../world/layout.js';
import { NavGrid, PathService } from './nav.js';
import { TiledNav } from './nav-tiles.js';
import { Bot } from './bot.js';
import { makeBotMaterial } from './body-geo.js';
import { think } from './brain.js';
import { hearShot, onDamaged } from './perception.js';
import { computeSniperSpots } from './tactics.js';
import { createRagdolls } from './ragdoll.js';
import { createHazards } from './hazards.js';
import { createObjective } from './objective.js';
import { createCaptureBots } from './capture-bot.js';
import { createBotRenderer } from './instancing.js';
import { createBotLights } from './botlights.js';
import { createNavQueue } from './nav-queue.js';
import { createTowerNav } from './nav-tower.js';
import { createOrders } from './orders.js';
import { createPosts } from './floors.js';
import { createMemory, memoryEnabled } from './memory.js';
import { clearRecall } from './recall.js';
import { LOD, createLod } from './lod.js';

export function createAI(ctx) {
  const diffKey = DIFFICULTY[ctx.settings.difficulty] ? ctx.settings.difficulty : 'medium';
  const nav = FEATURES.navTiles ? new TiledNav(ctx.physics) : new NavGrid(ctx.physics);   // große Karten: Makro-Netz + Kacheln (Bauplan 19 E3)
  const paths = new PathService(nav);
  const material = makeBotMaterial(ctx.quality?.key !== 'low');
  const bots = [];
  const botLights = createBotLights(ctx, bots);

  const S = {
    ctx, nav, paths, bots, diff: DIFFICULTY[diffKey], diffKey, time: 0,
    camPos: ctx.camera.position,
    shotTime: new Map(), lastRocketAtPlayer: -99,
    contact: { A: null, B: null },
    sniperSpots: { A: null, B: null },
    scoreBuf: new Float32Array(WAYPOINTS.length),
    BotClass: Bot, memory: null,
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
    bot.flanker = bot.role === 'rifle' && S.diff.flank && Math.random() < (S.diff.flankChance ?? 0.35);
    bot.aggr = bot.profile ? bot.profile.initiative*.8+Math.random()*.2 : Math.random();
    bot.lastWp = null; bot.called = false;
    bot.spotIdx = Math.floor(Math.random() * 3);
    if (nav.built && nav.isBlockedAt(bot.position.x, bot.position.z) && nav.nearestFree(bot.position.x, bot.position.z, _n, 5)) {
      bot.position.set(_n.x, _n.y + 0.05, _n.z);         // spawned inside a prop footprint (tower legs...)
    }
    if (S.objective) S.objective.onSpawn(bot);
    clearRecall(bot); bot.fp = null; bot.job = null; bot.pinnedUntil = 0;                   // short memory starts empty on every life
  };

  S.onStuck = (bot) => {
    if (bot.goalMode === 'post' && bot.goalActive && bot.stuckCount >= 1 && S.posts) S.posts.giveUp(bot);   // do not keep running into a blocked post
    if (bot.stuckCount >= 2 && nav.tower && nav.tower.snap(bot.position.x, bot.position.y, bot.position.z, _n)) {
      bot.position.set(_n.x, _n.y + 0.05, _n.z); bot.velocity.set(0, 0, 0);      // wedged inside the tower: back onto its walk graph
      bot.stuckCount = 0; bot.path = null; bot.hasGoal = false; bot.goalActive = false;
      return;
    }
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
  S.objective = ctx.match.conquest || ctx.match.frontline ? createObjective(S) : null;
  S.capBots = ctx.settings.mode === 'capture' ? createCaptureBots(S) : null;   // Gefangennahme: bots carry prisoners (ai/capture-bot.js)
  if (memoryEnabled()) S.memory = createMemory(S);   // Ausbaustufe 9: memory grid + recall + free goals (off with ?aimem=0)
  S.orders = createOrders(S);                 // team commands from the player (Angriff / Deckung / Sammeln)
  S.unstick = createUnstick(S);               // 20 s Stillstand ohne Absicht -> nächster freier Nav-Punkt (unstick.js)
  S.posts = createPosts(S);                   // Ausbaustufe 8 E5: upper-floor fighting posts (floors.js)
  S.team = createTeamplay(S);                 // Niederhalten, Flankieren, Deckung aufteilen (teamplay.js)
  S.lod = createLod(S);                       // Bauplan 19 E2: KI-/Darstellungs-Stufen + Raster, nur bei vielen Bots aktiv (lod.js)
  if (nav.attach) nav.attach(S);              // TiledNav: wählt Kacheln nach Bots und Stufen

  // ------------------------------------------------------------------ events
  const ev = ctx.events;
  ev.on('shot', (e) => { if (e && e.shooter && e.origin) hearShot(S, e.shooter, e.origin, e.weapon, e.hear); });
  ev.on('damage', (e) => onDamaged(S, e));
  const navQueue = S.navQueue = createNavQueue(S, nav, ctx.quality && ctx.quality.key === 'low');
  ev.on('navChanged', (r) => navQueue.add(r));
  ev.on('destroyed', (e) => navQueue.add(e && e.bounds));
  ev.on('matchStart', () => { if (bots.length > LOD.minBots) warmStart(); });

  /** Großschlacht: Kacheln um die Startplätze fertig bauen und die Körperanimation warmlaufen lassen, damit die ersten Sekunden nicht ruckeln. */
  function warmStart() {
    S.time = ctx.time;
    S.lod.update(0);
    if (nav.prebuild) nav.prebuild(1200);
    for (let k = 0; k < 20; k++) for (const b of bots) b.body.update(0.016, b, ctx.camera.position);
    for (let k = 0; k < 20; k++) S.botRender.update();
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
          const name = names[ni%names.length]+(ni>=names.length?' '+(1+Math.floor(ni/names.length)):'');ni++;
          const role = sniperTeams && n >= 3 && i === n - 1 ? 'sniper' : 'rifle';
          const bot = new Bot(S, { name, team, role, material, tagCss: TEAMS[team].css });
          bot.profile=identity(team,i);
          bot.rpgRole = sniperTeams && n >= 2 && i === 0 && role === 'rifle';
          bots.push(bot);
          assignPersona(bot, team, i);
          ctx.match.add(bot);
        }
        ni = Math.max(ni, 8);
      }
      S.hazards.init();
      const lv = ctx.levolution;
      if (lv && lv.tower && !nav.tower) nav.tower = createTowerNav(ctx, lv.tower, lv.L.g0);   // walk graph of the tower interior
      if (!nav.built) { nav.build(); S.sniperSpots.A = computeSniperSpots(S, 'A'); S.sniperSpots.B = computeSniperSpots(S, 'B'); }   // during loading
      return bots;
    },

    /** Nur die Darstellung an die Kamera anpassen (Fotomodus, Zeit steht). */
    refresh() { S.botRender.update(); },
    update(dt) {
      S.time = ctx.time;
      if (!nav.built) {
        nav.build();
        S.sniperSpots.A = computeSniperSpots(S, 'A');
        S.sniperSpots.B = computeSniperSpots(S, 'B');
      }
      if (nav.tower && !nav.tower.active && !nav.tower.gone) {      // the tower fell: the solid foundation is back
        nav.tower.gone = true;
        ctx.events.emit('navChanged', nav.tower.bounds);
        for (const b of bots) b.replan = true;
      }
      navQueue.flush(bots);
      S.posts.update();
      if (ctx.match.over) return;
      S.lod.update(dt);
      paths.update();
      S.ragdolls.update(dt);
      S.hazards.update();
      if (S.objective) S.objective.update();
      for (let i = 0; i < bots.length; i++) { S.unstick.step(bots[i], dt); bots[i].update(dt); }
      S.botRender.update();
      botLights.update();
    },
  };
}
