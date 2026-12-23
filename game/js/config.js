// Central tuning values. Units: meters, seconds, degrees only where noted.
import { WEAPONS_NEW } from './classes/gadgets/weapons-data.js';

export const MAP = {
  size: 240,          // square map, centered on origin: x,z in [-size/2, size/2]
  border: 6,          // playable area ends this far inside the edge
  waterLevel: -1.2,   // world Y of the river surface
};

export const MATCH = {
  scoreLimit: 50,
  timeLimit: 600,     // seconds
  respawnDelay: 4,
  spawnProtection: 2,
};

export const PLAYER = {
  radius: 0.4,
  height: 1.8,
  crouchHeight: 1.15,
  proneHeight: 0.6,   // liegend
  eyeOffset: 0.12,    // eye is this far below the top of the capsule
  walkSpeed: 4.6,
  sprintSpeed: 7.2,
  crouchSpeed: 2.2,
  proneSpeed: 1.0,
  jumpSpeed: 5.6,
  gravity: 18,
  maxHealth: 100,
  stepHeight: 0.45,
  maxSlope: 0.62,     // normal.y below this counts as too steep to walk up
};

// Bot difficulty. Extra fields (all read with fallbacks in ai/): humanDelay = extra wait before shooting at the human (s),
// flankChance = share of rifle bots that flank, grenadeChance / grenadeCd = lob chance per check / cooldown (s), grenadeMax = max lob range (m),
// farAim = aim error factor at 75 m+ (1 = none), contactChance = chance to rush a reported contact, flankPush = chance that a flanker takes its flank route.
export const DIFFICULTY = {
  easy:   { label: 'Leicht', reaction: 0.9,  accuracy: 0.25, aimSpeed: 2.0, viewDist: 45, fov: 100, burst: 3, grenades: false, flank: false, strafe: 0.2, humanDelay: 0.3, flankChance: 0, grenadeChance: 0.2, grenadeCd: 40, grenadeMax: 32, farAim: 1, contactChance: 0.45, flankPush: 0.75 },
  medium: { label: 'Mittel', reaction: 0.38, accuracy: 0.54, aimSpeed: 4.8, viewDist: 80, fov: 130, burst: 6, grenades: true,  flank: true, strafe: 0.65, humanDelay: 0.2, flankChance: 0.2, grenadeChance: 0.2, grenadeCd: 40, grenadeMax: 32, farAim: 1, contactChance: 0.45, flankPush: 0.75 },
  hard:   { label: 'Schwer', reaction: 0.22, accuracy: 0.80, aimSpeed: 7.5, viewDist: 95, fov: 148, burst: 7, grenades: true,  flank: true,  strafe: 0.85, humanDelay: 0.12, flankChance: 0.6, grenadeChance: 0.65, grenadeCd: 12, grenadeMax: 37, farAim: 0.75, contactChance: 0.7, flankPush: 0.88 },
  elite:  { label: 'Elite',  reaction: 0.17, accuracy: 0.88, aimSpeed: 10.0, viewDist: 115, fov: 170, burst: 10, grenades: true, flank: true, strafe: 1.0, humanDelay: 0.08, flankChance: 0.75, grenadeChance: 0.9, grenadeCd: 8, grenadeMax: 40, farAim: 0.6, contactChance: 0.85, flankPush: 0.95 },
};

// Graphics presets. 'auto' picks one in js/render/quality.js and adapts at runtime.
export const QUALITY = {
  // lvl = art tier (0 low, 1 medium, 2 high, 3 ultra). Ask "from Hoch on" as `q.lvl >= 2`, "Ultra only" as `q.lvl >= 3` (render/tier.js).
  // Ultra runs under key 'high' (ctx.quality.key) so every `key === 'high'` branch of other modules also holds for it; q.ultra / q.name tell them apart.
  low:    { lvl: 0, pixelRatio: 0.75, shadows: false, shadowMapSize: 1024, vegetation: 0.35, viewDist: 110, postfx: false, antialias: false, grassBlades: 0 },
  medium: { lvl: 1, pixelRatio: 1.0,  shadows: true,  shadowMapSize: 1536, vegetation: 0.65, viewDist: 160, postfx: false, antialias: true,  grassBlades: 25000 },
  high:   { lvl: 2, pixelRatio: 1.5,  shadows: true,  shadowMapSize: 3072, vegetation: 1.0,  viewDist: 230, postfx: true,  antialias: true,  grassBlades: 70000 },
  // Ultra: every field of high (at least) + 4096 soft shadows over a wider box, 4x MSAA, depth-based ambient occlusion, richer bloom / sky.
  ultra:  { lvl: 3, pixelRatio: 1.75, shadows: true,  shadowMapSize: 4096, vegetation: 1.0,  viewDist: 280, postfx: true,  antialias: true,  grassBlades: 90000, ultra: true, name: 'ultra', msaa: 4, ao: true, shadowHalf: 60 },
};

