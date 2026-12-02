// Experience values and weapon categories for the career (all numbers in one place).
export const XP = {
  kill: 100, headshot: 25, melee: 50, longshot: 40, streak: 10, streakMax: 50,   // streak bonus from the 3rd kill in a row
  revive: 100, flag: 150, vehicle: 200, building: 150,
  damagePer: 15,                      // 1 XP per 15 damage dealt
  timePer: 6, timeMax: 200,           // 1 XP per 6 s in the match
  win: 300, draw: 150, loss: 100,
};
export const LONGSHOT_M = 80;
export const FLAG_RADIUS = 18;

const set = (s) => new Set(s.split(' '));
export const MELEE = set('knife cutter');
export const SIDEARM = set('pistol revolver');
export const PRECISION = set('sniper bolt ltr dmr silencer_dmr');
export const EXPLOSIVE = set('explosion grenade rpg mortar artillery tank mine tripwire demopack glauncher atl stinger heli turret thrown');

/** Building / vehicle object types of destruct/ that count for the career (type = obj.type from S.obj). */
export const BUILDING_TYPES = set('hut house2 bunker townhouse barn adobe apt orhouse orblock orminaret factory rohbau tower silo watertower outpost');
export const VEHICLE_OBJ_TYPES = set('car');
