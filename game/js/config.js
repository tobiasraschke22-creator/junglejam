// Central tuning values. Units: meters, seconds, degrees only where noted.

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
  eyeOffset: 0.12,    // eye is this far below the top of the capsule
  walkSpeed: 4.6,
  sprintSpeed: 7.2,
  crouchSpeed: 2.2,
  jumpSpeed: 5.6,
  gravity: 18,
  maxHealth: 100,
  stepHeight: 0.45,
  maxSlope: 0.62,     // normal.y below this counts as too steep to walk up
};

// Bot difficulty presets. Read by js/ai.
export const DIFFICULTY = {
  easy:   { label: 'Leicht', reaction: 0.9,  accuracy: 0.25, aimSpeed: 2.0, viewDist: 45, fov: 100, burst: 3, grenades: false, flank: false, strafe: 0.2 },
  medium: { label: 'Mittel', reaction: 0.55, accuracy: 0.45, aimSpeed: 3.5, viewDist: 65, fov: 120, burst: 5, grenades: true,  flank: false, strafe: 0.5 },
  hard:   { label: 'Schwer', reaction: 0.32, accuracy: 0.65, aimSpeed: 5.5, viewDist: 85, fov: 140, burst: 7, grenades: true,  flank: true,  strafe: 0.8 },
  elite:  { label: 'Elite',  reaction: 0.18, accuracy: 0.82, aimSpeed: 8.0, viewDist: 110, fov: 160, burst: 10, grenades: true, flank: true, strafe: 1.0 },
};

// Graphics presets. 'auto' picks one in js/render/quality.js and adapts at runtime.
export const QUALITY = {
  low:    { pixelRatio: 0.75, shadows: false, shadowMapSize: 1024, vegetation: 0.35, viewDist: 110, postfx: false, antialias: false, grassBlades: 0 },
  medium: { pixelRatio: 1.0,  shadows: true,  shadowMapSize: 1024, vegetation: 0.65, viewDist: 160, postfx: false, antialias: true,  grassBlades: 25000 },
  high:   { pixelRatio: 1.5,  shadows: true,  shadowMapSize: 2048, vegetation: 1.0,  viewDist: 230, postfx: true,  antialias: true,  grassBlades: 70000 },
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
    mag: 1, reserve: 1, reload: 2.8, range: 320, falloffStart: 320,
    spread: 0.006, spreadMove: 0.02, spreadAim: 0.0015, recoil: 0.06, aimFov: 52,
    speed: 58, gravity: 3.2, blastRadius: 9, structureDamage: 520, crater: 1.1,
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

// Bot bodies (ai/body.js) still borrow the rifle model for these; first person has own models (weapons/models-class.js).
export const WEAPON_MODEL = { smg: 'rifle', carbine: 'rifle' };