// Weapons. damage = body damage; head multiplier applied on headshots.
// spread/recoil in radians. rpm = rounds per minute.
export const WEAPONS = {
  rifle: {
    name: 'Sturmgewehr', slot: 1, auto: true, damage: 24, headMul: 2.2, rpm: 640,
    mag: 30, reserve: 120, reload: 2.2, range: 160, falloffStart: 40,
    spread: 0.012, spreadMove: 0.035, spreadAim: 0.003, recoil: 0.018, aimFov: 55,
  },
  sniper: {
    name: 'Scharfschützengewehr', slot: 2, auto: false, damage: 85, headMul: 2.5, rpm: 45,
    mag: 5, reserve: 25, reload: 3.0, range: 400, falloffStart: 300,
    spread: 0.06, spreadMove: 0.12, spreadAim: 0.0005, recoil: 0.07, aimFov: 18, scope: true,
  },
  // Class weapons (js/classes): SMG (medic) and carbine (engineer); own first-person models; bots reuse the rifle body model (WEAPON_MODEL).
  smg: {
    name: 'Maschinenpistole', slot: 1, auto: true, damage: 18, headMul: 2.0, rpm: 800,
    mag: 32, reserve: 128, reload: 1.9, range: 60, falloffStart: 14,
    spread: 0.016, spreadMove: 0.04, spreadAim: 0.006, recoil: 0.012, aimFov: 60,
  },
  carbine: {
    name: 'Karabiner', slot: 1, auto: true, damage: 21, headMul: 2.1, rpm: 560,
    mag: 30, reserve: 120, reload: 2.1, range: 110, falloffStart: 30,
    spread: 0.013, spreadMove: 0.036, spreadAim: 0.0035, recoil: 0.016, aimFov: 56,
  },
  pistol: {
    name: 'Pistole', slot: 3, auto: false, damage: 28, headMul: 2.0, rpm: 360,
    mag: 12, reserve: 48, reload: 1.5, range: 80, falloffStart: 20,
    spread: 0.01, spreadMove: 0.025, spreadAim: 0.004, recoil: 0.03, aimFov: 62,
  },
  // Rocket launcher (player only): 2 rockets per life, explodes on impact. damage = blast damage at the centre.
  rpg: {
    name: 'Raketenwerfer', slot: 4, auto: false, damage: 190, headMul: 1, rpm: 40,
    mag: 1, reserve: 4, reload: 2.8, range: 320, falloffStart: 320,
    spread: 0.006, spreadMove: 0.02, spreadAim: 0.0015, recoil: 0.06, aimFov: 52,
    speed: 58, gravity: 3.2, blastRadius: 9, structureDamage: 520, crater: 1.1, projectile: true,
  },
  // Arsenal (Ausbaustufe 12 E4): eight more weapons. Not in any class loadout yet (E6); `sound` = recipe in audio/recipes-guns.js,
  // `pellets` = shots per trigger pull (damage is per pellet), `projectile` = flies like a rocket (rocket.js), `model` = bot body model.
  lmg: {
    name: 'Hammerfeuer', slot: 1, auto: true, damage: 22, headMul: 2.0, rpm: 720,
    mag: 100, reserve: 200, reload: 4.6, range: 170, falloffStart: 45, sound: 'gun_lmg', model: 'rifle',
    spread: 0.016, spreadMove: 0.05, spreadAim: 0.006, recoil: 0.022, aimFov: 58, moveMul: 0.88,
  },
  shotgun: {
    name: 'Streuer', slot: 1, auto: false, damage: 11, headMul: 1.6, rpm: 70, pellets: 9, pelletSpread: 0.05,
    mag: 6, reserve: 30, reload: 3.0, range: 45, falloffStart: 9, sound: 'gun_shotgun', model: 'rifle',
    spread: 0.012, spreadMove: 0.03, spreadAim: 0.008, recoil: 0.05, aimFov: 60,
  },
  dmr: {
    name: 'Adler Präzisionsgewehr', slot: 2, auto: false, damage: 48, headMul: 2.2, rpm: 200,
    mag: 10, reserve: 40, reload: 2.5, range: 280, falloffStart: 110, sound: 'gun_dmr', model: 'rifle',
    spread: 0.014, spreadMove: 0.05, spreadAim: 0.001, recoil: 0.035, aimFov: 32, scope: true,
  },
  pdw: {
    name: 'Wespe PDW', slot: 1, auto: true, damage: 15, headMul: 1.9, rpm: 950,
    mag: 40, reserve: 160, reload: 1.7, range: 45, falloffStart: 11, sound: 'gun_pdw', model: 'rifle',
    spread: 0.02, spreadMove: 0.042, spreadAim: 0.008, recoil: 0.01, aimFov: 62, moveMul: 1.05,
  },
  ltr: {
    name: 'Falke Weitschussgewehr', slot: 2, auto: false, damage: 120, headMul: 2.5, rpm: 28, bolt: true,
    mag: 4, reserve: 16, reload: 3.6, range: 600, falloffStart: 450, sound: 'gun_heavy', model: 'rifle',
    spread: 0.07, spreadMove: 0.14, spreadAim: 0.0003, recoil: 0.1, aimFov: 10, scope: true, moveMul: 0.9,
  },
  glauncher: {
    name: 'Kobold Granatwerfer', slot: 4, auto: false, damage: 105, headMul: 1, rpm: 70, projectile: true,
    mag: 3, reserve: 9, reload: 3.2, range: 200, falloffStart: 200, sound: 'rpg', model: 'rifle',
    spread: 0.008, spreadMove: 0.02, spreadAim: 0.003, recoil: 0.04, aimFov: 55,
    speed: 34, gravity: 9, blastRadius: 5.5, structureDamage: 260, crater: 0.5, scale: 0.55,
  },
  atl: {
    name: 'Brecher Panzerabwehr', slot: 4, auto: false, damage: 320, headMul: 1, rpm: 20, projectile: true,
    mag: 1, reserve: 2, reload: 4.2, range: 420, falloffStart: 420, sound: 'rpg', model: 'rifle',
    spread: 0.004, spreadMove: 0.03, spreadAim: 0.001, recoil: 0.09, aimFov: 40, scope: false, moveMul: 0.85,
    speed: 82, gravity: 1.4, blastRadius: 7, structureDamage: 1100, crater: 1.5, scale: 1.2,
  },
  thrown: {
    name: 'Wurfbeil', slot: 3, auto: false, damage: 82, headMul: 2.4, rpm: 90, noTracer: true,
    mag: 3, reserve: 9, reload: 1.1, range: 38, falloffStart: 24, sound: 'pistol', model: 'rifle',
    spread: 0.006, spreadMove: 0.015, spreadAim: 0.002, recoil: 0.012, aimFov: 64, moveMul: 1.1,
  },
  // Tank coax machine gun (fired by js/vehicles/tank-fire.js through fireBullet; not a player weapon slot).
  tank_mg: {
    name: 'Panzer-MG', slot: 99, vehicleOnly: true, auto: true, damage: 15, headMul: 1.8, rpm: 700,
    mag: 999, reserve: 0, reload: 0, range: 230, falloffStart: 80,
    spread: 0.012, spreadMove: 0.012, spreadAim: 0.012, recoil: 0, aimFov: 60,
  },
  // Attack helicopter (js/vehicles/heli/): fixed chin cannon and the door gun, fired through fireBullet; not player weapon slots.
  heli_cannon: {
    name: 'Heli-Kanone', slot: 98, vehicleOnly: true, auto: true, damage: 24, headMul: 1.4, rpm: 780,
    mag: 999, reserve: 0, reload: 0, range: 340, falloffStart: 110,
    spread: 0.016, spreadMove: 0.016, spreadAim: 0.016, recoil: 0, aimFov: 60,
  },
  heli_mg: {
    name: 'Tür-MG', slot: 97, vehicleOnly: true, auto: true, damage: 17, headMul: 1.8, rpm: 640,
    mag: 999, reserve: 0, reload: 0, range: 260, falloffStart: 90,
    spread: 0.02, spreadMove: 0.02, spreadAim: 0.02, recoil: 0, aimFov: 60,
  },
  // Fighter jet (js/vehicles/jet/, Bauplan 19 E9): nose cannon through fireBullet, guided missile through rocket.js (seeker `guided`,
  // proximity fuze `fuze`, `heliMul` = extra damage to aircraft inside the blast; flares pull it off: weapons/flares.js).
  jet_cannon: {
    name: 'Jet-Kanone', slot: 96, vehicleOnly: true, auto: true, damage: 26, headMul: 1.2, rpm: 900, sound: 'heli_cannon',
    mag: 999, reserve: 0, reload: 0, range: 460, falloffStart: 160, structureMul: 1.4,
    spread: 0.012, spreadMove: 0.012, spreadAim: 0.012, recoil: 0, aimFov: 60,
  },
  jet_missile: {
    name: 'Jet-Lenkrakete', slot: 95, vehicleOnly: true, auto: false, damage: 260, headMul: 1, rpm: 60, projectile: true, heliMul: 2.0,
    guided: { lock: 1.5, turn: 3.2, target: 'any' }, fuze: 8,
    mag: 4, reserve: 0, reload: 0, range: 1100, falloffStart: 1100, sound: 'rpg',
    spread: 0, spreadMove: 0, spreadAim: 0, recoil: 0, aimFov: 60,
    speed: 200, gravity: 0, blastRadius: 10, structureDamage: 600, crater: 1.0, scale: 1.4,
  },
};

