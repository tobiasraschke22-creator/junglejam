// Vehicle balance of the big battle (Bauplan 19 E11): ONE table with every number that differs from the standard vehicles. Only maps with the
// big-battle rules (maps/havelheide) use the multipliers (vehicles/index.js applies them through `applyBalance`); the standard jeeps and tanks of
// all other maps keep their values from jeep-consts.js / tank-combat.js, so jungle, berlin, gebirge and frontline-nord drive exactly as before.
//   hp      multiplier of the maximum hit points (= inverse of the damage taken)
//   fire    multiplier of the machine gun rate of fire (tank: 0.7, because measured over 900 s tanks made 4x the kills of helis)
// The waiting times after a loss stay in gameplay/battle-rules.js (`respawn`: jeep 45 s, transporter 60 s, tank 120 s, heli 150 s, jet 180 s).
export const TRANSPORTER = { hp: 520, maxSpeed: 20 };   // jeep: 400 HP, 24 m/s; the truck is slower and a bit tougher, it carries 6

export const BALANCE = {
  jeep: { hp: 1 },
  transporter: { hp: 1 },
  tank: { hp: 1, fire: 0.7 },
  heli: { hp: 1 },
};

/** Abandoned-vehicle rule (vehicles/pool-return.js): seconds empty, metres from the parking spot, metres to the next own team mate. */
export const ABANDON = { empty: 60, away: 30, mates: 90, sunkDepth: 1.3, sunkTime: 6, check: 1, waitFactor: 0.5 };   // waitFactor: share of the normal waiting time after a recall

/** Apply the multipliers to a freshly built vehicle of a big-battle pool (kind = jeep | transporter | tank | heli). */
export function applyBalance(v, kind) {
  const b = BALANCE[kind];
  if (!b) return;
  if (b.hp !== 1) { v.maxHp = Math.round(v.maxHp * b.hp); v.hp = v.maxHp; }
  if (b.fire) v.fireRate = b.fire;
  v.balanceKind = kind;
}