// Klassen-Erweiterung (docs/archiv 17, E4): 13 more weapons from classes/gadgets/weapons-data.js. `meta` (class, loadout slot, level, modes)
// is kept apart in WEAPON_META (weapons/unlocks.js); an existing id is never replaced.
export const WEAPON_META = {};
for (const id in WEAPONS_NEW) {
  if (WEAPONS[id]) continue;
  const { meta, ...w } = WEAPONS_NEW[id];
  WEAPONS[id] = w; WEAPON_META[id] = meta;
}

// Weapon attachments (Ausbaustufe 12 E5): three slots per weapon, one option each. All numbers are multipliers on the weapon values above
// (weapons/attachments-stats.js applies them). `info` = menu text. A weapon not listed in `slotsFor` has all three slots.
export const ATTACHMENTS = {
  slots: ['sight', 'barrel', 'mag'],
  slotNames: { sight: 'Visier', barrel: 'Lauf', mag: 'Magazin' },
  sight: {
    red:   { name: 'Rotpunkt', info: 'Schnelleres Zielen, ruhigerer Schuss beim Zielen.', adsTime: 0.75, spreadAim: 0.85 },
    scope: { name: 'Zielfernrohr', info: 'Starker Zoom, dafür langsameres Zielen.', adsTime: 1.3, spreadAim: 0.8, zoom: 0.5, zoomBuiltIn: 0.75 },
  },
  barrel: {
    suppressor: { name: 'Schalldämpfer', info: 'Leiser, kaum Mündungsfeuer, Bots hören dich schlechter. Etwas weniger Reichweite und Schaden.', range: 0.88, damage: 0.95, soundVol: 0.35, flash: 0.15, hear: 0.4 },
    brake:      { name: 'Mündungsbremse', info: 'Deutlich weniger Rückstoß, dafür lauter und mehr Mündungsfeuer.', recoil: 0.7, spread: 0.92, soundVol: 1.2, flash: 1.3, hear: 1.25 },
  },
  mag: {
    big:  { name: 'Großes Magazin', info: 'Die Hälfte mehr Schuss im Magazin, dafür längeres Nachladen.', mag: 1.5, reload: 1.15 },
    fast: { name: 'Schnellmagazin', info: 'Nachladen um ein knappes Drittel schneller.', reload: 0.7 },
  },
  slotsFor: { rpg: ['sight', 'mag'], glauncher: ['sight', 'mag'], atl: ['sight', 'mag'], thrown: ['mag'], mortar_l: ['sight', 'mag'], stinger: ['sight', 'mag'], mortar: [], cutter: ['mag'], silencer_dmr: ['sight', 'mag'] },
};

export const GRENADE = {
  count: 2,          // per life
  fuse: 2.6,
  throwSpeed: 17,
  radius: 7.5,       // damage radius
  damage: 140,       // at center, linear falloff
  structureDamage: 260,
};

export const TEAMS = {
  A: { name: 'Jaguare', color: 0x3d8fe0, css: '#4aa3ff' },
  B: { name: 'Kobras',  color: 0xd9452f, css: '#ff5a4a' },
};

export const BOT_NAMES = [
  'Viper', 'Falke', 'Puma', 'Tiger', 'Otter', 'Wolf', 'Kondor', 'Luchs',
  'Mamba', 'Gecko', 'Tukan', 'Leguan', 'Bison', 'Rabe', 'Hai', 'Panther',
];

// Bot bodies (ai/body.js) still borrow the rifle model for these; first person has own models (weapons/guns-class.js, viewmodel-arsenal.js).
export const WEAPON_MODEL = { smg: 'rifle', carbine: 'rifle' };
for (const id in WEAPONS) if (WEAPONS[id].model) WEAPON_MODEL[id] = WEAPONS[id].model;
